# backend/routes/defense.py
"""答辩安排路由"""
from datetime import datetime, timedelta
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from models import db, DefenseArrangement, Student, Teacher, student_defense, teacher_defense
from routes import _identity, audit_log

defense_bp = Blueprint("defense", __name__)


def _notify_defense(arrangement, student_ids, teacher_ids, action="安排"):
    """通知答辩安排相关的学生和教师"""
    from routes.notifications import send_notification
    dt_str = arrangement.defense_time.strftime("%Y-%m-%d %H:%M")
    loc = arrangement.location
    for sid in student_ids:
        student = Student.query.get(sid)
        stu_name = student.name if student else sid
        send_notification("student", sid,
            f"答辩{action}", f"您的答辩已{action}：{dt_str}，地点：{loc}",
            "defense_arranged")
    for tid in teacher_ids:
        teacher = Teacher.query.get(tid)
        t_name = teacher.name if teacher else tid
        send_notification("teacher", tid,
            f"答辩{action}", f"您参与的答辩已{action}：{dt_str}，地点：{loc}",
            "defense_arranged")


@defense_bp.get("/defense")
@jwt_required()
def list_defense():
    """GET /api/defense — 列出所有答辩安排"""
    identity = _identity()
    role = identity.get("role")
    if role == "student":
        arrangements = DefenseArrangement.query.join(
            student_defense,
            student_defense.c.arrangement_id == DefenseArrangement.arrangement_id
        ).filter(student_defense.c.student_id == identity["id"]).all()
    elif role == "teacher":
        arrangements = DefenseArrangement.query.join(
            teacher_defense,
            teacher_defense.c.arrangement_id == DefenseArrangement.arrangement_id
        ).filter(teacher_defense.c.teacher_id == identity["id"]).all()
    else:
        arrangements = DefenseArrangement.query.order_by(DefenseArrangement.defense_time).all()
    return jsonify([a.to_dict() for a in arrangements]), 200


@defense_bp.post("/defense")
@jwt_required()
def create_defense():
    """POST /api/defense — 创建答辩安排（仅管理员）"""
    identity = _identity()
    if identity.get("role") != "admin":
        return jsonify({"msg": "仅管理员可创建答辩安排"}), 403
    data = request.get_json(force=True)
    defense_time = data.get("defense_time")
    location = data.get("location", "").strip()
    group_no = data.get("group_no", 1)
    if not defense_time:
        return jsonify({"msg": "答辩时间不能为空"}), 400
    if not location:
        return jsonify({"msg": "答辩地点不能为空"}), 400
    try:
        dt = datetime.fromisoformat(defense_time)
    except Exception:
        return jsonify({"msg": "答辩时间格式无效"}), 400
    arrangement = DefenseArrangement(
        defense_time=dt, location=location, group_no=group_no
    )
    db.session.add(arrangement)
    db.session.flush()
    student_ids = data.get("student_ids", [])
    teacher_ids = data.get("teacher_ids", [])
    if student_ids:
        students = Student.query.filter(Student.student_id.in_(student_ids)).all()
        for s in students:
            db.session.execute(
                student_defense.insert().values(
                    student_id=s.student_id, arrangement_id=arrangement.arrangement_id
                )
            )
    if teacher_ids:
        teachers = Teacher.query.filter(Teacher.teacher_id.in_(teacher_ids)).all()
        for t in teachers:
            db.session.execute(
                teacher_defense.insert().values(
                    teacher_id=t.teacher_id, arrangement_id=arrangement.arrangement_id
                )
            )
    db.session.flush()
    _notify_defense(arrangement, student_ids, teacher_ids, "已安排")
    db.session.commit()
    audit_log("defense.create", "defense_arrangement", str(arrangement.arrangement_id))
    return jsonify({"msg": "答辩安排已创建", "arrangement": arrangement.to_dict()}), 201


@defense_bp.put("/defense/<int:arrangement_id>")
@jwt_required()
def update_defense(arrangement_id):
    """PUT /api/defense/<id> — 更新答辩安排（仅管理员）"""
    identity = _identity()
    if identity.get("role") != "admin":
        return jsonify({"msg": "仅管理员可修改答辩安排"}), 403
    arrangement = DefenseArrangement.query.get_or_404(arrangement_id)
    data = request.get_json(force=True)
    if "defense_time" in data:
        try:
            arrangement.defense_time = datetime.fromisoformat(data["defense_time"])
        except Exception:
            return jsonify({"msg": "答辩时间格式无效"}), 400
    if "location" in data:
        arrangement.location = data["location"].strip()
    if "group_no" in data:
        arrangement.group_no = data["group_no"]
    if "student_ids" in data:
        old_student_ids = {r[0] for r in db.session.query(student_defense.c.student_id).filter(student_defense.c.arrangement_id == arrangement_id).all()}
        db.session.execute(
            student_defense.delete().where(
                student_defense.c.arrangement_id == arrangement_id
            )
        )
        new_student_ids = set(data["student_ids"])
        for sid in data["student_ids"]:
            db.session.execute(
                student_defense.insert().values(student_id=sid, arrangement_id=arrangement_id)
            )
        _notify_defense(arrangement, list(new_student_ids - old_student_ids), [], "已安排")
        _notify_defense(arrangement, list(old_student_ids - new_student_ids), [], "已取消")
    if "teacher_ids" in data:
        old_teacher_ids = {r[0] for r in db.session.query(teacher_defense.c.teacher_id).filter(teacher_defense.c.arrangement_id == arrangement_id).all()}
        db.session.execute(
            teacher_defense.delete().where(
                teacher_defense.c.arrangement_id == arrangement_id
            )
        )
        new_teacher_ids = set(data["teacher_ids"])
        for tid in data["teacher_ids"]:
            db.session.execute(
                teacher_defense.insert().values(teacher_id=tid, arrangement_id=arrangement_id)
            )
        _notify_defense(arrangement, [], list(new_teacher_ids - old_teacher_ids), "已安排")
        _notify_defense(arrangement, [], list(old_teacher_ids - new_teacher_ids), "已取消")
    # 时间/地点变更通知所有现有参与者
    if "defense_time" in data or "location" in data:
        current_sids = {r[0] for r in db.session.query(student_defense.c.student_id).filter(student_defense.c.arrangement_id == arrangement_id).all()}
        current_tids = {r[0] for r in db.session.query(teacher_defense.c.teacher_id).filter(teacher_defense.c.arrangement_id == arrangement_id).all()}
        _notify_defense(arrangement, list(current_sids), list(current_tids), "已更新")
    db.session.commit()
    audit_log("defense.update", "defense_arrangement", str(arrangement_id))
    return jsonify(arrangement.to_dict()), 200


@defense_bp.delete("/defense/<int:arrangement_id>")
@jwt_required()
def delete_defense(arrangement_id):
    """DELETE /api/defense/<id> — 删除答辩安排（仅管理员）"""
    identity = _identity()
    if identity.get("role") != "admin":
        return jsonify({"msg": "仅管理员可删除答辩安排"}), 403
    arrangement = DefenseArrangement.query.get_or_404(arrangement_id)
    old_sids = {r[0] for r in db.session.query(student_defense.c.student_id).filter(student_defense.c.arrangement_id == arrangement_id).all()}
    old_tids = {r[0] for r in db.session.query(teacher_defense.c.teacher_id).filter(teacher_defense.c.arrangement_id == arrangement_id).all()}
    db.session.execute(
        student_defense.delete().where(student_defense.c.arrangement_id == arrangement_id)
    )
    db.session.execute(
        teacher_defense.delete().where(teacher_defense.c.arrangement_id == arrangement_id)
    )
    db.session.delete(arrangement)
    db.session.flush()
    _notify_defense(arrangement, list(old_sids), list(old_tids), "已取消")
    db.session.commit()
    audit_log("defense.delete", "defense_arrangement", str(arrangement_id))
    return jsonify({"msg": "答辩安排已删除"}), 200


@defense_bp.get("/defense/students")
@jwt_required()
def list_available_students():
    """GET /api/defense/students — 获取可选学生列表（已选题且未安排答辩）"""
    identity = _identity()
    if identity.get("role") != "admin":
        return jsonify({"msg": "无权限"}), 403
    from models import Application
    approved = Application.query.filter_by(status="已通过").all()
    approved_ids = {a.student_id for a in approved}
    arranged_ids = {
        r[0] for r in db.session.query(student_defense.c.student_id).distinct().all()
    }
    available = approved_ids - arranged_ids
    students = Student.query.filter(Student.student_id.in_(available)).order_by(Student.student_id).all()
    return jsonify([s.to_dict() for s in students]), 200


@defense_bp.get("/defense/teachers")
@jwt_required()
def list_available_teachers():
    """GET /api/defense/teachers — 获取可选教师列表"""
    identity = _identity()
    if identity.get("role") != "admin":
        return jsonify({"msg": "无权限"}), 403
    teachers = Teacher.query.order_by(Teacher.teacher_id).all()
    return jsonify([t.to_dict() for t in teachers]), 200


@defense_bp.get("/defense/next-group")
@jwt_required()
def get_next_group_no():
    """GET /api/defense/next-group — 获取下一个可用的答辩小组编号"""
    identity = _identity()
    if identity.get("role") != "admin":
        return jsonify({"msg": "无权限"}), 403
    last = DefenseArrangement.query.order_by(
        DefenseArrangement.group_no.desc()
    ).first()
    next_no = (last.group_no + 1) if last else 1
    return jsonify({"next_group_no": next_no}), 200


@defense_bp.get("/defense/random-teachers")
@jwt_required()
def random_select_teachers():
    """GET /api/defense/random-teachers — 随机抽取教师（优先场数少的，同半天不冲突）"""
    identity = _identity()
    if identity.get("role") != "admin":
        return jsonify({"msg": "无权限"}), 403

    defense_time = request.args.get("defense_time", "").strip()
    count = request.args.get("count", 3, type=int)

    if not defense_time:
        return jsonify({"msg": "请提供答辩时间"}), 400

    try:
        target_dt = datetime.fromisoformat(defense_time)
    except Exception:
        return jsonify({"msg": "答辩时间格式无效"}), 400

    # 判定半天时段：上午 < 12:30，下午 >= 12:30
    is_morning = target_dt.hour < 12 or (target_dt.hour == 12 and target_dt.minute < 30)

    # 计算该半天窗口
    if is_morning:
        window_start = target_dt.replace(hour=0, minute=0, second=0, microsecond=0)
        window_end = target_dt.replace(hour=12, minute=29, second=59, microsecond=999999)
    else:
        window_start = target_dt.replace(hour=12, minute=30, second=0, microsecond=0)
        window_end = target_dt.replace(hour=23, minute=59, second=59, microsecond=999999)

    # 统计每个教师已安排的答辩场数
    from sqlalchemy import func
    teacher_counts = dict(
        db.session.query(
            teacher_defense.c.teacher_id,
            func.count(teacher_defense.c.arrangement_id)
        ).group_by(teacher_defense.c.teacher_id).all()
    )

    # 找出该半天内已有安排的教师
    busy_teacher_ids = set()
    conflicting = DefenseArrangement.query.filter(
        DefenseArrangement.defense_time >= window_start,
        DefenseArrangement.defense_time <= window_end
    ).all()
    for arr in conflicting:
        tids = db.session.query(teacher_defense.c.teacher_id).filter(
            teacher_defense.c.arrangement_id == arr.arrangement_id
        ).all()
        for (tid,) in tids:
            busy_teacher_ids.add(tid)

    # 所有教师按答辩场数排序（场数少的优先），排除同半天冲突的
    all_teachers = Teacher.query.order_by(Teacher.teacher_id).all()
    available = [
        t for t in all_teachers
        if t.teacher_id not in busy_teacher_ids
    ]
    available.sort(key=lambda t: teacher_counts.get(t.teacher_id, 0))

    result = available[:count]
    return jsonify([
        {
            "teacher_id": t.teacher_id,
            "name": t.name,
            "title": getattr(t, "title", ""),
            "defense_count": teacher_counts.get(t.teacher_id, 0),
        }
        for t in result
    ]), 200
