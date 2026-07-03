# backend/routes/deadlines.py
"""截止日期管理路由"""
from datetime import datetime
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from models import db, Deadline
from routes import _identity, audit_log

deadlines_bp = Blueprint("deadlines", __name__)


@deadlines_bp.get("/deadlines")
@jwt_required()
def list_deadlines():
    year = request.args.get("academic_year")
    q = Deadline.query
    if year:
        q = q.filter_by(academic_year=year)
    return jsonify([d.to_dict() for d in q.order_by(Deadline.start_time).all()]), 200


@deadlines_bp.post("/deadlines")
@jwt_required()
def create_deadline():
    identity = _identity()
    if identity.get("role") != "admin":
        return jsonify({"msg": "仅管理员可设置截止日期"}), 403
    data = request.get_json(force=True)
    phase = data.get("phase", "").strip()
    start_time = data.get("start_time")
    end_time = data.get("end_time")
    academic_year = data.get("academic_year", "").strip()
    if not all([phase, start_time, end_time, academic_year]):
        return jsonify({"msg": "请填写完整信息"}), 400
    start_dt = datetime.fromisoformat(start_time)
    end_dt = datetime.fromisoformat(end_time)
    if start_dt > end_dt:
        return jsonify({"msg": "开始时间不得晚于结束时间"}), 400
    d = Deadline(
        phase=phase, academic_year=academic_year,
        start_time=start_dt,
        end_time=end_dt,
        created_by=f"{identity.get('role')}:{identity.get('id')}"
    )
    db.session.add(d)
    db.session.flush()
    audit_log("deadline.create", "deadline", str(d.deadline_id), {"phase": phase})
    db.session.commit()
    return jsonify(d.to_dict()), 201


@deadlines_bp.put("/deadlines/<int:deadline_id>")
@jwt_required()
def update_deadline(deadline_id):
    identity = _identity()
    if identity.get("role") != "admin":
        return jsonify({"msg": "仅管理员可修改截止日期"}), 403
    d = Deadline.query.get_or_404(deadline_id)
    data = request.get_json(force=True)
    for field in ("phase", "academic_year"):
        if field in data:
            setattr(d, field, data[field])
    for field in ("start_time", "end_time"):
        if field in data:
            setattr(d, field, datetime.fromisoformat(data[field]))
    if d.start_time and d.end_time and d.start_time > d.end_time:
        db.session.rollback()
        return jsonify({"msg": "开始时间不得晚于结束时间"}), 400
    audit_log("deadline.update", "deadline", str(deadline_id), {"fields": list(data.keys())})
    db.session.commit()
    return jsonify(d.to_dict()), 200


@deadlines_bp.delete("/deadlines/<int:deadline_id>")
@jwt_required()
def delete_deadline(deadline_id):
    identity = _identity()
    if identity.get("role") != "admin":
        return jsonify({"msg": "仅管理员可删除截止日期"}), 403
    d = Deadline.query.get_or_404(deadline_id)
    audit_log("deadline.delete", "deadline", str(deadline_id), {"phase": d.phase})
    db.session.delete(d)
    db.session.commit()
    return jsonify({"msg": "已删除"}), 200


@deadlines_bp.get("/deadlines/check")
@jwt_required()
def check_deadline_window():
    """检查指定阶段当前是否在截止日期窗口内。

    Query param: phase — one of topic_selection / proposal / midterm / thesis / defense
    Returns: { in_window, deadline, msg }
    """
    phase = request.args.get("phase", "").strip()
    if not phase:
        return jsonify({"msg": "缺少 phase 参数"}), 400

    now = datetime.now()
    d = Deadline.query.filter_by(phase=phase).order_by(Deadline.start_time.desc()).first()

    if not d:
        # 没有设置截止日期 → 不拦截，允许提交
        return jsonify({"in_window": True, "deadline": None, "msg": "未设置截止日期，可自由提交"}), 200

    if now < d.start_time:
        return jsonify({
            "in_window": False,
            "deadline": d.to_dict(),
            "msg": f"{d.phase} 阶段尚未开始（开始时间：{d.start_time.strftime('%Y-%m-%d %H:%M')}）",
        }), 200

    if now > d.end_time:
        return jsonify({
            "in_window": False,
            "deadline": d.to_dict(),
            "msg": f"{d.phase} 阶段已截止（截止时间：{d.end_time.strftime('%Y-%m-%d %H:%M')}）",
        }), 200

    return jsonify({
        "in_window": True,
        "deadline": d.to_dict(),
        "msg": f"在截止窗口内（截止时间：{d.end_time.strftime('%Y-%m-%d %H:%M')}）",
    }), 200
