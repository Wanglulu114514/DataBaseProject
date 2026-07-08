# backend/routes/topics.py
"""课题管理路由"""
from datetime import datetime
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from models import db, Topic
from routes import _identity, audit_log

topics_bp = Blueprint("topics", __name__)

@topics_bp.get("/topics")
@jwt_required()
def list_topics():
    status = request.args.get("status")
    page = int(request.args.get("page", 1))
    per_page = int(request.args.get("per_page", 20))
    identity = _identity()
    q = Topic.query
    if identity.get("role") == "teacher": q = q.filter_by(teacher_id=identity["id"])
    elif status: q = q.filter_by(status=status)
    else: q = q.filter_by(status="已发布")
    pagination = q.order_by(Topic.created_at.desc()).paginate(page=page, per_page=per_page, error_out=False)
    return jsonify({"total": pagination.total, "page": pagination.page, "data": [t.to_dict() for t in pagination.items]}), 200

@topics_bp.get("/topics/<int:topic_id>")
@jwt_required()
def get_topic(topic_id):
    return jsonify(Topic.query.get_or_404(topic_id).to_dict()), 200

@topics_bp.post("/topics")
@jwt_required()
def create_topic():
    identity = _identity()
    if identity.get("role") != "teacher": return jsonify({"msg": "仅教师可发布课题"}), 403
    data = request.get_json(force=True)
    valid_types = {"应用型", "研究型", "设计型", "工程型", "其他"}
    topic_type = data.get("type")
    if topic_type and topic_type not in valid_types:
        return jsonify({"msg": f"无效的课题类型「{topic_type}」，可选值：{', '.join(sorted(valid_types))}"}), 400
    t = Topic(title=data["title"], description=data.get("description"), type=topic_type, quota=data.get("quota", 1), teacher_id=identity["id"], academic_year=data.get("academic_year"))
    db.session.add(t)
    db.session.flush()
    from routes.notifications import send_to_admins
    from models import Teacher
    teacher = Teacher.query.get(identity["id"])
    teacher_name = teacher.name if teacher else identity["id"]
    send_to_admins("新课题待审核", f"教师 {teacher_name} 发布了新课题「{t.title}」，请审核", "topic_pending")
    audit_log("topic.create", "topic", str(t.topic_id))
    db.session.commit()
    return jsonify(t.to_dict()), 201

@topics_bp.put("/topics/<int:topic_id>")
@jwt_required()
def update_topic(topic_id):
    identity = _identity()
    t = Topic.query.get_or_404(topic_id)
    role = identity.get("role")
    if role == "teacher" and t.teacher_id != identity["id"]: return jsonify({"msg": "无权限"}), 403
    if role not in ("teacher", "admin"): return jsonify({"msg": "无权限"}), 403
    data = request.get_json(force=True)
    valid_types = {"应用型", "研究型", "设计型", "工程型", "其他"}
    for field in ("title", "description", "type", "quota"):
        if field in data:
            if field == "type" and data[field] not in valid_types:
                return jsonify({"msg": f"无效的课题类型「{data[field]}」，可选值：{', '.join(sorted(valid_types))}"}), 400
            setattr(t, field, data[field])
    if role == "admin" and "status" in data:
        t.status = data["status"]
        if data["status"] == "已发布" and t.publish_time is None: t.publish_time = datetime.utcnow()
        from routes.notifications import send_notification
        if data["status"] == "已发布":
            send_notification("teacher", t.teacher_id, "课题已通过审核", f"您的课题「{t.title}」已通过审核并发布", "topic_published")
        elif data["status"] == "未通过":
            send_notification("teacher", t.teacher_id, "课题未通过审核", f"您的课题「{t.title}」未通过审核", "topic_rejected")
    if role == "admin" and "status" in data:
        audit_log("topic.review", "topic", str(topic_id), {"status": data["status"]})
    else:
        audit_log("topic.update", "topic", str(topic_id), {"fields": [f for f in data]})
    db.session.commit()
    return jsonify(t.to_dict()), 200

@topics_bp.delete("/topics/<int:topic_id>")
@jwt_required()
def delete_topic(topic_id):
    identity = _identity()
    t = Topic.query.get_or_404(topic_id)
    if identity.get("role") == "teacher" and t.teacher_id != identity["id"]: return jsonify({"msg": "无权限"}), 403
    if identity.get("role") not in ("teacher", "admin"): return jsonify({"msg": "无权限"}), 403
    audit_log("topic.delete", "topic", str(topic_id))
    db.session.delete(t)
    db.session.commit()
    return jsonify({"msg": "已删除"}), 200
