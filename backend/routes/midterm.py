# backend/routes/midterm.py
"""中期检查路由"""
import os
from flask import Blueprint, request, jsonify, current_app
from flask_jwt_extended import jwt_required
from werkzeug.utils import secure_filename
from models import db, MidtermCheck, Student, Proposal
from routes import _identity, audit_log

midterm_bp = Blueprint("midterm", __name__)

@midterm_bp.get("/midterm")
@jwt_required()
def list_midterm():
    identity = _identity()
    if identity.get("role") == "student": checks = MidtermCheck.query.filter_by(student_id=identity["id"]).all()
    elif identity.get("role") == "teacher":
        student_ids = [s.student_id for s in Student.query.filter_by(supervisor_id=identity["id"]).all()]
        checks = MidtermCheck.query.filter(MidtermCheck.student_id.in_(student_ids)).all()
    else: checks = MidtermCheck.query.all()
    return jsonify([c.to_dict() for c in checks]), 200

@midterm_bp.get("/midterm/students/search")
@jwt_required()
def search_students_for_midterm():
    identity = _identity()
    if identity.get("role") != "teacher": return jsonify({"msg": "仅教师可用"}), 403
    q = request.args.get("q", "").strip()
    students = Student.query.filter(Student.supervisor_id == identity["id"])
    if q:
        like = f"%{q}%"
        students = students.filter(Student.student_id.like(like) | Student.name.like(like))
    students = students.order_by(Student.student_id).limit(20).all()
    return jsonify([{"student_id": s.student_id, "name": s.name, "major_name": s.major.major_name if s.major else None, "class_name": s.class_info.class_name if s.class_info else None} for s in students]), 200

@midterm_bp.post("/midterm")
@jwt_required()
def create_midterm():
    identity = _identity()
    if identity.get("role") not in ("teacher", "admin"): return jsonify({"msg": "仅教师可填写中期检查"}), 403
    data = request.get_json(force=True)
    target_student_id = data.get("student_id")
    if target_student_id:
        proposal = Proposal.query.filter_by(student_id=target_student_id, status="通过").first()
        if not proposal: return jsonify({"msg": "该学生的开题报告尚未通过，不能进行中期检查"}), 400
    file_path = None
    file = request.files.get("file") if request.files else None
    if file:
        filename = secure_filename(f"midterm_{target_student_id}_{file.filename}")
        save_dir = os.path.join(current_app.config["UPLOAD_FOLDER"], "midterm")
        os.makedirs(save_dir, exist_ok=True)
        file.save(os.path.join(save_dir, filename))
        file_path = f"midterm/{filename}"
    check = MidtermCheck(student_id=data["student_id"], teacher_id=identity["id"] if identity["role"] == "teacher" else data.get("teacher_id"), progress_desc=data.get("progress_desc"), problems=data.get("problems"), conclusion=data.get("conclusion", "通过"), file_path=file_path)
    db.session.add(check); db.session.flush()
    from routes.notifications import send_notification
    conclusion_map = {"通过": "已通过", "需整改": "需要整改", "不通过": "未通过"}
    send_notification("student", data["student_id"],
        "中期检查结果", f"您的中期检查结果为：{conclusion_map.get(data.get('conclusion', '通过'), data.get('conclusion', '通过'))}",
        "midterm_result")
    audit_log("midterm.create", "midterm_check", str(check.check_id), {"student_id": data["student_id"], "conclusion": data.get("conclusion", "通过")})
    db.session.commit()
    return jsonify(check.to_dict()), 201

@midterm_bp.put("/midterm/<int:check_id>")
@jwt_required()
def update_midterm(check_id):
    identity = _identity()
    check = MidtermCheck.query.get_or_404(check_id)
    if identity.get("role") not in ("teacher", "admin"): return jsonify({"msg": "无权限"}), 403
    data = request.get_json(force=True)
    for field in ("progress_desc", "problems", "conclusion"):
        if field in data: setattr(check, field, data[field])
    file = request.files.get("file") if request.files else None
    if file:
        from werkzeug.utils import secure_filename
        filename = secure_filename(f"midterm_{check.student_id}_{file.filename}")
        save_dir = os.path.join(current_app.config["UPLOAD_FOLDER"], "midterm")
        os.makedirs(save_dir, exist_ok=True)
        file.save(os.path.join(save_dir, filename))
        check.file_path = f"midterm/{filename}"
    db.session.flush()
    from routes.notifications import send_notification
    if "conclusion" in data:
        conclusion_map = {"通过": "已通过", "需整改": "需要整改", "不通过": "未通过"}
        send_notification("student", check.student_id,
            "中期检查结果更新", f"您的中期检查结果已更新为：{conclusion_map.get(data['conclusion'], data['conclusion'])}",
            "midterm_result")
    audit_log("midterm.update", "midterm_check", str(check_id), {"fields": list(data.keys()), "student_id": check.student_id})
    db.session.commit()
    return jsonify(check.to_dict()), 200
