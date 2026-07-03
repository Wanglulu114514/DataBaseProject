# backend/routes/appeals.py
"""成绩申诉路由"""
from datetime import datetime
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from models import db, GradeAppeal, Score, Student
from routes import _identity, audit_log

appeals_bp = Blueprint("appeals", __name__)


@appeals_bp.get("/appeals")
@jwt_required()
def list_appeals():
    identity = _identity()
    role = identity.get("role")
    q = GradeAppeal.query
    if role == "student":
        q = q.filter_by(student_id=identity["id"])
    elif role != "admin":
        return jsonify({"msg": "无权限"}), 403
    return jsonify([a.to_dict() for a in q.order_by(GradeAppeal.created_at.desc()).all()]), 200


@appeals_bp.post("/appeals")
@jwt_required()
def create_appeal():
    identity = _identity()
    if identity.get("role") != "student":
        return jsonify({"msg": "仅学生可提交申诉"}), 403
    data = request.get_json(force=True)
    score_id = data.get("score_id")
    reason = data.get("reason", "").strip()
    if not score_id or not reason:
        return jsonify({"msg": "请填写完整的申诉信息"}), 400
    score = Score.query.get(score_id)
    if not score or score.student_id != identity["id"]:
        return jsonify({"msg": "成绩记录不存在"}), 404
    existing = GradeAppeal.query.filter_by(score_id=score_id, status="待处理").first()
    if existing:
        return jsonify({"msg": "该成绩已有待处理的申诉"}), 409
    a = GradeAppeal(student_id=identity["id"], score_id=score_id, reason=reason)
    db.session.add(a)
    db.session.flush()
    from routes.notifications import send_notification, send_to_admins
    student = Student.query.get(identity["id"])
    stu_name = student.name if student else identity["id"]
    send_to_admins("新成绩申诉", f"学生 {stu_name}（{identity['id']}）提交了成绩申诉：{reason[:50]}...", "appeal_new")
    audit_log("appeal.create", "grade_appeal", str(a.appeal_id), {"score_id": score_id, "student_id": identity["id"]})
    db.session.commit()
    return jsonify(a.to_dict()), 201


@appeals_bp.put("/appeals/<int:appeal_id>")
@jwt_required()
def review_appeal(appeal_id):
    identity = _identity()
    if identity.get("role") != "admin":
        return jsonify({"msg": "仅管理员可处理申诉"}), 403
    a = GradeAppeal.query.get_or_404(appeal_id)
    data = request.get_json(force=True)
    status = data.get("status")
    if status not in ("已受理", "已驳回"):
        return jsonify({"msg": "状态值无效"}), 400
    a.status = status
    a.response = data.get("response", "")
    a.handled_by = f"{identity.get('role')}:{identity.get('id')}"
    a.resolved_at = datetime.utcnow()
    db.session.flush()
    from routes.notifications import send_notification
    status_label = "受理" if status == "已受理" else "驳回"
    send_notification("student", a.student_id,
        f"申诉已被{status_label}", f"您的成绩申诉已被{status_label}" + (f"，回复：{a.response}" if a.response else ""),
        "appeal_resolved")
    audit_log("appeal.review", "grade_appeal", str(appeal_id), {"status": status, "student_id": a.student_id})
    db.session.commit()
    return jsonify(a.to_dict()), 200
