# backend/routes/thesis.py
"""论文成果路由"""
import os
from flask import Blueprint, request, jsonify, current_app, send_from_directory
from flask_jwt_extended import jwt_required
from werkzeug.utils import secure_filename
from models import db, Thesis, Proposal, Teacher, Student, Application
from routes import _identity, audit_log

thesis_bp = Blueprint("thesis", __name__)
ALLOWED_EXT = {"pdf", "doc", "docx", "zip", "rar"}

def _allowed(filename, file_storage=None):
    if not ("." in filename and filename.rsplit(".", 1)[1].lower() in ALLOWED_EXT): return False
    if file_storage:
        try:
            header = file_storage.read(8); file_storage.seek(0)
            if header[:4] == b'%PDF': return True
            if header[:4] == b'PK\x03\x04': return True
            if header[:8] == b'\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1': return True
            if header[:4] == b'Rar!': return True
            return True
        except Exception: return True
    return True

@thesis_bp.get("/thesis")
@jwt_required()
def list_thesis():
    identity = _identity()
    if identity.get("role") == "student":
        t = Thesis.query.filter_by(student_id=identity["id"]).first()
        return jsonify([t.to_dict()] if t else []), 200
    elif identity.get("role") == "teacher":
        supervised = [s.student_id for s in Student.query.filter_by(supervisor_id=identity["id"]).all()]
        theses = Thesis.query.filter((Thesis.reviewer_id == identity["id"]) | (Thesis.student_id.in_(supervised))).all()
        return jsonify([t.to_dict() for t in theses]), 200
    return jsonify([t.to_dict() for t in Thesis.query.all()]), 200

@thesis_bp.post("/thesis")
@jwt_required()
def upload_thesis():
    identity = _identity()
    if identity.get("role") != "student": return jsonify({"msg": "仅学生可上传论文"}), 403
    student_id = identity["id"]
    proposal = Proposal.query.filter_by(student_id=student_id, status="通过").first()
    if not proposal: return jsonify({"msg": "请先完成开题报告审核（通过）后再提交论文"}), 400
    file = request.files.get("file")
    repo_url = request.form.get("repo_url", "")
    abstract = request.form.get("abstract", "")
    file_path = None
    if file and _allowed(file.filename, file):
        filename = secure_filename(f"thesis_{student_id}_{file.filename}")
        save_dir = os.path.join(current_app.config["UPLOAD_FOLDER"], "thesis")
        os.makedirs(save_dir, exist_ok=True)
        file.save(os.path.join(save_dir, filename))
        file_path = f"thesis/{filename}"
    topic_id = None
    approved_app = Application.query.filter_by(student_id=student_id, status="已通过").first()
    if approved_app: topic_id = approved_app.topic_id
    existing = Thesis.query.filter_by(student_id=student_id).first()
    if existing:
        if file_path: existing.file_path = file_path
        existing.repo_url = repo_url or existing.repo_url
        existing.abstract = abstract or existing.abstract
        if topic_id and existing.topic_id is None: existing.topic_id = topic_id
        db.session.flush()
        _notify_thesis_upload(existing)
        audit_log("thesis.upload", "thesis", str(existing.thesis_id), {"student_id": student_id})
        db.session.commit()
        return jsonify(existing.to_dict()), 200
    t = Thesis(student_id=student_id, topic_id=topic_id, file_path=file_path, repo_url=repo_url, abstract=abstract)
    db.session.add(t); db.session.flush()
    _notify_thesis_upload(t)
    audit_log("thesis.upload", "thesis", str(t.thesis_id), {"student_id": student_id})
    db.session.commit()
    return jsonify(t.to_dict()), 201


def _notify_thesis_upload(thesis):
    """通知指导教师和评阅教师：学生已提交论文"""
    from routes.notifications import send_notification
    student = Student.query.get(thesis.student_id)
    if not student: return
    stu_name = student.name
    sid = thesis.student_id
    if student.supervisor_id:
        send_notification("teacher", student.supervisor_id,
            "论文已提交", f"学生 {stu_name}（{sid}）已提交论文，请查看",
            "thesis_submitted")
    if thesis.reviewer_id:
        send_notification("teacher", thesis.reviewer_id,
            "论文已提交", f"学生 {stu_name}（{sid}）已提交论文，请评阅",
            "thesis_submitted")

@thesis_bp.put("/thesis/<int:thesis_id>/assign_reviewer")
@jwt_required()
def assign_reviewer(thesis_id):
    identity = _identity()
    if identity.get("role") != "admin": return jsonify({"msg": "仅管理员可分配评阅教师"}), 403
    t = Thesis.query.get_or_404(thesis_id)
    data = request.get_json(force=True)
    t.reviewer_id = data["reviewer_id"]
    db.session.flush()
    from routes.notifications import send_notification
    reviewer = Teacher.query.get(data["reviewer_id"])
    student = Student.query.get(t.student_id)
    rev_name = reviewer.name if reviewer else data["reviewer_id"]
    stu_name = student.name if student else t.student_id
    send_notification("teacher", data["reviewer_id"],
        "评阅任务分配", f"您已被指定为学生 {stu_name}（{t.student_id}）的论文评阅教师",
        "reviewer_assigned")
    send_notification("student", t.student_id,
        "评阅教师已分配", f"您的论文评阅教师已确定为 {rev_name}",
        "reviewer_assigned")
    audit_log("thesis.assign_reviewer", "thesis", str(thesis_id), {"reviewer_id": data["reviewer_id"]})
    db.session.commit()
    return jsonify(t.to_dict()), 200

@thesis_bp.post("/thesis/auto-assign-reviewers")
@jwt_required()
def auto_assign_reviewers():
    identity = _identity()
    if identity.get("role") != "admin": return jsonify({"msg": "仅管理员可分配评阅教师"}), 403
    unassigned = Thesis.query.filter_by(reviewer_id=None).all()
    if not unassigned: return jsonify({"msg": "所有论文已分配评阅教师", "assigned": [], "errors": []}), 200
    from sqlalchemy import func
    teacher_review_counts = dict(db.session.query(Thesis.reviewer_id, func.count(Thesis.thesis_id)).filter(Thesis.reviewer_id.isnot(None)).group_by(Thesis.reviewer_id).all())
    results, errors = [], []
    for thesis in unassigned:
        student = Student.query.get(thesis.student_id)
        if not student: errors.append(f"论文 {thesis.thesis_id} 的学生 {thesis.student_id} 不存在"); continue
        supervisor_id = student.supervisor_id
        student_department = student.major.department if student.major else None
        selected_teacher = None
        if student_department:
            same_dept = [t for t in Teacher.query.all() if t.department == student_department and t.teacher_id != supervisor_id]
            if same_dept: same_dept.sort(key=lambda t: teacher_review_counts.get(t.teacher_id, 0)); selected_teacher = same_dept[0]
        if not selected_teacher:
            all_other = [t for t in Teacher.query.all() if t.teacher_id != supervisor_id]
            if all_other: all_other.sort(key=lambda t: teacher_review_counts.get(t.teacher_id, 0)); selected_teacher = all_other[0]
        if not selected_teacher and supervisor_id:
            supervisor = Teacher.query.get(supervisor_id)
            if supervisor: selected_teacher = supervisor
        if not selected_teacher: errors.append(f"学生 {student.name}（{student.student_id}）无可用评阅教师"); continue
        thesis.reviewer_id = selected_teacher.teacher_id
        teacher_review_counts[selected_teacher.teacher_id] = teacher_review_counts.get(selected_teacher.teacher_id, 0) + 1
        results.append({"thesis_id": thesis.thesis_id, "student_id": thesis.student_id, "student_name": student.name, "student_department": student_department, "reviewer_id": selected_teacher.teacher_id, "reviewer_name": selected_teacher.name, "reviewer_department": selected_teacher.department, "reviewer_review_count": teacher_review_counts[selected_teacher.teacher_id]})
    db.session.flush()
    from routes.notifications import send_notification
    for r in results:
        send_notification("teacher", r["reviewer_id"],
            "评阅任务分配", f"您已被指定为学生 {r['student_name']}（{r['student_id']}）的论文评阅教师",
            "reviewer_assigned")
        send_notification("student", r["student_id"],
            "评阅教师已分配", f"您的论文评阅教师已确定为 {r['reviewer_name']}",
            "reviewer_assigned")
    audit_log("thesis.auto_assign_reviewers", "thesis", None, {"count": len(results)})
    db.session.commit()
    return jsonify({"msg": f"成功分配 {len(results)} 篇论文的评阅教师", "assigned": results, "errors": errors}), 200

@thesis_bp.put("/thesis/<int:thesis_id>")
@jwt_required()
def update_thesis(thesis_id):
    identity = _identity()
    t = Thesis.query.get_or_404(thesis_id)
    role = identity.get("role")
    if role == "student" and t.student_id != identity["id"]: return jsonify({"msg": "无权限"}), 403
    if role not in ("student", "teacher", "admin"): return jsonify({"msg": "无权限"}), 403
    data = request.get_json(force=True)
    if role == "student":
        if "repo_url" in data: t.repo_url = data["repo_url"]
        if "abstract" in data: t.abstract = data["abstract"]
    elif role in ("teacher", "admin"):
        if "topic_id" in data: t.topic_id = data["topic_id"]
        if "reviewer_id" in data: t.reviewer_id = data["reviewer_id"]
    audit_log("thesis.update", "thesis", str(thesis_id), {"fields": list(data.keys()), "role": role})
    db.session.commit()
    return jsonify(t.to_dict()), 200

@thesis_bp.put("/thesis/<int:thesis_id>/resubmit")
@jwt_required()
def resubmit_thesis(thesis_id):
    identity = _identity()
    t = Thesis.query.get_or_404(thesis_id)
    if identity.get("role") != "student" or t.student_id != identity["id"]: return jsonify({"msg": "无权限"}), 403
    from models import Score
    s = Score.query.filter_by(student_id=t.student_id).first()
    if s and s.reviewer_score is not None: return jsonify({"msg": "论文已被评阅，无法重新提交"}), 409
    file = request.files.get("file")
    if file and _allowed(file.filename, file):
        filename = secure_filename(f"thesis_{t.student_id}_{file.filename}")
        save_dir = os.path.join(current_app.config["UPLOAD_FOLDER"], "thesis")
        os.makedirs(save_dir, exist_ok=True)
        file.save(os.path.join(save_dir, filename))
        t.file_path = f"thesis/{filename}"
    if "repo_url" in request.form: t.repo_url = request.form["repo_url"]
    if "abstract" in request.form: t.abstract = request.form["abstract"]
    audit_log("thesis.resubmit", "thesis", str(thesis_id), {"student_id": t.student_id})
    db.session.commit()
    return jsonify(t.to_dict()), 200

@thesis_bp.get("/thesis/<int:thesis_id>/download")
@jwt_required()
def download_thesis(thesis_id):
    identity = _identity()
    t = Thesis.query.get_or_404(thesis_id)
    uid = identity.get("id")
    if identity.get("role") == "student" and t.student_id != uid: return jsonify({"msg": "无权限"}), 403
    if identity.get("role") == "teacher":
        student = Student.query.get(t.student_id)
        if not (student and student.supervisor_id == uid) and t.reviewer_id != uid: return jsonify({"msg": "无权限"}), 403
    if not t.file_path: return jsonify({"msg": "该学生未上传论文文件"}), 404
    upload_root = current_app.config["UPLOAD_FOLDER"]
    subdir = os.path.dirname(t.file_path); filename = os.path.basename(t.file_path)
    return send_from_directory(os.path.join(upload_root, subdir), filename, as_attachment=True)
