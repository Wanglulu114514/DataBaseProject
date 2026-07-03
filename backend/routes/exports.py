# backend/routes/exports.py
"""数据导出路由 — CSV 和 Excel 格式"""
import csv
import io
from datetime import datetime
from flask import Blueprint, request, jsonify, Response
from flask_jwt_extended import jwt_required
from models import db, Student, Teacher, Topic, Score, Thesis, DefenseArrangement, Application
from routes import _identity

exports_bp = Blueprint("exports", __name__)


def _xlsx_response(wb, filename):
    """返回 Excel 文件响应"""
    output = io.BytesIO()
    wb.save(output)
    output.seek(0)
    return Response(
        output.getvalue(),
        mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )


def _auto_width(ws):
    """自动调整列宽（近似值）"""
    for col in ws.columns:
        max_len = 0
        col_letter = col[0].column_letter
        for cell in col:
            if cell.value:
                # 中文字符按 2 倍宽度估算
                v = str(cell.value)
                length = sum(2 if ord(c) > 127 else 1 for c in v)
                max_len = max(max_len, length)
        ws.column_dimensions[col_letter].width = min(max_len + 4, 60)


def _bold_header(ws, headers, row=1):
    """写粗体表头"""
    from openpyxl.styles import Font, PatternFill, Alignment
    header_font = Font(bold=True, size=11)
    header_fill = PatternFill(start_color="4472C4", end_color="4472C4", fill_type="solid")
    header_font_white = Font(bold=True, size=11, color="FFFFFF")
    for ci, h in enumerate(headers, start=1):
        cell = ws.cell(row=row, column=ci, value=h)
        cell.font = header_font_white
        cell.fill = header_fill
        cell.alignment = Alignment(horizontal="center")


# ═══════════════════ CSV 导出（兼容旧接口） ═══════════════════

@exports_bp.get("/exports/scores/csv")
@jwt_required()
def export_scores_csv():
    identity = _identity()
    if identity.get("role") != "admin":
        return jsonify({"msg": "无权限"}), 403
    major_id = request.args.get("major_id", type=int)
    q = Score.query
    if major_id:
        student_ids = [s.student_id for s in Student.query.filter_by(major_id=major_id).all()]
        q = q.filter(Score.student_id.in_(student_ids))
    scores = q.order_by(Score.student_id).all()
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["学号", "姓名", "专业", "班级", "指导教师评分", "评阅教师评分", "答辩评分", "总评", "等级"])
    for s in scores:
        stu = s.student
        writer.writerow([
            s.student_id,
            stu.name if stu else "",
            stu.major.major_name if stu and stu.major else "",
            stu.class_info.class_name if stu and stu.class_info else "",
            str(s.supervisor_score or ""),
            str(s.reviewer_score or ""),
            str(s.defense_score() or ""),
            str(s.get_final_score() or ""),
            s.get_grade() or "",
        ])
    return Response(
        output.getvalue(),
        mimetype="text/csv; charset=utf-8-sig",
        headers={"Content-Disposition": "attachment; filename=scores.csv"}
    )


# ═══════════════════ Excel 导出 ═══════════════════

@exports_bp.get("/exports/scores/xlsx")
@jwt_required()
def export_scores_xlsx():
    """导出成绩 Excel"""
    identity = _identity()
    if identity.get("role") not in ("admin", "teacher"):
        return jsonify({"msg": "无权限"}), 403
    import openpyxl
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "成绩汇总"
    headers = ["学号", "姓名", "性别", "专业", "班级", "指导教师", "指导评分", "评阅评分", "答辩评分", "总评成绩", "等级", "指导评语", "评阅评语", "答辩评语"]
    _bold_header(ws, headers)
    scores = Score.query.order_by(Score.student_id).all()
    for ri, s in enumerate(scores, start=2):
        stu = s.student
        ws.cell(row=ri, column=1, value=s.student_id)
        ws.cell(row=ri, column=2, value=stu.name if stu else "")
        ws.cell(row=ri, column=3, value=stu.gender if stu else "")
        ws.cell(row=ri, column=4, value=stu.major.major_name if stu and stu.major else "")
        ws.cell(row=ri, column=5, value=stu.class_info.class_name if stu and stu.class_info else "")
        ws.cell(row=ri, column=6, value=stu.supervisor.name if stu and stu.supervisor else "")
        ws.cell(row=ri, column=7, value=float(s.supervisor_score) if s.supervisor_score else None)
        ws.cell(row=ri, column=8, value=float(s.reviewer_score) if s.reviewer_score else None)
        ws.cell(row=ri, column=9, value=s.defense_score())
        ws.cell(row=ri, column=10, value=s.get_final_score())
        ws.cell(row=ri, column=11, value=s.get_grade())
        ws.cell(row=ri, column=12, value=s.supervisor_comment)
        ws.cell(row=ri, column=13, value=s.reviewer_comment)
        ws.cell(row=ri, column=14, value=s.defense_comment)
    _auto_width(ws)
    return _xlsx_response(wb, f"成绩汇总_{datetime.now().strftime('%Y%m%d')}.xlsx")


@exports_bp.get("/exports/students/xlsx")
@jwt_required()
def export_students_xlsx():
    """导出学生信息 Excel"""
    identity = _identity()
    if identity.get("role") != "admin":
        return jsonify({"msg": "无权限"}), 403
    import openpyxl
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "学生信息"
    headers = ["学号", "姓名", "性别", "专业", "班级", "指导教师", "电话", "邮箱", "学年", "激活状态", "账号状态"]
    _bold_header(ws, headers)
    students = Student.query.order_by(Student.student_id).all()
    for ri, s in enumerate(students, start=2):
        ws.cell(row=ri, column=1, value=s.student_id)
        ws.cell(row=ri, column=2, value=s.name)
        ws.cell(row=ri, column=3, value=s.gender)
        ws.cell(row=ri, column=4, value=s.major.major_name if s.major else "")
        ws.cell(row=ri, column=5, value=s.class_info.class_name if s.class_info else "")
        ws.cell(row=ri, column=6, value=s.supervisor.name if s.supervisor else "")
        ws.cell(row=ri, column=7, value=s.phone)
        ws.cell(row=ri, column=8, value=s.email)
        ws.cell(row=ri, column=9, value=s.academic_year)
        ws.cell(row=ri, column=10, value="已激活" if s.password_hash else "未激活")
        ws.cell(row=ri, column=11, value="正常" if s.is_active else "已停用")
    _auto_width(ws)
    return _xlsx_response(wb, f"学生信息_{datetime.now().strftime('%Y%m%d')}.xlsx")


@exports_bp.get("/exports/teachers/xlsx")
@jwt_required()
def export_teachers_xlsx():
    """导出教师信息 Excel"""
    identity = _identity()
    if identity.get("role") != "admin":
        return jsonify({"msg": "无权限"}), 403
    import openpyxl
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "教师信息"
    headers = ["工号", "姓名", "职称", "院系", "电话", "邮箱", "指导学生数", "课题数", "评阅论文数", "账号状态"]
    _bold_header(ws, headers)
    teachers = Teacher.query.order_by(Teacher.teacher_id).all()
    for ri, t in enumerate(teachers, start=2):
        ws.cell(row=ri, column=1, value=t.teacher_id)
        ws.cell(row=ri, column=2, value=t.name)
        ws.cell(row=ri, column=3, value=t.title)
        ws.cell(row=ri, column=4, value=t.department)
        ws.cell(row=ri, column=5, value=t.phone)
        ws.cell(row=ri, column=6, value=t.email)
        ws.cell(row=ri, column=7, value=Student.query.filter_by(supervisor_id=t.teacher_id).count())
        ws.cell(row=ri, column=8, value=Topic.query.filter_by(teacher_id=t.teacher_id).count())
        ws.cell(row=ri, column=9, value=Thesis.query.filter_by(reviewer_id=t.teacher_id).count())
        ws.cell(row=ri, column=10, value="正常" if t.is_active else "已停用")
    _auto_width(ws)
    return _xlsx_response(wb, f"教师信息_{datetime.now().strftime('%Y%m%d')}.xlsx")


@exports_bp.get("/exports/topics/xlsx")
@jwt_required()
def export_topics_xlsx():
    """导出课题列表 Excel"""
    identity = _identity()
    if identity.get("role") != "admin":
        return jsonify({"msg": "无权限"}), 403
    import openpyxl
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "课题列表"
    headers = ["课题ID", "课题名称", "类型", "名额", "状态", "教师", "院系", "学年", "选题人数"]
    _bold_header(ws, headers)
    topics = Topic.query.order_by(Topic.topic_id).all()
    for ri, tp in enumerate(topics, start=2):
        ws.cell(row=ri, column=1, value=tp.topic_id)
        ws.cell(row=ri, column=2, value=tp.title)
        ws.cell(row=ri, column=3, value=tp.type)
        ws.cell(row=ri, column=4, value=tp.quota)
        ws.cell(row=ri, column=5, value=tp.status)
        ws.cell(row=ri, column=6, value=tp.teacher.name if tp.teacher else "")
        ws.cell(row=ri, column=7, value=tp.teacher.department if tp.teacher else "")
        ws.cell(row=ri, column=8, value=tp.academic_year)
        ws.cell(row=ri, column=9, value=Application.query.filter_by(topic_id=tp.topic_id, status="已通过").count())
    _auto_width(ws)
    return _xlsx_response(wb, f"课题列表_{datetime.now().strftime('%Y%m%d')}.xlsx")


@exports_bp.get("/exports/defense/xlsx")
@jwt_required()
def export_defense_xlsx():
    """导出答辩安排 Excel"""
    identity = _identity()
    if identity.get("role") != "admin":
        return jsonify({"msg": "无权限"}), 403
    import openpyxl
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "答辩安排"
    headers = ["小组编号", "答辩时间", "地点", "参与学生", "答辩教师"]
    _bold_header(ws, headers)
    arrangements = DefenseArrangement.query.order_by(DefenseArrangement.group_no, DefenseArrangement.defense_time).all()
    for ri, da in enumerate(arrangements, start=2):
        ws.cell(row=ri, column=1, value=da.group_no)
        ws.cell(row=ri, column=2, value=da.defense_time.strftime("%Y-%m-%d %H:%M") if da.defense_time else "")
        ws.cell(row=ri, column=3, value=da.location)
        ws.cell(row=ri, column=4, value="、".join(f"{s.name}({s.student_id})" for s in da.students))
        ws.cell(row=ri, column=5, value="、".join(t.name for t in da.teachers))
    _auto_width(ws)
    return _xlsx_response(wb, f"答辩安排_{datetime.now().strftime('%Y%m%d')}.xlsx")
