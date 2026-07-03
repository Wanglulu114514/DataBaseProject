# backend/routes/misc.py
"""杂项路由：公共选项数据"""
from flask import Blueprint, jsonify
from flask_jwt_extended import jwt_required
from models import Major, ClassInfo, Teacher

misc_bp = Blueprint("misc", __name__)


@misc_bp.get("/misc/majors")
@jwt_required()
def list_majors():
    return jsonify([m.to_dict() for m in Major.query.order_by(Major.major_name).all()]), 200


@misc_bp.get("/misc/classes")
@jwt_required()
def list_classes():
    major_id = __import__("flask", fromlist=["request"]).request.args.get("major_id", type=int)
    q = ClassInfo.query
    if major_id:
        q = q.filter_by(major_id=major_id)
    return jsonify([c.to_dict() for c in q.order_by(ClassInfo.class_name).all()]), 200


@misc_bp.get("/misc/teachers")
@jwt_required()
def list_teachers():
    return jsonify([t.to_dict() for t in Teacher.query.order_by(Teacher.teacher_id).all()]), 200
