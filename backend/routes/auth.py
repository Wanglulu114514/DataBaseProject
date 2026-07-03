# backend/routes/auth.py
"""认证路由：登录 / 学生账号激活 / 修改密码"""
import json
import re
from flask import Blueprint, request, jsonify, current_app
from flask_jwt_extended import create_access_token, jwt_required, get_jwt_identity
from werkzeug.security import generate_password_hash, check_password_hash
from models import db, Student, Teacher, Admin, OperationLog
from routes import audit_log

auth_bp = Blueprint("auth", __name__)


def _password_ok(pw):
    """密码强度：>=8 位，至少含大小写字母+数字中两类"""
    if len(pw) < 8:
        return False, "密码至少8位"
    categories = 0
    if re.search(r'[A-Z]', pw): categories += 1
    if re.search(r'[a-z]', pw): categories += 1
    if re.search(r'[0-9]', pw): categories += 1
    if re.search(r'[^A-Za-z0-9]', pw): categories += 1
    if categories < 2:
        return False, "密码需包含大写字母、小写字母、数字、特殊字符中至少两类"
    return True, None


@auth_bp.post("/auth/login")
def login():
    """POST /api/auth/login — 登录限速：5次/分钟/IP"""
    limiter = current_app.extensions.get("limiter")
    if limiter:
        limiter.limit("5 per minute")
    data     = request.get_json(force=True)
    role     = data.get("role", "student")
    account  = data.get("account", "").strip()
    password = data.get("password", "")

    user = None
    if role == "student":
        user = Student.query.filter(
            (Student.student_id == account) | (Student.email == account)
        ).first()
    elif role == "teacher":
        user = Teacher.query.filter(
            (Teacher.teacher_id == account) | (Teacher.email == account)
        ).first()
    elif role == "admin":
        user = Admin.query.filter_by(account=account).first()

    # 统一错误信息，防止用户枚举
    if user is None:
        return jsonify({"msg": "账号或密码错误"}), 401
    if user.password_hash is None:
        return jsonify({"msg": "账号或密码错误"}), 401
    if not check_password_hash(user.password_hash, password):
        return jsonify({"msg": "账号或密码错误"}), 401
    if hasattr(user, "is_active") and user.is_active is False:
        return jsonify({"msg": "账号已停用，请联系管理员"}), 403

    uid = (user.student_id if role == "student"
           else user.teacher_id if role == "teacher"
           else str(user.admin_id))

    token = create_access_token(identity=json.dumps({"role": role, "id": uid}))
    is_super = (role == "admin" and (uid == "1" or user.role == "super_admin"))
    # 登录日志（无 JWT 上下文，手动写入）
    try:
        db.session.add(OperationLog(
            operator_id=f"{role}:{uid}", action="auth.login",
            target_type="session", target_id=uid,
            detail=json.dumps({"role": role}, ensure_ascii=False),
            ip_address=request.remote_addr or "",
        ))
        db.session.commit()
    except Exception:
        db.session.rollback()
    return jsonify({"access_token": token, "role": role, "id": uid,
                    "name": user.name, "is_super": is_super}), 200


@auth_bp.post("/auth/activate/student")
def activate_student():
    """POST /api/auth/activate/student — 学生激活预创建账号"""
    data            = request.get_json(force=True)
    student_id      = data.get("student_id", "").strip()
    activation_code = data.get("activation_code", "").strip()
    password        = data.get("password", "")

    if not student_id:
        return jsonify({"msg": "学号不能为空"}), 400
    if not activation_code:
        return jsonify({"msg": "激活校验码不能为空"}), 400
    if not password:
        return jsonify({"msg": "密码不能为空"}), 400
    ok, err = _password_ok(password)
    if not ok:
        return jsonify({"msg": err}), 400

    student = Student.query.get(student_id)
    if student is None:
        return jsonify({"msg": "学号未在系统中注册，请联系管理员"}), 404
    if student.password_hash is not None:
        return jsonify({"msg": "该账号已激活，请直接登录"}), 409
    if not student.activation_code_hash:
        return jsonify({"msg": "该账号尚未生成激活校验码，请联系管理员重置"}), 403
    if not check_password_hash(student.activation_code_hash, activation_code):
        return jsonify({"msg": "激活校验码错误，请核对后重试"}), 403

    if "name" in data and data["name"].strip():
        if data["name"].strip() != student.name:
            return jsonify({"msg": "姓名与预注册信息不符"}), 403

    student.password_hash        = generate_password_hash(password)
    student.activation_code_hash = None

    if "email" in data and data["email"]:
        dup = Student.query.filter(
            Student.email == data["email"],
            Student.student_id != student_id
        ).first()
        if dup:
            return jsonify({"msg": "该邮箱已被其他账号使用"}), 409
        student.email = data["email"]
    if "phone" in data:
        student.phone = data["phone"]

    db.session.commit()
    # 激活日志
    try:
        db.session.add(OperationLog(
            operator_id=f"student:{student_id}", action="auth.activate",
            target_type="student", target_id=student_id,
            ip_address=request.remote_addr or "",
        ))
        db.session.commit()
    except Exception:
        db.session.rollback()
    token = create_access_token(identity=json.dumps({"role": "student", "id": student_id}))
    return jsonify({
        "msg": "激活成功", "name": student.name,
        "access_token": token, "role": "student", "id": student_id,
    }), 200


@auth_bp.put("/auth/password")
@jwt_required()
def change_password():
    """PUT /api/auth/password — 修改当前用户密码"""
    raw = get_jwt_identity()
    try:
        identity = json.loads(raw) if isinstance(raw, str) else raw
    except Exception:
        return jsonify({"msg": "身份验证失败"}), 401

    role = identity.get("role")
    uid  = identity.get("id")
    data = request.get_json(force=True)
    old_password = data.get("old_password", "")
    new_password = data.get("new_password", "")

    if not old_password or not new_password:
        return jsonify({"msg": "旧密码和新密码不能为空"}), 400
    ok, err = _password_ok(new_password)
    if not ok:
        return jsonify({"msg": err}), 400

    user = None
    if role == "student":
        user = Student.query.get(uid)
    elif role == "teacher":
        user = Teacher.query.get(uid)
    elif role == "admin":
        user = Admin.query.get(int(uid))
    else:
        return jsonify({"msg": "无效角色"}), 400

    if user is None:
        return jsonify({"msg": "用户不存在"}), 404
    if not check_password_hash(user.password_hash, old_password):
        return jsonify({"msg": "旧密码错误"}), 401

    user.password_hash = generate_password_hash(new_password)
    audit_log("auth.change_password", "user", uid)
    db.session.commit()
    return jsonify({"msg": "密码修改成功"}), 200


@auth_bp.get("/auth/me")
@jwt_required()
def check_me():
    """GET /api/auth/me — 校验 JWT 对应账号是否仍存在且未停用"""
    raw = get_jwt_identity()
    try:
        identity = json.loads(raw) if isinstance(raw, str) else raw
    except Exception:
        return jsonify({"msg": "身份验证失败"}), 401

    role = identity.get("role")
    uid  = identity.get("id")

    user = None
    if role == "student":
        user = Student.query.get(uid)
    elif role == "teacher":
        user = Teacher.query.get(uid)
    elif role == "admin":
        user = Admin.query.get(int(uid))
    else:
        return jsonify({"msg": "无效角色"}), 400

    if user is None:
        return jsonify({"msg": "账号不存在或已被删除"}), 404
    if hasattr(user, "is_active") and user.is_active is False:
        return jsonify({"msg": "账号已停用"}), 403

    return jsonify({"ok": True, "role": role, "id": uid, "name": user.name}), 200


# ── 个人信息 ──────────────────────────────────────────

@auth_bp.get("/auth/me/profile")
@jwt_required()
def get_my_profile():
    raw = get_jwt_identity()
    try:
        identity = json.loads(raw) if isinstance(raw, str) else raw
    except Exception:
        return jsonify({"msg": "身份验证失败"}), 401
    role = identity.get("role")
    uid  = identity.get("id")
    user = None
    if role == "student":
        user = Student.query.get(uid)
    elif role == "teacher":
        user = Teacher.query.get(uid)
    elif role == "admin":
        user = Admin.query.get(int(uid))
    else:
        return jsonify({"msg": "无效角色"}), 400
    if user is None:
        return jsonify({"msg": "用户不存在"}), 404
    return jsonify(user.to_dict()), 200


@auth_bp.put("/auth/me/profile")
@jwt_required()
def update_my_profile():
    raw = get_jwt_identity()
    try:
        identity = json.loads(raw) if isinstance(raw, str) else raw
    except Exception:
        return jsonify({"msg": "身份验证失败"}), 401
    role = identity.get("role")
    uid  = identity.get("id")
    data = request.get_json(force=True)
    user = None
    if role == "student":
        user = Student.query.get(uid)
    elif role == "teacher":
        user = Teacher.query.get(uid)
    elif role == "admin":
        user = Admin.query.get(int(uid))
    else:
        return jsonify({"msg": "无效角色"}), 400
    if user is None:
        return jsonify({"msg": "用户不存在"}), 404
    try:
        if role == "student":
            _update_student_profile(user, data)
        elif role == "teacher":
            _update_teacher_profile(user, data)
        elif role == "admin":
            _update_admin_profile(user, data)
    except ValueError as e:
        return jsonify({"msg": str(e)}), 400
    audit_log("auth.update_profile", "user", uid, {"role": role, "fields": list(data.keys())})
    db.session.commit()
    return jsonify({"msg": "个人信息更新成功", "profile": user.to_dict()}), 200


def _update_student_profile(student, data):
    if "gender" in data and data["gender"]:
        if data["gender"] not in ("男", "女"):
            raise ValueError("性别只能为'男'或'女'")
        student.gender = data["gender"]
    if "phone" in data:
        p = data["phone"]
        if p is not None and p != "" and len(p) > 20:
            raise ValueError("电话号码过长")
        student.phone = p if p else None
    if "email" in data:
        e = data["email"]
        if e is not None and e != "":
            if len(e) > 100:
                raise ValueError("邮箱地址过长")
            dup = Student.query.filter(
                Student.email == e, Student.student_id != student.student_id
            ).first()
            if dup:
                raise ValueError("该邮箱已被其他账号使用")
        student.email = e if e else None


def _update_teacher_profile(teacher, data):
    if "title" in data and data["title"] is not None:
        if len(data["title"]) > 50: raise ValueError("职称名称过长")
        teacher.title = data["title"]
    if "department" in data and data["department"] is not None:
        if len(data["department"]) > 100: raise ValueError("院系名称过长")
        teacher.department = data["department"]
    if "phone" in data:
        p = data["phone"]
        if p is not None and p != "" and len(p) > 20: raise ValueError("电话号码过长")
        teacher.phone = p if p else None
    if "email" in data:
        e = data["email"]
        if e is not None and e != "":
            if len(e) > 100: raise ValueError("邮箱地址过长")
            dup = Teacher.query.filter(
                Teacher.email == e, Teacher.teacher_id != teacher.teacher_id
            ).first()
            if dup: raise ValueError("该邮箱已被其他账号使用")
        teacher.email = e if e else None


def _update_admin_profile(admin, data):
    if "name" in data and data["name"] is not None and data["name"].strip():
        if len(data["name"]) > 50: raise ValueError("姓名过长")
        admin.name = data["name"].strip()
