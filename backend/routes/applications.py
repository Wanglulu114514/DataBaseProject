# backend/routes/applications.py
"""选题申请路由"""
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from models import db, Application, Topic, Score
from routes import _identity, audit_log

apps_bp = Blueprint("applications", __name__)

@apps_bp.get("/applications")
@jwt_required()
def list_applications():
    identity = _identity()
    role = identity.get("role")
    q = Application.query
    if role == "student": q = q.filter_by(student_id=identity["id"])
    elif role == "teacher":
        topic_ids = [t.topic_id for t in Topic.query.filter_by(teacher_id=identity["id"]).all()]
        q = q.filter(Application.topic_id.in_(topic_ids))
    apps = q.order_by(Application.apply_time.desc()).all()
    return jsonify([a.to_dict() for a in apps]), 200

@apps_bp.post("/applications")
@jwt_required()
def create_application():
    identity = _identity()
    if identity.get("role") != "student": return jsonify({"msg": "仅学生可申请课题"}), 403
    data = request.get_json(force=True)
    topic_id = data.get("topic_id")
    student_id = identity["id"]
    active = Application.query.filter(Application.student_id == student_id, Application.status.in_(["待确认", "已通过"])).first()
    if active: return jsonify({"msg": f"您已有「{active.status}」的选题申请，不可重复申请"}), 409
    existing = Application.query.filter_by(student_id=student_id, topic_id=topic_id).filter(Application.status != "已拒绝").first()
    if existing: return jsonify({"msg": "已申请该课题"}), 409
    topic = Topic.query.get_or_404(topic_id)
    if topic.status != "已发布": return jsonify({"msg": "课题不在可申请状态"}), 400
    approved = Application.query.filter_by(student_id=student_id, status="已通过").first()
    if approved: return jsonify({"msg": "您已有通过的选题，不能再申请"}), 409
    app = Application(student_id=student_id, topic_id=topic_id)
    db.session.add(app)
    db.session.flush()
    from routes.notifications import send_notification
    send_notification("teacher", topic.teacher_id,
                      "新选题申请", f"学生 {app.student.name}（{student_id}）申请了您的课题「{topic.title}」",
                      "application_new")
    db.session.commit()
    return jsonify(app.to_dict()), 201

@apps_bp.put("/applications/<int:app_id>")
@jwt_required()
def review_application(app_id):
    identity = _identity()
    if identity.get("role") not in ("teacher", "admin"): return jsonify({"msg": "无权限"}), 403
    app_obj = Application.query.get_or_404(app_id)
    data = request.get_json(force=True)
    status = data.get("status")
    reason = data.get("reason", "")
    if status not in ("已通过", "已拒绝"): return jsonify({"msg": "status 必须为 '已通过' 或 '已拒绝'"}), 400
    app_obj.status = status
    app_obj.reason = reason if status == "已拒绝" else None
    if status == "已通过":
        student = app_obj.student
        student.supervisor_id = app_obj.topic.teacher_id
        if student.score is None: db.session.add(Score(student_id=student.student_id))
        topic = db.session.query(Topic).filter(Topic.topic_id == app_obj.topic_id).with_for_update().first()
        approved_count = Application.query.filter_by(topic_id=topic.topic_id, status="已通过").count()
        if approved_count >= topic.quota: topic.status = "已完结"
    db.session.commit()
    audit_log("application.review", "application", str(app_id), {"student_id": app_obj.student_id, "topic_id": app_obj.topic_id, "status": status})
    from routes.notifications import send_notification
    if status == "已通过":
        send_notification("student", app_obj.student_id, "选题申请已通过", f"您申请的课题「{app_obj.topic.title}」已通过审核", "application_approved")
    elif status == "已拒绝":
        send_notification("student", app_obj.student_id, "选题申请未通过", f"课题「{app_obj.topic.title}」未通过审核" + (f"：{reason}" if reason else ""), "application_rejected")
    if status in ("已通过", "已拒绝"): db.session.commit()
    return jsonify(app_obj.to_dict()), 200
