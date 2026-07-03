# backend/routes/proposals.py
"""开题报告路由"""
import os
from flask import Blueprint, request, jsonify, current_app, send_from_directory
from flask_jwt_extended import jwt_required
from werkzeug.utils import secure_filename
from models import db, Proposal, Application, Student
from routes import _identity, audit_log

proposals_bp = Blueprint("proposals", __name__)
ALLOWED_EXT = {"pdf", "doc", "docx"}

def _allowed(filename, file_storage=None):
    if not ("." in filename and filename.rsplit(".", 1)[1].lower() in ALLOWED_EXT): return False
    if file_storage:
        try:
            header = file_storage.read(8); file_storage.seek(0)
            if header[:4] == b'%PDF': return True
            if header[:4] == b'PK\x03\x04': return True
            if header[:8] == b'\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1': return True
            return True
        except Exception: return True
    return True

@proposals_bp.get("/proposals")
@jwt_required()
def list_proposals():
    identity = _identity()
    if identity.get("role") == "student":
        p = Proposal.query.filter_by(student_id=identity["id"]).first()
        return jsonify([p.to_dict()] if p else []), 200
    return jsonify([p.to_dict() for p in Proposal.query.order_by(Proposal.submit_time.desc()).all()]), 200

@proposals_bp.post("/proposals")
@jwt_required()
def upload_proposal():
    identity = _identity()
    if identity.get("role") != "student": return jsonify({"msg": "仅学生可上传开题报告"}), 403
    student_id = identity["id"]
    approved = Application.query.filter_by(student_id=student_id, status="已通过").first()
    if not approved: return jsonify({"msg": "请先完成选题后再提交开题报告"}), 400
    file = request.files.get("file")
    if not file or not _allowed(file.filename, file): return jsonify({"msg": "请上传 PDF/DOC/DOCX 格式文件"}), 400
    filename = secure_filename(f"proposal_{student_id}_{file.filename}")
    save_dir = os.path.join(current_app.config["UPLOAD_FOLDER"], "proposals")
    os.makedirs(save_dir, exist_ok=True)
    file.save(os.path.join(save_dir, filename))
    file_path = f"proposals/{filename}"
    existing = Proposal.query.filter_by(student_id=student_id).first()
    if existing:
        existing.file_path = file_path; existing.status = "待审核"
        db.session.flush()
        student = Student.query.get(student_id)
        if student and student.supervisor_id:
            from routes.notifications import send_notification
            send_notification("teacher", student.supervisor_id,
                "开题报告已提交", f"学生 {student.name}（{student_id}）已提交开题报告，请审核",
                "proposal_submitted")
        audit_log("proposal.upload", "proposal", str(existing.proposal_id), {"student_id": student_id})
        db.session.commit()
        return jsonify(existing.to_dict()), 200
    p = Proposal(student_id=student_id, file_path=file_path)
    db.session.add(p); db.session.flush()
    student = Student.query.get(student_id)
    if student and student.supervisor_id:
        from routes.notifications import send_notification
        send_notification("teacher", student.supervisor_id,
            "开题报告已提交", f"学生 {student.name}（{student_id}）已提交开题报告，请审核",
            "proposal_submitted")
    audit_log("proposal.upload", "proposal", str(p.proposal_id), {"student_id": student_id})
    db.session.commit()
    return jsonify(p.to_dict()), 201

@proposals_bp.get("/proposals/<int:proposal_id>/download")
@jwt_required()
def download_proposal(proposal_id):
    identity = _identity()
    p = Proposal.query.get_or_404(proposal_id)
    if identity.get("role") == "student" and p.student_id != identity["id"]: return jsonify({"msg": "无权限"}), 403
    if not p.file_path: return jsonify({"msg": "该开题报告未上传文件"}), 404
    upload_root = current_app.config["UPLOAD_FOLDER"]
    subdir = os.path.dirname(p.file_path); filename = os.path.basename(p.file_path)
    return send_from_directory(os.path.join(upload_root, subdir), filename, as_attachment=True)

@proposals_bp.put("/proposals/<int:proposal_id>")
@jwt_required()
def review_proposal(proposal_id):
    identity = _identity()
    if identity.get("role") not in ("teacher", "admin"): return jsonify({"msg": "无权限"}), 403
    p = Proposal.query.get_or_404(proposal_id)
    data = request.get_json(force=True)
    if p.teacher_id is None and identity.get("role") == "teacher": p.teacher_id = identity["id"]
    if "status" in data: p.status = data["status"]
    if "comment" in data: p.comment = data["comment"]
    audit_log("proposal.review", "proposal", str(proposal_id), {"status": data.get("status"), "student_id": p.student_id})
    db.session.commit()
    new_status = data.get("status")
    if new_status in ("通过", "退回"):
        from routes.notifications import send_notification
        comment = data.get("comment", "")
        if new_status == "通过": send_notification("student", p.student_id, "开题报告已通过", "您的开题报告已通过审核", "proposal_approved")
        else: send_notification("student", p.student_id, "开题报告需修改", "开题报告被退回" + (f"：{comment}" if comment else ""), "proposal_returned")
        db.session.commit()
    return jsonify(p.to_dict()), 200
