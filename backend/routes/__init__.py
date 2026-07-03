# backend/routes/__init__.py
"""
共享工具：身份解析、权限校验、审计日志
"""
import json
from flask import request
from flask_jwt_extended import get_jwt_identity
from models import db, OperationLog


def _identity() -> dict:
    """从 JWT 中解析身份信息，返回 {'role': '...', 'id': '...'}"""
    raw = get_jwt_identity()
    if isinstance(raw, str):
        try:
            return json.loads(raw)
        except Exception:
            return {}
    return raw or {}


def _require_role(*roles: str) -> bool:
    """检查当前用户是否具有指定角色之一"""
    identity = _identity()
    return identity.get("role") in roles


def _require_super_admin() -> bool:
    """检查当前用户是否为 super_admin（基于 admin.role 列，admin_id=1 始终为超管）"""
    identity = _identity()
    if identity.get("role") != "admin":
        return False
    aid = int(identity["id"])
    if aid == 1:
        return True
    from models import Admin
    admin = Admin.query.get(aid)
    return admin is not None and admin.role == "super_admin"


def audit_log(action: str, target_type: str = None, target_id: str = None, detail: dict = None):
    """写入审计日志（不主动 commit，由调用方事务统一提交）"""
    identity = _identity()
    operator_id = f"{identity.get('role','?')}:{identity.get('id','?')}"
    ip = request.remote_addr or ""
    try:
        log_entry = OperationLog(
            operator_id=operator_id,
            action=action,
            target_type=target_type,
            target_id=str(target_id) if target_id else None,
            detail=json.dumps(detail, ensure_ascii=False) if detail else None,
            ip_address=ip,
        )
        db.session.add(log_entry)
    except Exception:
        pass
