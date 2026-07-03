# backend/routes/admin.py
"""管理员专属路由：用户管理、统计报表、教师工作量、操作日志"""
import json
import logging
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from werkzeug.security import generate_password_hash, check_password_hash
from werkzeug.security import generate_password_hash as _hash

from models import db, Student, Teacher, Admin, Score, DefenseScoreDetail, Application, Topic, Proposal, MidtermCheck, Thesis, DefenseArrangement, student_defense, teacher_defense, Major, ClassInfo, OperationLog, generate_activation_code
from routes import _identity, _require_role, _require_super_admin, audit_log

admin_bp = Blueprint("admin_routes", __name__)
logger = logging.getLogger("app")


def _get_admin_id_from_jwt():
    return int(_identity().get("id", 0))


# ═══════════════════ 学生管理 ═══════════════════

@admin_bp.get("/admin/students")
@jwt_required()
def list_students():
    if not _require_role("admin"): return jsonify({"msg": "无权限"}), 403
    status = request.args.get("status", "all")
    search = request.args.get("q", "").strip()
    major_id = request.args.get("major_id", type=int)
    class_id = request.args.get("class_id", type=int)
    page = request.args.get("page", 1, type=int)
    per_page = request.args.get("per_page", 50, type=int)
    q = Student.query
    if status == "active": q = q.filter(Student.password_hash.isnot(None))
    elif status == "inactive": q = q.filter(Student.password_hash.is_(None))
    if search:
        like = f"%{search}%"
        q = q.filter(Student.student_id.like(like) | Student.name.like(like))
    if major_id: q = q.filter(Student.major_id == major_id)
    if class_id: q = q.filter(Student.class_id == class_id)
    pag = q.order_by(Student.student_id).paginate(page=page, per_page=per_page, error_out=False)
    return jsonify({"data": [s.to_dict() for s in pag.items], "total": pag.total, "page": pag.page, "per_page": per_page}), 200


@admin_bp.post("/admin/students")
@jwt_required()
def create_student():
    if not _require_role("admin"): return jsonify({"msg": "无权限"}), 403
    data = request.get_json(force=True)
    sid  = data.get("student_id", "").strip()
    name = data.get("name", "").strip()
    if not sid: return jsonify({"msg": "学号不能为空"}), 400
    if len(sid) > 12: return jsonify({"msg": "学号最长12位"}), 400
    if not name: return jsonify({"msg": "姓名不能为空"}), 400
    if len(name) > 50: return jsonify({"msg": "姓名最长50字"}), 400
    gender = data.get("gender")
    if gender and gender not in ("男", "女"): return jsonify({"msg": "性别仅限男/女"}), 400
    if Student.query.get(sid): return jsonify({"msg": "学号已存在"}), 409
    email = data.get("email")
    if email:
        dup = Student.query.filter(Student.email == email).first()
        if dup: return jsonify({"msg": "邮箱已被使用"}), 409
    code_plain = generate_activation_code(sid)
    s = Student(
        student_id=sid, name=name, gender=data.get("gender"),
        major_id=data.get("major_id"), class_id=data.get("class_id"),
        phone=data.get("phone"), email=email,
        password_hash=None, activation_code_hash=_hash(code_plain),
        academic_year=data.get("academic_year"),
    )
    db.session.add(s)
    db.session.commit()
    audit_log("admin.create_student", "student", sid)
    return jsonify({"msg": "学生账号已创建，等待学生激活", "student": s.to_dict(), "activation_code": code_plain}), 201


@admin_bp.put("/admin/students/<string:student_id>")
@jwt_required()
def update_student(student_id):
    if not _require_role("admin"): return jsonify({"msg": "无权限"}), 403
    s = Student.query.get_or_404(student_id)
    data = request.get_json(force=True)
    for field in ("name", "gender", "major_id", "class_id", "phone", "email", "supervisor_id", "academic_year"):
        if field in data: setattr(s, field, data[field])
    if "password" in data: s.password_hash = generate_password_hash(data["password"])
    db.session.flush()
    # 指导教师变更通知
    if "supervisor_id" in data:
        new_sup = Teacher.query.get(data["supervisor_id"])
        sup_name = new_sup.name if new_sup else data["supervisor_id"]
        from routes.notifications import send_notification
        send_notification("student", student_id,
            "指导教师已变更", f"您的指导教师已变更为 {sup_name}",
            "supervisor_changed")
        if data["supervisor_id"]:
            send_notification("teacher", data["supervisor_id"],
                "新指导学生", f"学生 {s.name}（{student_id}）已被分配为您指导的学生",
                "supervisor_assigned")
    audit_log("admin.update_student", "student", student_id, {"fields": list(data.keys())})
    db.session.commit()
    return jsonify(s.to_dict()), 200


@admin_bp.post("/admin/students/<string:student_id>/reset-code")
@jwt_required()
def reset_activation_code(student_id):
    if not _require_role("admin"): return jsonify({"msg": "无权限"}), 403
    s = Student.query.get_or_404(student_id)
    if s.password_hash is not None: return jsonify({"msg": "该学生账号已激活，无需重置校验码"}), 409
    code_plain = generate_activation_code(student_id)
    s.activation_code_hash = _hash(code_plain)
    audit_log("admin.reset_activation_code", "student", student_id)
    db.session.commit()
    return jsonify({"msg": "校验码已重置", "student_id": student_id, "activation_code": code_plain}), 200


@admin_bp.delete("/admin/students/<string:student_id>")
@jwt_required()
def delete_student(student_id):
    if not _require_super_admin(): return jsonify({"msg": "仅系统管理员可物理删除学生"}), 403
    s = Student.query.get_or_404(student_id)
    try:
        Application.query.filter_by(student_id=student_id).delete()
        Proposal.query.filter_by(student_id=student_id).delete()
        MidtermCheck.query.filter_by(student_id=student_id).delete()
        Thesis.query.filter_by(student_id=student_id).delete()
        Score.query.filter_by(student_id=student_id).delete()
        db.session.execute(student_defense.delete().where(student_defense.c.student_id == student_id))
        audit_log("admin.delete_student", "student", student_id)
        db.session.delete(s)
        db.session.commit()
        return jsonify({"msg": "已物理删除"}), 200
    except Exception as e:
        db.session.rollback()
        logger.exception("删除学生 %s 失败", student_id)
        return jsonify({"msg": "删除失败，请稍后重试"}), 500


@admin_bp.put("/admin/students/<string:student_id>/toggle")
@jwt_required()
def toggle_student_active(student_id):
    if not _require_role("admin"): return jsonify({"msg": "无权限"}), 403
    s = Student.query.get_or_404(student_id)
    s.is_active = not s.is_active
    db.session.commit()
    audit_log("admin.toggle_student", "student", student_id, {"is_active": s.is_active})
    return jsonify({"msg": f"已{'启用' if s.is_active else '停用'}"}), 200


@admin_bp.put("/admin/students/batch-reassign")
@jwt_required()
def batch_reassign_supervisor():
    if not _require_super_admin(): return jsonify({"msg": "仅超管可操作"}), 403
    data = request.get_json(force=True)
    from_teacher = data.get("from_teacher_id")
    to_teacher = data.get("to_teacher_id")
    if not from_teacher or not to_teacher: return jsonify({"msg": "请提供转出和转入教师编号"}), 400
    if not Teacher.query.get(from_teacher) or not Teacher.query.get(to_teacher): return jsonify({"msg": "教师不存在"}), 404
    count = Student.query.filter_by(supervisor_id=from_teacher).update({Student.supervisor_id: to_teacher}, synchronize_session=False)
    db.session.commit()
    audit_log("admin.batch_reassign_supervisor", "student", None, {"from": from_teacher, "to": to_teacher, "count": count})
    return jsonify({"msg": f"已转移 {count} 名学生", "count": count}), 200


# ═══════════════════ 教师管理 ═══════════════════

@admin_bp.get("/admin/teachers")
@jwt_required()
def list_teachers():
    if not _require_role("admin"): return jsonify({"msg": "无权限"}), 403
    search = request.args.get("q", "").strip()
    page = request.args.get("page", 1, type=int)
    per_page = request.args.get("per_page", 50, type=int)
    q = Teacher.query
    if search:
        like = f"%{search}%"
        q = q.filter(Teacher.teacher_id.like(like) | Teacher.name.like(like))
    pag = q.order_by(Teacher.teacher_id).paginate(page=page, per_page=per_page, error_out=False)
    return jsonify({"data": [t.to_dict() for t in pag.items], "total": pag.total, "page": pag.page, "per_page": per_page}), 200


@admin_bp.post("/admin/teachers")
@jwt_required()
def create_teacher():
    if not _require_role("admin"): return jsonify({"msg": "无权限"}), 403
    data = request.get_json(force=True)
    tid  = data.get("teacher_id", "").strip()
    name = data.get("name", "").strip()
    pwd  = data.get("password", "")
    if not tid: return jsonify({"msg": "教师编号不能为空"}), 400
    if not name: return jsonify({"msg": "姓名不能为空"}), 400
    if not pwd: return jsonify({"msg": "密码不能为空"}), 400
    if len(pwd) < 6: return jsonify({"msg": "密码至少6位"}), 400
    if Teacher.query.get(tid): return jsonify({"msg": "教师编号已存在"}), 409
    email = data.get("email")
    if email:
        dup = Teacher.query.filter(Teacher.email == email).first()
        if dup: return jsonify({"msg": "邮箱已被使用"}), 409
    t = Teacher(teacher_id=tid, name=name, title=data.get("title"),
                department=data.get("department"), phone=data.get("phone"),
                email=email, password_hash=generate_password_hash(pwd))
    db.session.add(t)
    db.session.commit()
    audit_log("admin.create_teacher", "teacher", tid)
    return jsonify({"msg": "教师账号创建成功", "teacher": t.to_dict()}), 201


@admin_bp.put("/admin/teachers/<string:teacher_id>")
@jwt_required()
def update_teacher(teacher_id):
    if not _require_role("admin"): return jsonify({"msg": "无权限"}), 403
    t = Teacher.query.get_or_404(teacher_id)
    data = request.get_json(force=True)
    for field in ("name", "title", "department", "phone", "email"):
        if field in data: setattr(t, field, data[field])
    if "password" in data: t.password_hash = generate_password_hash(data["password"])
    audit_log("admin.update_teacher", "teacher", teacher_id, {"fields": list(data.keys())})
    db.session.commit()
    return jsonify(t.to_dict()), 200


@admin_bp.get("/admin/teachers/<string:teacher_id>/cascade-preview")
@jwt_required()
def preview_teacher_deletion(teacher_id):
    if not _require_super_admin(): return jsonify({"msg": "仅系统管理员可预览删除影响"}), 403
    t = Teacher.query.get_or_404(teacher_id)
    supervised = db.session.query(Student.student_id, Student.name).filter(Student.supervisor_id == teacher_id).all()
    reviewed_thesis_students = db.session.query(Student.student_id, Student.name, Thesis.thesis_id, Thesis.topic_id).join(Thesis, Thesis.student_id == Student.student_id).filter(Thesis.reviewer_id == teacher_id).all()
    topics_q = Topic.query.filter_by(teacher_id=teacher_id).all()
    topics_detail = []
    topic_ids = [tp.topic_id for tp in topics_q]
    if topic_ids:
        app_students_by_topic = {}
        apps = db.session.query(Application.topic_id, Student.student_id, Student.name).join(Student, Student.student_id == Application.student_id).filter(Application.topic_id.in_(topic_ids)).all()
        for topic_id, sid, sname in apps:
            app_students_by_topic.setdefault(topic_id, []).append({"student_id": sid, "name": sname})
        thesis_students_by_topic = {}
        thesis_rows = db.session.query(Thesis.topic_id, Student.student_id, Student.name).join(Student, Student.student_id == Thesis.student_id).filter(Thesis.topic_id.in_(topic_ids)).all()
        for topic_id, sid, sname in thesis_rows:
            thesis_students_by_topic.setdefault(topic_id, []).append({"student_id": sid, "name": sname})
        for tp in topics_q:
            topics_detail.append({"topic_id": tp.topic_id, "title": tp.title, "application_students": app_students_by_topic.get(tp.topic_id, []), "thesis_students": thesis_students_by_topic.get(tp.topic_id, [])})
    proposals_detail = db.session.query(Proposal.proposal_id, Student.student_id, Student.name).join(Student, Student.student_id == Proposal.student_id).filter(Proposal.teacher_id == teacher_id).all()
    midterm_detail = db.session.query(MidtermCheck.check_id, Student.student_id, Student.name).join(Student, Student.student_id == MidtermCheck.student_id).filter(MidtermCheck.teacher_id == teacher_id).all()
    defense_groups = db.session.query(DefenseArrangement.arrangement_id, DefenseArrangement.group_no, DefenseArrangement.defense_time, DefenseArrangement.location).join(teacher_defense, teacher_defense.c.arrangement_id == DefenseArrangement.arrangement_id).filter(teacher_defense.c.teacher_id == teacher_id).all()
    affected_students = {}
    for sid, sname in supervised:
        affected_students.setdefault(sid, {"student_id": sid, "name": sname, "reasons": []})
        affected_students[sid]["reasons"].append("指导教师关系将解除")
    for sid, sname, *_ in reviewed_thesis_students:
        affected_students.setdefault(sid, {"student_id": sid, "name": sname, "reasons": []})
        affected_students[sid]["reasons"].append("论文评阅教师关系将解除")
    for td in topics_detail:
        for app_s in td["application_students"]:
            affected_students.setdefault(app_s["student_id"], {"student_id": app_s["student_id"], "name": app_s["name"], "reasons": []})
            affected_students[app_s["student_id"]]["reasons"].append(f"选题申请将被删除（课题「{td['title']}」将被删除）")
        for th_s in td["thesis_students"]:
            affected_students.setdefault(th_s["student_id"], {"student_id": th_s["student_id"], "name": th_s["name"], "reasons": []})
            affected_students[th_s["student_id"]]["reasons"].append(f"论文课题关联将解除（课题「{td['title']}」将被删除）")
    for _, sid, sname in proposals_detail:
        affected_students.setdefault(sid, {"student_id": sid, "name": sname, "reasons": []})
        affected_students[sid]["reasons"].append("开题报告将被删除")
    for _, sid, sname in midterm_detail:
        affected_students.setdefault(sid, {"student_id": sid, "name": sname, "reasons": []})
        affected_students[sid]["reasons"].append("中期检查记录将被删除")
    return jsonify({"teacher": {"teacher_id": t.teacher_id, "name": t.name, "title": t.title or ""}, "affected_students": sorted(affected_students.values(), key=lambda x: x["student_id"]), "summary": {"supervised_count": len(supervised), "reviewed_thesis_count": len(reviewed_thesis_students), "topics_to_delete": len(topics_q), "proposals_to_delete": len(proposals_detail), "midterm_checks_to_delete": len(midterm_detail), "defense_groups": len(defense_groups), "total_affected_students": len(affected_students)}}), 200


@admin_bp.delete("/admin/teachers/<string:teacher_id>")
@jwt_required()
def delete_teacher(teacher_id):
    if not _require_super_admin(): return jsonify({"msg": "仅系统管理员可物理删除教师"}), 403
    t = Teacher.query.get_or_404(teacher_id)
    try:
        Student.query.filter_by(supervisor_id=teacher_id).update({Student.supervisor_id: None}, synchronize_session=False)
        Thesis.query.filter_by(reviewer_id=teacher_id).update({Thesis.reviewer_id: None}, synchronize_session=False)
        Topic.query.filter_by(teacher_id=teacher_id).delete()
        Proposal.query.filter_by(teacher_id=teacher_id).delete()
        MidtermCheck.query.filter_by(teacher_id=teacher_id).delete()
        db.session.execute(db.text("DELETE FROM teacher_defense WHERE teacher_id = :tid"), {"tid": teacher_id})
        audit_log("admin.delete_teacher", "teacher", teacher_id)
        db.session.delete(t)
        db.session.commit()
        return jsonify({"msg": "已物理删除"}), 200
    except Exception as e:
        db.session.rollback()
        logger.exception("删除教师 %s 失败", teacher_id)
        return jsonify({"msg": "删除失败，请稍后重试"}), 500


@admin_bp.put("/admin/teachers/<string:teacher_id>/toggle")
@jwt_required()
def toggle_teacher_active(teacher_id):
    if not _require_role("admin"): return jsonify({"msg": "无权限"}), 403
    t = Teacher.query.get_or_404(teacher_id)
    t.is_active = not t.is_active
    db.session.commit()
    audit_log("admin.toggle_teacher", "teacher", teacher_id, {"is_active": t.is_active})
    return jsonify({"msg": f"已{'启用' if t.is_active else '停用'}"}), 200


# ═══════════════════ 管理员管理 ═══════════════════

@admin_bp.get("/admin/admins")
@jwt_required()
def list_admins():
    if not _require_role("admin"): return jsonify({"msg": "无权限"}), 403
    return jsonify([a.to_dict() for a in Admin.query.all()]), 200


@admin_bp.post("/admin/admins")
@jwt_required()
def create_admin():
    if not _require_super_admin(): return jsonify({"msg": "仅系统管理员可创建新管理员账号"}), 403
    data = request.get_json(force=True)
    name = data.get("name", "").strip()
    account = data.get("account", "").strip()
    pwd = data.get("password", "")
    if not name: return jsonify({"msg": "姓名不能为空"}), 400
    if not account: return jsonify({"msg": "登录账号不能为空"}), 400
    if not pwd: return jsonify({"msg": "密码不能为空"}), 400
    if len(pwd) < 6: return jsonify({"msg": "密码至少6位"}), 400
    if Admin.query.filter_by(account=account).first(): return jsonify({"msg": "账号已存在"}), 409
    a = Admin(name=name, account=account, password_hash=generate_password_hash(pwd))
    db.session.add(a)
    db.session.commit()
    audit_log("admin.create_admin", "admin", str(a.admin_id))
    return jsonify({"msg": "管理员创建成功", "admin": a.to_dict()}), 201


@admin_bp.delete("/admin/admins/self")
@jwt_required()
def delete_myself():
    if not _require_role("admin"): return jsonify({"msg": "无权限"}), 403
    current_id = _get_admin_id_from_jwt()
    if current_id == 1: return jsonify({"msg": "系统管理员不可注销自己"}), 403
    data = request.get_json(force=True)
    pwd = data.get("password", "")
    if not pwd: return jsonify({"msg": "密码不能为空"}), 400
    myself = Admin.query.get_or_404(current_id)
    if not check_password_hash(myself.password_hash, pwd): return jsonify({"msg": "密码错误"}), 401
    db.session.delete(myself)
    db.session.commit()
    return jsonify({"msg": "账户已注销"}), 200


@admin_bp.delete("/admin/admins/<int:admin_id>")
@jwt_required()
def delete_admin(admin_id):
    if not _require_super_admin(): return jsonify({"msg": "仅系统管理员可删除管理员账号"}), 403
    if admin_id == 1: return jsonify({"msg": "系统管理员不可删除"}), 403
    a = Admin.query.get_or_404(admin_id)
    audit_log("admin.delete_admin", "admin", str(admin_id))
    db.session.delete(a)
    db.session.commit()
    return jsonify({"msg": "已删除"}), 200


# ── 超管权限授予 / 收回（仅 #1 可操作，不允许级联赋予） ──
@admin_bp.patch("/admin/admins/<int:admin_id>/toggle-super")
@jwt_required()
def toggle_admin_super(admin_id):
    """切换管理员的超管权限。仅系统管理员 #1 可操作，不允许级联赋予。"""
    caller_id = _get_admin_id_from_jwt()

    # 严格限制：只有 admin_id=1 可以赋予/收回超管权限，防止级联
    if caller_id != 1:
        return jsonify({"msg": "仅系统管理员 #1 可管理超管权限，不允许级联赋予"}), 403

    if admin_id == 1:
        return jsonify({"msg": "系统管理员 #1 的权限不可修改"}), 403

    admin = Admin.query.get_or_404(admin_id)

    old_role = admin.role
    if old_role == "super_admin":
        admin.role = "admin"
        new_role = "admin"
        action = "revoke_super"
    else:
        admin.role = "super_admin"
        new_role = "super_admin"
        action = "grant_super"

    db.session.commit()
    audit_log(f"admin.{action}", "admin", str(admin_id),
              {"old_role": old_role, "new_role": new_role, "by": f"admin:{caller_id}"})
    return jsonify({
        "msg": f"管理员 #{admin_id}（{admin.name}）已{'升级为超级管理员' if action == 'grant_super' else '降为普通管理员'}",
        "admin": admin.to_dict(),
    }), 200


# ═══════════════════ 统计报表 ═══════════════════

@admin_bp.get("/admin/stats")
@jwt_required()
def stats():
    if not _require_role("admin"): return jsonify({"msg": "无权限"}), 403
    total_students = Student.query.count()
    total_topics = Topic.query.count()
    published = Topic.query.filter_by(status="已发布").count()
    approved_apps = Application.query.filter_by(status="已通过").count()
    no_topic = total_students - approved_apps
    grade_dist = {}
    for s in Score.query.all():
        g = s.get_grade()
        if g: grade_dist[g] = grade_dist.get(g, 0) + 1
    inactive = Student.query.filter(Student.password_hash.is_(None)).count()
    total_teachers = Teacher.query.count()
    total_defense_groups = DefenseArrangement.query.count()
    topic_dist = {}
    for row in db.session.query(Topic.status, db.func.count(Topic.topic_id)).group_by(Topic.status).all():
        topic_dist[row[0]] = row[1]
    stages = {}
    stages["topic"] = Application.query.filter_by(status="已通过").count()
    stages["proposal"] = Proposal.query.filter_by(status="通过").count()
    stages["midterm"] = MidtermCheck.query.count()
    stages["thesis"] = Thesis.query.count()
    stages["defense"] = db.session.query(student_defense.c.student_id).distinct().count()
    stages["scored"] = db.session.query(Score.student_id).filter(
        Score.supervisor_score.isnot(None),
        Score.reviewer_score.isnot(None),
        Score.student_id.in_(
            db.select(DefenseScoreDetail.student_id).distinct()
        )
    ).count()
    return jsonify({"total_students": total_students, "inactive_students": inactive, "total_topics": total_topics, "published_topics": published, "approved_apps": approved_apps, "students_without_topic": no_topic, "grade_distribution": grade_dist, "total_teachers": total_teachers, "total_defense_groups": total_defense_groups, "topic_distribution": topic_dist, "stage_distribution": stages}), 200


@admin_bp.get("/admin/stats/detail")
@jwt_required()
def stats_detail():
    if not _require_role("admin"): return jsonify({"msg": "无权限"}), 403
    inactive_list = [s.to_dict() for s in Student.query.filter(Student.password_hash.is_(None)).order_by(Student.student_id).all()]
    approved_ids = {a.student_id for a in Application.query.filter_by(status="已通过").all()}
    no_topic_list = [s.to_dict() for s in Student.query.filter(Student.password_hash.isnot(None)).order_by(Student.student_id).all() if s.student_id not in approved_ids]
    pending_topics = [t.to_dict() for t in Topic.query.filter_by(status="待审核").order_by(Topic.topic_id).all()]
    pending_apps = [a.to_dict() for a in Application.query.filter_by(status="待确认").order_by(Application.apply_time.desc()).all()]
    pending_proposals = [p.to_dict() for p in Proposal.query.filter_by(status="待审核").order_by(Proposal.submit_time.desc()).all()]
    recent_midterm = [m.to_dict() for m in MidtermCheck.query.order_by(MidtermCheck.check_time.desc()).limit(5).all()]
    scored_ids = {s.student_id for s in Score.query.filter(
        Score.supervisor_score.isnot(None),
        Score.reviewer_score.isnot(None),
        Score.student_id.in_(
            db.select(DefenseScoreDetail.student_id).distinct()
        )
    ).all()}
    unscored_list = [s.to_dict() for s in Student.query.filter(Student.student_id.in_(approved_ids), ~Student.student_id.in_(scored_ids) if scored_ids else True).order_by(Student.student_id).all()]
    return jsonify({"inactive_students": inactive_list, "students_without_topic": no_topic_list, "pending_topics": pending_topics, "pending_applications": pending_apps, "pending_proposals": pending_proposals, "recent_midterm": recent_midterm, "unscored_students": unscored_list}), 200


@admin_bp.get("/admin/progress")
@jwt_required()
def student_progress():
    if not _require_role("admin"): return jsonify({"msg": "无权限"}), 403
    students = Student.query.order_by(Student.student_id).all()
    result = []
    for s in students:
        stages = {}
        active = s.password_hash is not None
        stages["activation"] = {"done": active, "label": "已激活" if active else "未激活"}
        approved_app = Application.query.filter_by(student_id=s.student_id, status="已通过").first()
        if approved_app:
            stages["topic"] = {"done": True, "label": "已选题", "detail": approved_app.topic.title if approved_app.topic else None}
        else:
            pending_app = Application.query.filter(Application.student_id == s.student_id, Application.status != "已拒绝").first()
            stages["topic"] = {"done": False, "label": "待确认" if pending_app else "未选题", "detail": pending_app.topic.title if pending_app and pending_app.topic else None}
        proposal = Proposal.query.filter_by(student_id=s.student_id).first()
        if proposal:
            label_map = {"待审核": "待审核", "通过": "已通过", "退回": "已退回"}
            stages["proposal"] = {"done": proposal.status == "通过", "label": label_map.get(proposal.status, proposal.status), "status": proposal.status}
        else:
            stages["proposal"] = {"done": False, "label": "未提交", "status": None}
        midterm = MidtermCheck.query.filter_by(student_id=s.student_id).order_by(MidtermCheck.check_time.desc()).first()
        if midterm:
            label_map = {"通过": "已通过", "需整改": "需整改", "不通过": "不通过"}
            stages["midterm"] = {"done": midterm.conclusion in ("通过", "需整改"), "label": label_map.get(midterm.conclusion, midterm.conclusion), "conclusion": midterm.conclusion}
        else:
            stages["midterm"] = {"done": False, "label": "未完成", "conclusion": None}
        thesis = Thesis.query.filter_by(student_id=s.student_id).first()
        stages["thesis"] = {"done": thesis is not None, "label": "已提交" if thesis else "未提交"}
        defense_exists = DefenseArrangement.query.join(student_defense, student_defense.c.arrangement_id == DefenseArrangement.arrangement_id).filter(student_defense.c.student_id == s.student_id).first() is not None
        stages["defense"] = {"done": defense_exists, "label": "已安排" if defense_exists else "未安排"}
        score = Score.query.filter_by(student_id=s.student_id).first()
        if score and score.is_complete:
            grade = score.get_grade()
            stages["score"] = {"done": True, "label": grade, "grade": grade, "final_score": str(score.get_final_score())}
        elif score:
            stages["score"] = {"done": False, "label": "评分中", "grade": None, "final_score": None}
        else:
            stages["score"] = {"done": False, "label": "未录入", "grade": None}
        completed = sum(1 for v in stages.values() if v["done"])
        result.append({"student_id": s.student_id, "name": s.name, "major": s.major.major_name if s.major else None, "class_name": s.class_info.class_name if s.class_info else None, "is_active": active, "supervisor_name": s.supervisor.name if s.supervisor else None, "stages": stages, "completed": completed, "total": len(stages)})
    return jsonify(result), 200


# ═══════════════════ 流程记录管理（仅超管）═══════════════════

@admin_bp.delete("/admin/proposals/<int:proposal_id>")
@jwt_required()
def admin_delete_proposal(proposal_id):
    if not _require_super_admin(): return jsonify({"msg": "仅超管可操作"}), 403
    p = Proposal.query.get_or_404(proposal_id)
    sid = p.student_id
    MidtermCheck.query.filter_by(student_id=sid).delete()
    Thesis.query.filter_by(student_id=sid).delete()
    Score.query.filter_by(student_id=sid).delete()
    audit_log("admin.delete_proposal", "proposal", str(proposal_id), {"student_id": sid})
    db.session.delete(p)
    db.session.commit()
    return jsonify({"msg": f"学生 {sid} 的开题报告及后续流程记录已全部删除"}), 200


@admin_bp.delete("/admin/midterm/<int:check_id>")
@jwt_required()
def admin_delete_midterm(check_id):
    if not _require_super_admin(): return jsonify({"msg": "仅超管可操作"}), 403
    m = MidtermCheck.query.get_or_404(check_id)
    sid = m.student_id
    Thesis.query.filter_by(student_id=sid).delete()
    Score.query.filter_by(student_id=sid).delete()
    audit_log("admin.delete_midterm", "midterm_check", str(check_id), {"student_id": sid})
    db.session.delete(m)
    db.session.commit()
    return jsonify({"msg": f"学生 {sid} 的中期检查及后续流程记录已全部删除"}), 200


@admin_bp.delete("/admin/thesis/<int:thesis_id>")
@jwt_required()
def admin_delete_thesis(thesis_id):
    if not _require_super_admin(): return jsonify({"msg": "仅超管可操作"}), 403
    t = Thesis.query.get_or_404(thesis_id)
    sid = t.student_id
    Score.query.filter_by(student_id=sid).delete()
    audit_log("admin.delete_thesis", "thesis", str(thesis_id), {"student_id": sid})
    db.session.delete(t)
    db.session.commit()
    return jsonify({"msg": f"学生 {sid} 的论文及成绩记录已删除"}), 200


@admin_bp.delete("/admin/score/<string:student_id>")
@jwt_required()
def admin_delete_score(student_id):
    if not _require_super_admin(): return jsonify({"msg": "仅超管可操作"}), 403
    s = Score.query.filter_by(student_id=student_id).first()
    if not s: return jsonify({"msg": "该学生无成绩记录"}), 404
    audit_log("admin.delete_score", "score", student_id)
    db.session.delete(s)
    db.session.commit()
    return jsonify({"msg": f"学生 {student_id} 的成绩记录已删除"}), 200


# ═══════════════════ 专业班级管理 ═══════════════════

@admin_bp.post("/admin/majors")
@jwt_required()
def create_major():
    if not _require_role("admin"): return jsonify({"msg": "无权限"}), 403
    data = request.get_json(force=True)
    name = data.get("major_name", "").strip()
    if not name: return jsonify({"msg": "专业名称不能为空"}), 400
    if len(name) > 100: return jsonify({"msg": "专业名称最长100字"}), 400
    if Major.query.filter_by(major_name=name).first(): return jsonify({"msg": "专业名称已存在"}), 409
    m = Major(major_name=name, department=data.get("department", "").strip() or None)
    db.session.add(m)
    db.session.flush()
    audit_log("admin.create_major", "major", str(m.major_id), {"name": name})
    db.session.commit()
    return jsonify({"msg": "专业创建成功", "major": m.to_dict()}), 201


@admin_bp.put("/admin/majors/<int:major_id>")
@jwt_required()
def update_major(major_id):
    if not _require_role("admin"): return jsonify({"msg": "无权限"}), 403
    m = Major.query.get_or_404(major_id)
    data = request.get_json(force=True)
    name = data.get("major_name", "").strip()
    if name:
        if len(name) > 100: return jsonify({"msg": "专业名称最长100字"}), 400
        dup = Major.query.filter(Major.major_name == name, Major.major_id != major_id).first()
        if dup: return jsonify({"msg": "专业名称已存在"}), 409
        m.major_name = name
    if "department" in data: m.department = data["department"].strip() if data["department"] else None
    audit_log("admin.update_major", "major", str(major_id), {"fields": list(data.keys())})
    db.session.commit()
    return jsonify({"msg": "专业信息已更新", "major": m.to_dict()}), 200


@admin_bp.delete("/admin/majors/<int:major_id>")
@jwt_required()
def delete_major(major_id):
    if not _require_role("admin"): return jsonify({"msg": "无权限"}), 403
    m = Major.query.get_or_404(major_id)
    affected_student_count = Student.query.filter_by(major_id=major_id).count()
    affected_class_count = ClassInfo.query.filter_by(major_id=major_id).count()
    audit_log("admin.delete_major", "major", str(major_id), {"name": m.major_name})
    db.session.delete(m)
    db.session.commit()
    return jsonify({"msg": f"专业「{m.major_name}」已删除", "affected_students": affected_student_count, "affected_classes": affected_class_count}), 200


@admin_bp.post("/admin/classes")
@jwt_required()
def create_class():
    if not _require_role("admin"): return jsonify({"msg": "无权限"}), 403
    data = request.get_json(force=True)
    name = data.get("class_name", "").strip()
    mid = data.get("major_id")
    if not name: return jsonify({"msg": "班级名称不能为空"}), 400
    if len(name) > 50: return jsonify({"msg": "班级名称最长50字"}), 400
    if not mid: return jsonify({"msg": "所属专业不能为空"}), 400
    if not Major.query.get(mid): return jsonify({"msg": "指定专业不存在"}), 404
    if ClassInfo.query.filter_by(class_name=name, major_id=mid).first(): return jsonify({"msg": "该专业下已存在同名班级"}), 409
    c = ClassInfo(class_name=name, major_id=mid)
    db.session.add(c)
    db.session.flush()
    audit_log("admin.create_class", "class_info", str(c.class_id), {"name": name, "major_id": mid})
    db.session.commit()
    return jsonify({"msg": "班级创建成功", "class": c.to_dict()}), 201


@admin_bp.put("/admin/classes/<int:class_id>")
@jwt_required()
def update_class(class_id):
    if not _require_role("admin"): return jsonify({"msg": "无权限"}), 403
    c = ClassInfo.query.get_or_404(class_id)
    data = request.get_json(force=True)
    name = data.get("class_name", "").strip()
    if name:
        if len(name) > 50: return jsonify({"msg": "班级名称最长50字"}), 400
        dup = ClassInfo.query.filter(ClassInfo.class_name == name, ClassInfo.major_id == c.major_id, ClassInfo.class_id != class_id).first()
        if dup: return jsonify({"msg": "该专业下已存在同名班级"}), 409
        c.class_name = name
    if "major_id" in data:
        mid = data["major_id"]
        if not Major.query.get(mid): return jsonify({"msg": "指定专业不存在"}), 404
        check_name = name or c.class_name
        dup = ClassInfo.query.filter(ClassInfo.class_name == check_name, ClassInfo.major_id == mid, ClassInfo.class_id != class_id).first()
        if dup: return jsonify({"msg": "目标专业下已存在同名班级"}), 409
        c.major_id = mid
    audit_log("admin.update_class", "class_info", str(class_id), {"fields": list(data.keys())})
    db.session.commit()
    return jsonify({"msg": "班级信息已更新", "class": c.to_dict()}), 200


@admin_bp.delete("/admin/classes/<int:class_id>")
@jwt_required()
def delete_class(class_id):
    if not _require_role("admin"): return jsonify({"msg": "无权限"}), 403
    c = ClassInfo.query.get_or_404(class_id)
    affected = Student.query.filter_by(class_id=class_id).count()
    audit_log("admin.delete_class", "class_info", str(class_id), {"name": c.class_name})
    db.session.delete(c)
    db.session.commit()
    return jsonify({"msg": f"班级「{c.class_name}」已删除", "affected_students": affected}), 200


# ═══════════════════ 教师工作量 ═══════════════════

@admin_bp.get("/admin/teacher-workload")
@jwt_required()
def teacher_workload():
    if not _require_role("admin"): return jsonify({"msg": "无权限"}), 403
    result = []
    for t in Teacher.query.all():
        r = {"teacher_id": t.teacher_id, "name": t.name, "title": t.title or "", "department": t.department or "",
             "supervised_students": Student.query.filter_by(supervisor_id=t.teacher_id).count(),
             "topics": Topic.query.filter_by(teacher_id=t.teacher_id).count(),
             "thesis_to_review": Thesis.query.filter_by(reviewer_id=t.teacher_id).count(),
             "midterm_checks": MidtermCheck.query.filter_by(teacher_id=t.teacher_id).count(),
             "defense_groups": db.session.query(teacher_defense).filter(teacher_defense.c.teacher_id == t.teacher_id).count()}
        r["total_workload"] = r["supervised_students"] + r["thesis_to_review"] + r["midterm_checks"] + r["defense_groups"]
        result.append(r)
    return jsonify(sorted(result, key=lambda x: x["total_workload"], reverse=True)), 200


# ═══════════════════ 操作日志 ═══════════════════

@admin_bp.get("/admin/logs")
@jwt_required()
def view_logs():
    if not _require_role("admin"): return jsonify({"msg": "无权限"}), 403
    page = request.args.get("page", 1, type=int)
    per_page = request.args.get("per_page", 50, type=int)
    action_filter = request.args.get("action", "")
    operator_filter = request.args.get("operator", "")
    target_type_filter = request.args.get("target_type", "")
    q = OperationLog.query
    if action_filter: q = q.filter(OperationLog.action.like(f"%{action_filter}%"))
    if operator_filter: q = q.filter(OperationLog.operator_id.like(f"%{operator_filter}%"))
    if target_type_filter: q = q.filter(OperationLog.target_type == target_type_filter)
    pag = q.order_by(OperationLog.created_at.desc()).paginate(page=page, per_page=per_page, error_out=False)
    return jsonify({
        "data": [log.to_dict() for log in pag.items],
        "total": pag.total, "page": pag.page, "per_page": per_page,
        "pages": pag.pages,
    }), 200


# ═══════════════════ 批量导入 ═══════════════════

import io as _io
import csv as _csv

def _parse_csv_xlsx(file_storage):
    """解析上传的 CSV 或 XLSX 文件，返回 (headers: list[str], rows: list[list[str]])"""
    filename = file_storage.filename or ""
    if filename.lower().endswith(".csv"):
        content = file_storage.read().decode("utf-8-sig")
        reader = _csv.reader(_io.StringIO(content))
        rows = list(reader)
    elif filename.lower().endswith((".xls", ".xlsx")):
        import openpyxl
        wb = openpyxl.load_workbook(_io.BytesIO(file_storage.read()), read_only=True)
        ws = wb.active
        rows = [[str(c.value or "").strip() for c in row] for row in ws.iter_rows()]
    else:
        raise ValueError("仅支持 .csv 或 .xlsx 文件")
    if not rows:
        raise ValueError("文件为空")
    headers = [h.strip() for h in rows[0]]
    data_rows = rows[1:]
    # 移除全空行
    data_rows = [r for r in data_rows if any(cell.strip() for cell in r)]
    return headers, data_rows


@admin_bp.post("/admin/import/students")
@jwt_required()
def import_students():
    """批量导入学生 — 上传 CSV/XLSX 文件"""
    if not _require_role("admin"): return jsonify({"msg": "无权限"}), 403
    if "file" not in request.files:
        return jsonify({"msg": "请上传文件"}), 400
    file = request.files["file"]
    if not file.filename:
        return jsonify({"msg": "请选择文件"}), 400

    try:
        headers, rows = _parse_csv_xlsx(file)
    except ValueError as e:
        return jsonify({"msg": str(e)}), 400

    # 映射列名 → 索引
    col_map = {h: i for i, h in enumerate(headers)}
    required = ["学号", "姓名"]
    for r in required:
        if r not in col_map:
            return jsonify({"msg": f"缺少必填列：{r}"}), 400

    success, skipped, errors = 0, 0, []
    for rn, row in enumerate(rows, start=2):
        sid  = row[col_map["学号"]].strip() if col_map["学号"] < len(row) else ""
        name = row[col_map["姓名"]].strip() if col_map["姓名"] < len(row) else ""
        if not sid or not name:
            errors.append(f"第{rn}行：学号或姓名为空，已跳过")
            skipped += 1
            continue
        if len(sid) > 12:
            errors.append(f"第{rn}行({sid})：学号过长（>12位），已跳过")
            skipped += 1
            continue

        existing = Student.query.get(sid)
        if existing:
            # 更新已有学生信息
            existing.name = name
            if "性别" in col_map and col_map["性别"] < len(row):
                g = row[col_map["性别"]].strip()
                if g in ("男", "女"):
                    existing.gender = g
            if "专业" in col_map and col_map["专业"] < len(row):
                mn = row[col_map["专业"]].strip()
                if mn:
                    m = Major.query.filter_by(major_name=mn).first()
                    if m:
                        existing.major_id = m.major_id
            if "班级" in col_map and col_map["班级"] < len(row):
                cn = row[col_map["班级"]].strip()
                if cn:
                    c = ClassInfo.query.filter_by(class_name=cn).first()
                    if c:
                        existing.class_id = c.class_id
            if "邮箱" in col_map and col_map["邮箱"] < len(row):
                em = row[col_map["邮箱"]].strip()
                if em:
                    dup = Student.query.filter(Student.email == em, Student.student_id != sid).first()
                    if dup:
                        errors.append(f"第{rn}行({sid})：邮箱 {em} 已被 {dup.student_id} 使用，未更新邮箱")
                    else:
                        existing.email = em
            if "电话" in col_map and col_map["电话"] < len(row):
                existing.phone = row[col_map["电话"]].strip() or None
            if "学年" in col_map and col_map["学年"] < len(row):
                existing.academic_year = row[col_map["学年"]].strip() or None
            success += 1
            continue

        # 新学生
        gender = None
        if "性别" in col_map and col_map["性别"] < len(row):
            g = row[col_map["性别"]].strip()
            if g in ("男", "女"):
                gender = g

        major_id = None
        if "专业" in col_map and col_map["专业"] < len(row):
            mn = row[col_map["专业"]].strip()
            if mn:
                m = Major.query.filter_by(major_name=mn).first()
                if m:
                    major_id = m.major_id

        class_id = None
        if "班级" in col_map and col_map["班级"] < len(row):
            cn = row[col_map["班级"]].strip()
            if cn:
                c = ClassInfo.query.filter_by(class_name=cn).first()
                if c:
                    class_id = c.class_id

        email = None
        if "邮箱" in col_map and col_map["邮箱"] < len(row):
            em = row[col_map["邮箱"]].strip()
            if em:
                dup = Student.query.filter_by(email=em).first()
                if dup:
                    errors.append(f"第{rn}行({sid})：邮箱 {em} 已被 {dup.student_id} 使用，未设置邮箱")
                else:
                    email = em

        phone = None
        if "电话" in col_map and col_map["电话"] < len(row):
            phone = row[col_map["电话"]].strip() or None

        academic_year = None
        if "学年" in col_map and col_map["学年"] < len(row):
            academic_year = row[col_map["学年"]].strip() or None

        code_plain = generate_activation_code(sid)
        s = Student(
            student_id=sid, name=name, gender=gender,
            major_id=major_id, class_id=class_id,
            phone=phone, email=email,
            password_hash=None,
            activation_code_hash=_hash(code_plain),
            academic_year=academic_year,
        )
        db.session.add(s)
        success += 1

    try:
        db.session.commit()
    except Exception as e:
        db.session.rollback()
        logger.exception("批量导入学生失败")
        return jsonify({"msg": f"数据库写入失败: {e}", "success": 0, "skipped": skipped, "errors": errors}), 500

    audit_log("admin.import_students", "student", None, {"success": success, "skipped": skipped, "errors_count": len(errors)})
    return jsonify({"msg": f"导入完成：成功 {success} 人，跳过 {skipped} 人", "success": success, "skipped": skipped, "errors": errors}), 200


@admin_bp.post("/admin/import/teachers")
@jwt_required()
def import_teachers():
    """批量导入教师 — 上传 CSV/XLSX 文件"""
    if not _require_role("admin"): return jsonify({"msg": "无权限"}), 403
    if "file" not in request.files:
        return jsonify({"msg": "请上传文件"}), 400
    file = request.files["file"]
    if not file.filename:
        return jsonify({"msg": "请选择文件"}), 400

    try:
        headers, rows = _parse_csv_xlsx(file)
    except ValueError as e:
        return jsonify({"msg": str(e)}), 400

    col_map = {h: i for i, h in enumerate(headers)}
    required = ["工号", "姓名", "密码"]
    for r in required:
        if r not in col_map:
            return jsonify({"msg": f"缺少必填列：{r}"}), 400

    success, skipped, errors = 0, 0, []
    for rn, row in enumerate(rows, start=2):
        tid  = row[col_map["工号"]].strip() if col_map["工号"] < len(row) else ""
        name = row[col_map["姓名"]].strip() if col_map["姓名"] < len(row) else ""
        pwd  = row[col_map["密码"]].strip() if col_map["密码"] < len(row) else ""
        if not tid or not name or not pwd:
            errors.append(f"第{rn}行：工号/姓名/密码为空，已跳过")
            skipped += 1
            continue
        if len(pwd) < 6:
            errors.append(f"第{rn}行({tid})：密码不足6位，已跳过")
            skipped += 1
            continue

        existing = Teacher.query.get(tid)
        if existing:
            existing.name = name
            existing.password_hash = generate_password_hash(pwd)
            if "职称" in col_map and col_map["职称"] < len(row):
                existing.title = row[col_map["职称"]].strip() or None
            if "院系" in col_map and col_map["院系"] < len(row):
                existing.department = row[col_map["院系"]].strip() or None
            if "邮箱" in col_map and col_map["邮箱"] < len(row):
                em = row[col_map["邮箱"]].strip()
                if em:
                    dup = Teacher.query.filter(Teacher.email == em, Teacher.teacher_id != tid).first()
                    if dup:
                        errors.append(f"第{rn}行({tid})：邮箱 {em} 已被 {dup.teacher_id} 使用")
                    else:
                        existing.email = em
            if "电话" in col_map and col_map["电话"] < len(row):
                existing.phone = row[col_map["电话"]].strip() or None
            success += 1
            continue

        title = None
        if "职称" in col_map and col_map["职称"] < len(row):
            title = row[col_map["职称"]].strip() or None
        department = None
        if "院系" in col_map and col_map["院系"] < len(row):
            department = row[col_map["院系"]].strip() or None
        email = None
        if "邮箱" in col_map and col_map["邮箱"] < len(row):
            em = row[col_map["邮箱"]].strip()
            if em and not Teacher.query.filter_by(email=em).first():
                email = em
        phone = None
        if "电话" in col_map and col_map["电话"] < len(row):
            phone = row[col_map["电话"]].strip() or None

        t = Teacher(
            teacher_id=tid, name=name, title=title,
            department=department, phone=phone,
            email=email, password_hash=generate_password_hash(pwd),
        )
        db.session.add(t)
        success += 1

    try:
        db.session.commit()
    except Exception as e:
        db.session.rollback()
        logger.exception("批量导入教师失败")
        return jsonify({"msg": f"数据库写入失败: {e}", "success": 0, "skipped": skipped, "errors": errors}), 500

    audit_log("admin.import_teachers", "teacher", None, {"success": success, "skipped": skipped, "errors_count": len(errors)})
    return jsonify({"msg": f"导入完成：成功 {success} 人，跳过 {skipped} 人", "success": success, "skipped": skipped, "errors": errors}), 200
