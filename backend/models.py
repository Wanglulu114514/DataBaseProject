# backend/models.py
"""
SQLAlchemy ORM 模型，与 sql/schema.sql 一一对应。
"""
import secrets
import string
from datetime import datetime
from flask_sqlalchemy import SQLAlchemy
from sqlalchemy.orm import foreign

db = SQLAlchemy()


# ── 校验码生成工具 ──────────────────────────────────
def generate_activation_code(student_id: str, created_at: datetime | None = None) -> str:
    """生成激活校验码（明文）：4位随机大写字母 + 4位随机数字"""
    alphabet = string.ascii_uppercase + string.digits
    return "".join(secrets.choice(alphabet) for _ in range(8))


# ── 管理员 ──────────────────────────────────────────
class Admin(db.Model):
    __tablename__ = "admin"
    admin_id      = db.Column(db.Integer, primary_key=True, autoincrement=True)
    name          = db.Column(db.String(50),  nullable=False)
    account       = db.Column(db.String(50),  nullable=False, unique=True)
    password_hash = db.Column(db.String(255), nullable=False)
    role          = db.Column(db.Enum("super_admin", "admin"), nullable=False, default="admin")
    created_at    = db.Column(db.DateTime,    default=datetime.utcnow)

    def to_dict(self):
        return {"admin_id": self.admin_id, "name": self.name, "account": self.account,
                "role": self.role, "is_super": self.role == "super_admin"}


# ── 教师 ────────────────────────────────────────────
class Teacher(db.Model):
    __tablename__ = "teacher"
    teacher_id    = db.Column(db.String(8),   primary_key=True)
    name          = db.Column(db.String(50),  nullable=False)
    title         = db.Column(db.String(50))
    department    = db.Column(db.String(100))
    phone         = db.Column(db.String(20))
    email         = db.Column(db.String(100), unique=True)
    password_hash = db.Column(db.String(255), nullable=False)
    is_active     = db.Column(db.Boolean,     default=True)
    created_at    = db.Column(db.DateTime,    default=datetime.utcnow)

    topics         = db.relationship("Topic",         back_populates="teacher",    lazy="dynamic")
    students       = db.relationship("Student",       back_populates="supervisor", lazy="dynamic",
                                     foreign_keys="Student.supervisor_id")
    midterm_checks = db.relationship("MidtermCheck",  back_populates="teacher",   lazy="dynamic")
    reviewed_proposals = db.relationship("Proposal",  back_populates="teacher",   lazy="dynamic",
                                         foreign_keys="Proposal.teacher_id")
    reviewed_theses = db.relationship("Thesis",       back_populates="reviewer",  lazy="dynamic",
                                      foreign_keys="Thesis.reviewer_id")

    def to_dict(self):
        return {
            "teacher_id": self.teacher_id, "name": self.name,
            "title": self.title, "department": self.department,
            "phone": self.phone, "email": self.email,
            "is_active": self.is_active,
        }


# ── 专业 ────────────────────────────────────────────
class Major(db.Model):
    __tablename__ = "major"
    major_id    = db.Column(db.Integer,   primary_key=True, autoincrement=True)
    major_name  = db.Column(db.String(100), nullable=False)
    department  = db.Column(db.String(100))
    created_at  = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {"major_id": self.major_id, "major_name": self.major_name, "department": self.department}


# ── 班级 ────────────────────────────────────────────
class ClassInfo(db.Model):
    __tablename__ = "class_info"
    class_id    = db.Column(db.Integer,  primary_key=True, autoincrement=True)
    class_name  = db.Column(db.String(50),  nullable=False)
    major_id    = db.Column(db.Integer, db.ForeignKey("major.major_id", ondelete="CASCADE"), nullable=False)
    created_at  = db.Column(db.DateTime, default=datetime.utcnow)
    major       = db.relationship("Major", backref="classes")

    def to_dict(self):
        return {
            "class_id":   self.class_id,
            "class_name": self.class_name,
            "major_id":   self.major_id,
            "major_name": self.major.major_name if self.major else None,
        }


# ── 学生 ────────────────────────────────────────────
class Student(db.Model):
    __tablename__ = "student"
    student_id    = db.Column(db.String(12),  primary_key=True)
    name          = db.Column(db.String(50),  nullable=False)
    gender        = db.Column(db.Enum("男", "女"))
    major_id      = db.Column(db.Integer, db.ForeignKey("major.major_id"), nullable=True)
    class_id      = db.Column(db.Integer, db.ForeignKey("class_info.class_id"), nullable=True)
    phone         = db.Column(db.String(20))
    email         = db.Column(db.String(100), unique=True, nullable=True)
    password_hash = db.Column(db.String(255), nullable=True, default=None)
    activation_code_hash = db.Column(db.String(255), nullable=True, default=None)
    is_active     = db.Column(db.Boolean,     default=True)
    supervisor_id = db.Column(db.String(8),
                              db.ForeignKey("teacher.teacher_id",
                                            onupdate="CASCADE", ondelete="SET NULL"))
    academic_year = db.Column(db.String(9))
    created_at    = db.Column(db.DateTime,    default=datetime.utcnow)

    major         = db.relationship("Major",       backref="students")
    class_info    = db.relationship("ClassInfo",   backref="students")
    supervisor    = db.relationship("Teacher", back_populates="students",
                                    foreign_keys=[supervisor_id])
    applications  = db.relationship("Application",  back_populates="student", lazy="dynamic")
    proposal      = db.relationship("Proposal",     back_populates="student", uselist=False)
    midterm_checks = db.relationship("MidtermCheck", back_populates="student", lazy="dynamic")
    thesis        = db.relationship("Thesis",        back_populates="student", uselist=False)
    score         = db.relationship("Score",         back_populates="student", uselist=False)

    def to_dict(self):
        return {
            "student_id": self.student_id, "name": self.name,
            "gender": self.gender,
            "major_id": self.major_id,
            "major_name": self.major.major_name if self.major else None,
            "class_id": self.class_id,
            "class_name": self.class_info.class_name if self.class_info else None,
            "phone": self.phone, "email": self.email,
            "activated": self.password_hash is not None,
            "has_activation_code": self.activation_code_hash is not None,
            "is_active": self.is_active,
            "supervisor_id": self.supervisor_id,
            "supervisor_name": self.supervisor.name if self.supervisor else None,
            "academic_year": self.academic_year,
        }


# ── 课题 ────────────────────────────────────────────
class Topic(db.Model):
    __tablename__ = "topic"
    topic_id     = db.Column(db.Integer,     primary_key=True, autoincrement=True)
    title        = db.Column(db.String(200), nullable=False)
    description  = db.Column(db.Text)
    type         = db.Column(db.Enum("应用型", "研究型", "设计型", "工程型", "其他"))
    quota        = db.Column(db.SmallInteger, default=1)
    status       = db.Column(db.Enum("待审核", "已发布", "未通过", "已完结"), default="待审核")
    teacher_id   = db.Column(db.String(8),
                             db.ForeignKey("teacher.teacher_id"), nullable=False)
    academic_year = db.Column(db.String(9))
    publish_time = db.Column(db.DateTime)
    created_at   = db.Column(db.DateTime, default=datetime.utcnow)

    teacher      = db.relationship("Teacher",      back_populates="topics")
    applications = db.relationship("Application",  back_populates="topic", lazy="dynamic")
    theses       = db.relationship("Thesis",       back_populates="topic", lazy="dynamic")

    def to_dict(self):
        return {
            "topic_id": self.topic_id, "title": self.title,
            "description": self.description, "type": self.type,
            "quota": self.quota, "status": self.status,
            "teacher_id": self.teacher_id,
            "teacher_name": self.teacher.name if self.teacher else None,
            "teacher_department": self.teacher.department if self.teacher else None,
            "publish_time": self.publish_time.isoformat() if self.publish_time else None,
            "academic_year": self.academic_year,
        }


# ── 选题申请 ────────────────────────────────────────────────
class Application(db.Model):
    __tablename__ = "application"
    app_id      = db.Column(db.Integer,  primary_key=True, autoincrement=True)
    student_id  = db.Column(db.String(12),
                            db.ForeignKey("student.student_id"), nullable=False)
    topic_id    = db.Column(db.Integer,
                            db.ForeignKey("topic.topic_id"),   nullable=False)
    apply_time  = db.Column(db.DateTime, default=datetime.utcnow)
    status      = db.Column(db.Enum("待确认", "已通过", "已拒绝"), default="待确认")
    reason      = db.Column(db.String(255))

    student     = db.relationship("Student", back_populates="applications")
    topic       = db.relationship("Topic",   back_populates="applications")

    def to_dict(self):
        d = {
            "app_id": self.app_id,
            "student_id": self.student_id,
            "student_name": self.student.name if self.student else None,
            "topic_id": self.topic_id,
            "topic_title": self.topic.title if self.topic else None,
            "teacher_name": self.topic.teacher.name if self.topic and self.topic.teacher else None,
            "apply_time": self.apply_time.isoformat(),
            "status": self.status, "reason": self.reason,
        }
        if self.student:
            d["student_gender"]  = self.student.gender
            d["student_major"]   = self.student.major.major_name if self.student.major else self.student.major_id
            d["student_class"]   = self.student.class_info.class_name if self.student.class_info else self.student.class_id
            d["student_phone"]   = self.student.phone
            d["student_email"]   = self.student.email
        return d


# ── 开题报告 ────────────────────────────────────────────────
class Proposal(db.Model):
    __tablename__ = "proposal"
    proposal_id = db.Column(db.Integer,  primary_key=True, autoincrement=True)
    student_id  = db.Column(db.String(12),
                            db.ForeignKey("student.student_id"), nullable=False, unique=True)
    teacher_id  = db.Column(db.String(8),
                            db.ForeignKey("teacher.teacher_id"), nullable=True)
    submit_time = db.Column(db.DateTime, default=datetime.utcnow)
    file_path   = db.Column(db.String(500))
    status      = db.Column(db.Enum("待审核", "通过", "退回"), default="待审核")
    comment     = db.Column(db.Text)

    student     = db.relationship("Student", back_populates="proposal")
    teacher     = db.relationship("Teacher", back_populates="reviewed_proposals",
                                  foreign_keys=[teacher_id])

    def to_dict(self):
        return {
            "proposal_id": self.proposal_id,
            "student_id": self.student_id,
            "student_name": self.student.name if self.student else None,
            "teacher_id": self.teacher_id,
            "teacher_name": self.teacher.name if self.teacher else None,
            "submit_time": self.submit_time.isoformat() if self.submit_time else None,
            "file_path": self.file_path,
            "status": self.status,
            "comment": self.comment,
        }


# ── 中期检查 ────────────────────────────────────────────────
class MidtermCheck(db.Model):
    __tablename__ = "midterm_check"
    check_id      = db.Column(db.Integer,  primary_key=True, autoincrement=True)
    student_id    = db.Column(db.String(12),
                              db.ForeignKey("student.student_id"), nullable=False)
    teacher_id    = db.Column(db.String(8),
                              db.ForeignKey("teacher.teacher_id"), nullable=False)
    check_time    = db.Column(db.DateTime, default=datetime.utcnow)
    progress_desc = db.Column(db.Text)
    problems      = db.Column(db.Text)
    conclusion    = db.Column(db.Enum("通过", "需整改", "不通过"), default="通过")
    file_path     = db.Column(db.String(500))

    student       = db.relationship("Student", back_populates="midterm_checks")
    teacher       = db.relationship("Teacher", back_populates="midterm_checks")

    def to_dict(self):
        return {
            "check_id": self.check_id,
            "student_id": self.student_id,
            "student_name": self.student.name if self.student else None,
            "teacher_id": self.teacher_id,
            "teacher_name": self.teacher.name if self.teacher else None,
            "check_time": self.check_time.isoformat(),
            "progress_desc": self.progress_desc,
            "problems": self.problems, "conclusion": self.conclusion,
            "file_path": self.file_path,
        }


# ── 论文成果 ────────────────────────────────────────────────
class Thesis(db.Model):
    __tablename__ = "thesis"
    thesis_id   = db.Column(db.Integer,  primary_key=True, autoincrement=True)
    student_id  = db.Column(db.String(12),
                            db.ForeignKey("student.student_id"), nullable=False, unique=True)
    topic_id    = db.Column(db.Integer,
                            db.ForeignKey("topic.topic_id"), nullable=True)
    submit_time = db.Column(db.DateTime, default=datetime.utcnow)
    file_path   = db.Column(db.String(500))
    repo_url    = db.Column(db.String(500))
    abstract    = db.Column(db.Text)
    reviewer_id = db.Column(db.String(8),
                            db.ForeignKey("teacher.teacher_id"), nullable=True)

    student     = db.relationship("Student", back_populates="thesis")
    topic       = db.relationship("Topic",   back_populates="theses")
    reviewer    = db.relationship("Teacher", back_populates="reviewed_theses",
                                  foreign_keys=[reviewer_id])

    def to_dict(self):
        return {
            "thesis_id": self.thesis_id,
            "student_id": self.student_id,
            "student_name": self.student.name if self.student else None,
            "topic_id": self.topic_id,
            "topic_title": self.topic.title if self.topic else None,
            "submit_time": self.submit_time.isoformat() if self.submit_time else None,
            "file_path": self.file_path,
            "repo_url": self.repo_url,
            "abstract": self.abstract,
            "reviewer_id": self.reviewer_id,
            "reviewer_name": self.reviewer.name if self.reviewer else None,
        }


# ── 成绩 ────────────────────────────────────────────
class Score(db.Model):
    __tablename__ = "score"
    score_id         = db.Column(db.Integer, primary_key=True, autoincrement=True)
    student_id       = db.Column(db.String(12),
                                 db.ForeignKey("student.student_id"), nullable=False, unique=True)
    supervisor_score  = db.Column(db.Numeric(5, 2))
    reviewer_score    = db.Column(db.Numeric(5, 2))
    supervisor_comment = db.Column(db.Text)
    reviewer_comment   = db.Column(db.Text)
    defense_comment    = db.Column(db.Text)
    updated_at        = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    student           = db.relationship("Student", back_populates="score")
    defense_details   = db.relationship("DefenseScoreDetail", back_populates="score_record",
                                        lazy="subquery",
                                        primaryjoin="foreign(DefenseScoreDetail.student_id) == Score.student_id",
                                        viewonly=True)

    @staticmethod
    def _compute_grade(final_score: float) -> str | None:
        if final_score is None: return None
        if final_score >= 90: return "优秀"
        if final_score >= 80: return "良好"
        if final_score >= 70: return "中等"
        if final_score >= 60: return "及格"
        return "不及格"

    def defense_score(self) -> float | None:
        """答辩成绩 = 所有委员打分的平均值，从 defense_score_detail 实时计算（无冗余）"""
        from sqlalchemy import func
        result = db.session.query(func.avg(DefenseScoreDetail.score))\
            .filter(DefenseScoreDetail.student_id == self.student_id).scalar()
        if result is not None:
            return round(float(result), 2)
        return None

    def get_final_score(self):
        ds = self.defense_score()
        if all(v is not None for v in [self.supervisor_score, self.reviewer_score, ds]):
            return round(
                float(self.supervisor_score) * 0.3 +
                float(self.reviewer_score)   * 0.3 +
                float(ds)                    * 0.4, 2
            )
        return None

    def get_grade(self):
        fs = self.get_final_score()
        return self._compute_grade(fs)

    @property
    def is_complete(self):
        return all(v is not None for v in [
            self.supervisor_score, self.reviewer_score, self.defense_score()
        ])

    def to_dict(self):
        student = self.student
        ds = self.defense_score()
        fs = self.get_final_score()
        return {
            "score_id": self.score_id, "student_id": self.student_id,
            "student_name": student.name if student else None,
            "student_gender": student.gender if student else None,
            "student_major": student.major.major_name if student and student.major else None,
            "student_class": student.class_info.class_name if student and student.class_info else None,
            "student_phone": student.phone if student else None,
            "student_email": student.email if student else None,
            "supervisor_id": student.supervisor_id if student else None,
            "supervisor_name": student.supervisor.name if student and student.supervisor else None,
            "supervisor_score": str(self.supervisor_score) if self.supervisor_score else None,
            "reviewer_score":   str(self.reviewer_score)   if self.reviewer_score   else None,
            "defense_score":    str(ds) if ds else None,
            "final_score":      str(fs) if fs else None,
            "grade": self._compute_grade(fs),
            "supervisor_comment": self.supervisor_comment,
            "reviewer_comment": self.reviewer_comment,
            "defense_comment": self.defense_comment,
            "defense_details": [d.to_dict() for d in (self.defense_details or [])],
        }


# ── 答辩评分明细（每位委员独立打分） ──────────────
class DefenseScoreDetail(db.Model):
    __tablename__ = "defense_score_detail"
    detail_id      = db.Column(db.Integer, primary_key=True, autoincrement=True)
    arrangement_id = db.Column(db.Integer,
                               db.ForeignKey("defense_arrangement.arrangement_id"), nullable=False)
    teacher_id     = db.Column(db.String(8),
                               db.ForeignKey("teacher.teacher_id"), nullable=False)
    student_id     = db.Column(db.String(12),
                               db.ForeignKey("student.student_id"), nullable=False)
    score          = db.Column(db.Numeric(5, 2), nullable=False)
    comment        = db.Column(db.Text)
    created_at     = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at     = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    teacher        = db.relationship("Teacher")
    student        = db.relationship("Student")
    score_record   = db.relationship("Score", back_populates="defense_details",
                                     primaryjoin="foreign(DefenseScoreDetail.student_id) == Score.student_id",
                                     viewonly=True, uselist=False)

    __table_args__ = (
        db.UniqueConstraint("arrangement_id", "teacher_id", "student_id",
                            name="uq_detail"),
    )

    def to_dict(self):
        return {
            "detail_id": self.detail_id,
            "arrangement_id": self.arrangement_id,
            "teacher_id": self.teacher_id,
            "teacher_name": self.teacher.name if self.teacher else None,
            "student_id": self.student_id,
            "score": str(self.score),
            "comment": self.comment,
        }


# ── 成绩视图（BCNF 规范，只读） ──────────────────────
class ScoreView(db.Model):
    __tablename__ = "score_view"
    __table_args__ = {"info": {"is_view": True}}
    score_id         = db.Column(db.Integer, primary_key=True)
    student_id       = db.Column(db.String(12))
    supervisor_score = db.Column(db.Numeric(5, 2))
    reviewer_score   = db.Column(db.Numeric(5, 2))
    defense_score    = db.Column(db.Numeric(5, 2))
    final_score      = db.Column(db.Numeric(5, 2))
    grade            = db.Column(db.String(10))
    updated_at       = db.Column(db.DateTime)


# ── 答辩安排 ────────────────────────────────────────
student_defense = db.Table(
    "student_defense",
    db.Column("student_id",     db.String(12), db.ForeignKey("student.student_id"), primary_key=True),
    db.Column("arrangement_id", db.Integer,    db.ForeignKey("defense_arrangement.arrangement_id"), primary_key=True),
)

teacher_defense = db.Table(
    "teacher_defense",
    db.Column("teacher_id",     db.String(8),  db.ForeignKey("teacher.teacher_id"), primary_key=True),
    db.Column("arrangement_id", db.Integer,    db.ForeignKey("defense_arrangement.arrangement_id"), primary_key=True),
    db.Column("role",           db.String(10), nullable=False, default="委员"),
)


class DefenseArrangement(db.Model):
    __tablename__ = "defense_arrangement"
    arrangement_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    defense_time   = db.Column(db.DateTime, nullable=False)
    location       = db.Column(db.String(200), nullable=False)
    group_no       = db.Column(db.SmallInteger, default=1)
    created_at     = db.Column(db.DateTime, default=datetime.utcnow)

    students       = db.relationship("Student", secondary=student_defense, lazy="subquery",
                                     backref=db.backref("defenses", lazy=True))
    teachers       = db.relationship("Teacher", secondary=teacher_defense, lazy="subquery",
                                     backref=db.backref("defenses", lazy=True))

    def to_dict(self):
        return {
            "arrangement_id": self.arrangement_id,
            "defense_time": self.defense_time.isoformat(),
            "location": self.location, "group_no": self.group_no,
            "students": [{"id": s.student_id, "name": s.name} for s in self.students],
            "teachers": [{"id": t.teacher_id, "name": t.name} for t in self.teachers],
        }


# ── 操作日志 ────────────────────────────────────────
class OperationLog(db.Model):
    __tablename__ = "operation_log"
    log_id      = db.Column(db.BigInteger, primary_key=True, autoincrement=True)
    operator_id = db.Column(db.String(64),  nullable=False)
    action      = db.Column(db.String(128), nullable=False)
    target_type = db.Column(db.String(64))
    target_id   = db.Column(db.String(128))
    detail      = db.Column(db.JSON)
    ip_address  = db.Column(db.String(45))
    created_at  = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            "log_id": self.log_id, "operator_id": self.operator_id,
            "action": self.action, "target_type": self.target_type,
            "target_id": self.target_id, "detail": self.detail,
            "ip_address": self.ip_address,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


# ── 通知 ────────────────────────────────────────────
class Notification(db.Model):
    __tablename__ = "notification"
    notif_id    = db.Column(db.BigInteger, primary_key=True, autoincrement=True)
    recipient   = db.Column(db.String(64),  nullable=False)
    title       = db.Column(db.String(256), nullable=False)
    content     = db.Column(db.Text)
    notif_type  = db.Column(db.String(64),  nullable=False)
    ref_url     = db.Column(db.String(512))
    is_read     = db.Column(db.Boolean, default=False)
    created_at  = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            "notif_id": self.notif_id, "recipient": self.recipient,
            "title": self.title, "content": self.content,
            "notif_type": self.notif_type, "ref_url": self.ref_url,
            "is_read": self.is_read,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


# ── 截止日期 ────────────────────────────────────────
class Deadline(db.Model):
    __tablename__ = "deadline"
    deadline_id   = db.Column(db.Integer, primary_key=True, autoincrement=True)
    phase         = db.Column(db.String(64),  nullable=False)
    start_time    = db.Column(db.DateTime,    nullable=False)
    end_time      = db.Column(db.DateTime,    nullable=False)
    academic_year = db.Column(db.String(9),   nullable=False)
    created_by    = db.Column(db.String(64),  nullable=False)
    created_at    = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at    = db.Column(db.DateTime, onupdate=datetime.utcnow)

    def to_dict(self):
        return {
            "deadline_id": self.deadline_id, "phase": self.phase,
            "start_time": self.start_time.isoformat() if self.start_time else None,
            "end_time": self.end_time.isoformat() if self.end_time else None,
            "academic_year": self.academic_year, "created_by": self.created_by,
        }


# ── 成绩申诉 ────────────────────────────────────────
class GradeAppeal(db.Model):
    __tablename__ = "grade_appeal"
    appeal_id   = db.Column(db.Integer, primary_key=True, autoincrement=True)
    student_id  = db.Column(db.String(12), nullable=False)
    score_id    = db.Column(db.Integer,    nullable=False)
    reason      = db.Column(db.Text,       nullable=False)
    status      = db.Column(db.Enum("待处理", "已受理", "已驳回"), default="待处理")
    response    = db.Column(db.Text)
    handled_by  = db.Column(db.String(64))
    created_at  = db.Column(db.DateTime, default=datetime.utcnow)
    resolved_at = db.Column(db.DateTime)

    student     = db.relationship("Student", backref="grade_appeals",
                                  foreign_keys=[student_id],
                                  primaryjoin="Student.student_id == GradeAppeal.student_id")
    score       = db.relationship("Score", backref="grade_appeals",
                                  foreign_keys=[score_id],
                                  primaryjoin="Score.score_id == GradeAppeal.score_id")

    def to_dict(self):
        return {
            "appeal_id": self.appeal_id, "student_id": self.student_id,
            "student_name": self.student.name if self.student else None,
            "score_id": self.score_id, "reason": self.reason,
            "status": self.status, "response": self.response,
            "handled_by": self.handled_by,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "resolved_at": self.resolved_at.isoformat() if self.resolved_at else None,
        }
