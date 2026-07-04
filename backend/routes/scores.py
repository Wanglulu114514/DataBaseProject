# backend/routes/scores.py
"""成绩路由"""
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from models import db, Score, Student, Thesis, Teacher, teacher_defense, student_defense, DefenseArrangement, DefenseScoreDetail
from sqlalchemy import func
from routes import _identity, audit_log

scores_bp = Blueprint("scores", __name__)

def _is_defense_member(teacher_id, student_id):
    return db.session.query(teacher_defense).join(student_defense, teacher_defense.c.arrangement_id == student_defense.c.arrangement_id).filter(teacher_defense.c.teacher_id == teacher_id, student_defense.c.student_id == student_id).first() is not None


def _notify_score_update(student_id, changed_fields):
    """成绩变更时通知学生；全部完成时额外通知"""
    from routes.notifications import send_notification
    student = Student.query.get(student_id)
    if not student: return
    stu_name = student.name
    score = Score.query.filter_by(student_id=student_id).first()
    if not score: return
    field_labels = {
        "supervisor_score": "指导教师评分", "reviewer_score": "评阅教师评分",
        "defense_score": "答辩成绩", "supervisor_comment": "指导教师评语",
        "reviewer_comment": "评阅教师评语", "defense_comment": "答辩评语"
    }
    updated_fields = [field_labels.get(f, f) for f in changed_fields if f in field_labels]
    if updated_fields:
        send_notification("student", student_id,
            "成绩已更新", f"您的{', '.join(updated_fields)}已更新，请查看",
            "score_updated")
    if score.is_complete:
        grade = score.get_grade()
        final = score.get_final_score()
        send_notification("student", student_id,
            "全部成绩已出炉", f"您的毕业设计最终成绩为 {final} 分（{grade}）",
            "score_complete")

@scores_bp.get("/scores")
@jwt_required()
def list_scores():
    identity = _identity()
    role = identity.get("role")
    if role == "student":
        s = Score.query.filter_by(student_id=identity["id"]).first()
        return jsonify([s.to_dict()] if s else []), 200
    elif role == "teacher":
        filter_type = request.args.get("filter", "supervisor")
        tid = identity["id"]
        if filter_type == "supervisor": student_ids = [s.student_id for s in Student.query.filter_by(supervisor_id=tid).all()]
        elif filter_type == "reviewer": student_ids = [t.student_id for t in Thesis.query.filter_by(reviewer_id=tid).all()]
        elif filter_type == "defense":
            rows = db.session.query(student_defense.c.student_id).join(teacher_defense, student_defense.c.arrangement_id == teacher_defense.c.arrangement_id).filter(teacher_defense.c.teacher_id == tid).all()
            student_ids = [r[0] for r in rows]
        else: student_ids = []
        scores = Score.query.filter(Score.student_id.in_(student_ids)).all() if student_ids else []
        return jsonify([s.to_dict() for s in scores]), 200
    return jsonify([s.to_dict() for s in Score.query.all()]), 200

@scores_bp.get("/scores/<string:student_id>")
@jwt_required()
def get_score(student_id):
    return jsonify(Score.query.filter_by(student_id=student_id).first_or_404().to_dict()), 200

@scores_bp.put("/scores/<string:student_id>")
@jwt_required()
def update_score(student_id):
    identity = _identity()
    role = identity.get("role")
    data = request.get_json(force=True)
    score = Score.query.filter_by(student_id=student_id).first()
    if score is None:
        try:
            score = Score(student_id=student_id)
            db.session.add(score); db.session.flush()
        except Exception:
            db.session.rollback()
            score = Score.query.filter_by(student_id=student_id).first()
            if score is None: raise
    # 分数范围校验（应用层兜底，避免 CHECK 约束抛 500）
    for key in ("supervisor_score", "reviewer_score"):
        if key in data and data[key] is not None:
            try:
                v = float(data[key])
            except (TypeError, ValueError):
                return jsonify({"msg": f"{key} 格式无效"}), 400
            if v < 0 or v > 100:
                return jsonify({"msg": f"{key} 应在 0-100 之间"}), 400

    if role == "teacher":
        tid = identity["id"]
        student = Student.query.get(student_id)
        thesis = Thesis.query.filter_by(student_id=student_id).first()
        if student and student.supervisor_id == tid:
            if "supervisor_score" in data: score.supervisor_score = data["supervisor_score"]
            if "supervisor_comment" in data: score.supervisor_comment = data["supervisor_comment"]
        if thesis and thesis.reviewer_id == tid:
            if "reviewer_score" in data: score.reviewer_score = data["reviewer_score"]
            if "reviewer_comment" in data: score.reviewer_comment = data["reviewer_comment"]
    elif role == "admin":
        from routes import _require_super_admin as _rsa
        if not _rsa(): return jsonify({"msg": "仅超级管理员可修改成绩"}), 403
        for field in ("supervisor_score", "reviewer_score",
                      "supervisor_comment", "reviewer_comment", "defense_comment"):
            if field in data: setattr(score, field, data[field])
    else: return jsonify({"msg": "无权限"}), 403
    db.session.flush()
    from routes.notifications import send_notification
    _notify_score_update(student_id, data)
    db.session.commit()
    audit_log("score.update", "score", student_id, {"changed_by": f"{role}:{identity['id']}", "fields": [f for f in data if f in ("supervisor_score", "reviewer_score", "supervisor_comment", "reviewer_comment", "defense_comment")]})
    return jsonify(score.to_dict()), 200


@scores_bp.post("/scores/<string:student_id>/defense/detail")
@jwt_required()
def submit_defense_detail(student_id):
    """POST /scores/:sid/defense/detail — 答辩委员独立打分
    请求体: { "score": 85, "comment": "评语" }
    仅该生所在答辩组的委员可调用；写入 defense_score_detail 并自动重算平均值到 score.defense_score
    """
    identity = _identity()
    role = identity.get("role")
    tid = identity["id"] if role == "teacher" else None

    # 权限：教师必须在答辩委员会中；超管可代替
    if role == "teacher":
        # 教师只能打自己的分，拒绝替其他委员打分
        data = request.get_json(force=True)
        if "teacher_id" in data and data["teacher_id"] != tid:
            return jsonify({"msg": "您只能提交自己的评分，不能替其他委员打分"}), 403
        if not _is_defense_member(tid, student_id):
            return jsonify({"msg": "您不在该学生的答辩委员会中，无法打分"}), 403
    elif role == "admin":
        from routes import _require_super_admin
        if not _require_super_admin():
            return jsonify({"msg": "仅超级管理员可操作"}), 403
        data = request.get_json(force=True)
        tid = data.get("teacher_id")
        if not tid:
            return jsonify({"msg": "缺少 teacher_id"}), 400
    else:
        return jsonify({"msg": "无权限"}), 403

    data = request.get_json(force=True)
    raw_score = data.get("score")
    if raw_score is None:
        return jsonify({"msg": "缺少分数"}), 400
    try:
        raw_score = float(raw_score)
    except (TypeError, ValueError):
        return jsonify({"msg": "分数格式无效"}), 400
    if raw_score < 0 or raw_score > 100:
        return jsonify({"msg": "分数应在 0-100 之间"}), 400

    # 找到该生在哪个答辩组
    sd = db.session.query(student_defense)\
        .filter(student_defense.c.student_id == student_id).first()
    if not sd:
        return jsonify({"msg": "该学生未安排答辩"}), 400
    arrangement_id = sd.arrangement_id

    # 写入/更新明细
    detail = DefenseScoreDetail.query.filter_by(
        arrangement_id=arrangement_id, teacher_id=tid, student_id=student_id
    ).first()
    if detail:
        detail.score = raw_score
        detail.comment = data.get("comment", detail.comment)
    else:
        detail = DefenseScoreDetail(
            arrangement_id=arrangement_id, teacher_id=tid,
            student_id=student_id, score=raw_score,
            comment=data.get("comment", "")
        )
        db.session.add(detail)
    db.session.flush()

    # 实时计算当前答辩均分
    avg = db.session.query(func.avg(DefenseScoreDetail.score))\
        .filter(DefenseScoreDetail.student_id == student_id).scalar()
    defense_avg = round(float(avg), 2) if avg else None
    from routes.notifications import send_notification
    _notify_score_update(student_id, {"defense_score"})
    db.session.commit()

    audit_log("score.defense_detail", "defense_score_detail",
              f"{student_id}:{tid}",
              {"score": raw_score, "arrangement_id": arrangement_id})

    return jsonify({
        "msg": "答辩打分已保存",
        "defense_score": str(defense_avg) if defense_avg else None,
        "detail_count": DefenseScoreDetail.query.filter_by(student_id=student_id).count(),
    }), 200


@scores_bp.get("/scores/<string:student_id>/defense/details")
@jwt_required()
def get_defense_details(student_id):
    """GET /scores/:sid/defense/details — 查看答辩委员明细"""
    details = DefenseScoreDetail.query.filter_by(student_id=student_id).all()
    # 同时查出该组的所有答辩委员
    sd = db.session.query(student_defense)\
        .filter(student_defense.c.student_id == student_id).first()
    committee = []
    if sd:
        rows = db.session.query(teacher_defense).filter(
            teacher_defense.c.arrangement_id == sd.arrangement_id
        ).all()
        from models import Teacher
        for r in rows:
            t = Teacher.query.get(r.teacher_id)
            committee.append({
                "teacher_id": r.teacher_id,
                "name": t.name if t else None,
                "role": r.role,
            })
    return jsonify({
        "details": [d.to_dict() for d in details],
        "committee": committee,
        "average": str(round(float(db.session.query(func.avg(DefenseScoreDetail.score))
            .filter(DefenseScoreDetail.student_id == student_id).scalar()), 2))
            if details else None,
    }), 200


# ── 按答辩安排分组（教师端答辩打分用） ─────────────
@scores_bp.get("/scores/defense/grouped")
@jwt_required()
def get_defense_grouped():
    """GET /scores/defense/grouped — 教师获取所在答辩组的完整数据（按答辩安排分组）"""
    identity = _identity()
    if identity.get("role") != "teacher":
        return jsonify({"msg": "仅教师可访问"}), 403
    tid = identity["id"]

    # 找到该教师参与的所有答辩安排
    td_rows = db.session.query(teacher_defense).filter(
        teacher_defense.c.teacher_id == tid
    ).all()
    arrangement_ids = list({r.arrangement_id for r in td_rows})

    arrangements = []
    for aid in arrangement_ids:
        arr = DefenseArrangement.query.get(aid)
        if not arr:
            continue

        # ── 委员会 ──
        committee = []
        c_rows = db.session.query(teacher_defense).filter(
            teacher_defense.c.arrangement_id == aid
        ).order_by(teacher_defense.c.role.desc()).all()
        for cr in c_rows:
            t = Teacher.query.get(cr.teacher_id)
            committee.append({
                "teacher_id": cr.teacher_id,
                "name": t.name if t else None,
                "role": cr.role,
            })

        # ── 学生 + 评分明细 ──
        students = []
        for s in arr.students:
            sid = s.student_id
            # 评委已打分明细
            detail_rows = DefenseScoreDetail.query.filter_by(
                arrangement_id=aid, student_id=sid
            ).all()
            detail_map = {}
            for d in detail_rows:
                detail_map[d.teacher_id] = {
                    "score": str(d.score),
                    "comment": d.comment,
                }

            # 平均值 — 从 detail_map 实时计算
            scores_list = [float(v["score"]) for v in detail_map.values() if v and v.get("score")]
            defense_avg = round(sum(scores_list) / len(scores_list), 2) if scores_list else None
            students.append({
                "student_id": sid,
                "student_name": s.name,
                "student_major": s.major.major_name if s.major else None,
                "student_class": s.class_info.class_name if s.class_info else None,
                "defense_score": str(defense_avg) if defense_avg is not None else None,
                "detail_map": detail_map,
            })

        arrangements.append({
            "arrangement_id": aid,
            "defense_time": arr.defense_time.isoformat() if arr.defense_time else None,
            "location": arr.location,
            "group_no": arr.group_no,
            "committee": committee,
            "students": students,
        })

    return jsonify(arrangements), 200
