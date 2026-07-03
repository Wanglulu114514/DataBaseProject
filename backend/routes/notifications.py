# backend/routes/notifications.py
"""通知路由"""
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from models import db, Notification, Admin
from routes import _identity

notif_bp = Blueprint("notifications", __name__)


def send_notification(recipient_type: str, recipient_id: str,
                      title: str, content: str, notif_type: str,
                      ref_url: str = None):
    """发送通知给单个用户（供其他蓝图内部调用，不 commit）"""
    recipient = f"{recipient_type}:{recipient_id}"
    n = Notification(
        recipient=recipient, title=title, content=content,
        notif_type=notif_type, ref_url=ref_url
    )
    db.session.add(n)
    # 由调用方 commit


def send_to_admins(title: str, content: str, notif_type: str,
                   ref_url: str = None):
    """向所有管理员群发通知（不 commit）"""
    admins = Admin.query.all()
    for a in admins:
        n = Notification(
            recipient=f"admin:{a.admin_id}",
            title=title, content=content,
            notif_type=notif_type, ref_url=ref_url
        )
        db.session.add(n)
    # 由调用方 commit


@notif_bp.get("/notifications")
@jwt_required()
def list_notifications():
    """GET /api/notifications — 获取当前用户通知"""
    identity = _identity()
    recipient = f"{identity.get('role')}:{identity.get('id')}"
    page = request.args.get("page", 1, type=int)
    per_page = request.args.get("per_page", 20, type=int)
    unread_only = request.args.get("unread_only", type=bool)
    q = Notification.query.filter_by(recipient=recipient)
    if unread_only: q = q.filter_by(is_read=False)
    pag = q.order_by(Notification.created_at.desc()).paginate(
        page=page, per_page=per_page, error_out=False
    )
    return jsonify({
        "data": [n.to_dict() for n in pag.items],
        "total": pag.total, "page": pag.page, "per_page": per_page
    }), 200


@notif_bp.get("/notifications/unread-count")
@jwt_required()
def unread_count():
    """GET /api/notifications/unread-count"""
    identity = _identity()
    recipient = f"{identity.get('role')}:{identity.get('id')}"
    count = Notification.query.filter_by(recipient=recipient, is_read=False).count()
    return jsonify({"count": count}), 200


@notif_bp.put("/notifications/<int:notif_id>/read")
@jwt_required()
def mark_read(notif_id):
    """PUT /api/notifications/<id>/read"""
    identity = _identity()
    n = Notification.query.get_or_404(notif_id)
    expected = f"{identity.get('role')}:{identity.get('id')}"
    if n.recipient != expected:
        return jsonify({"msg": "无权限"}), 403
    n.is_read = True
    db.session.commit()
    return jsonify({"msg": "已标记为已读"}), 200


@notif_bp.put("/notifications/read-all")
@jwt_required()
def mark_all_read():
    """PUT /api/notifications/read-all"""
    identity = _identity()
    recipient = f"{identity.get('role')}:{identity.get('id')}"
    Notification.query.filter_by(recipient=recipient, is_read=False).update(
        {Notification.is_read: True}, synchronize_session=False
    )
    db.session.commit()
    return jsonify({"msg": "全部标记为已读"}), 200
