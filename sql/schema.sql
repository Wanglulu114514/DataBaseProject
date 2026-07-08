-- ============================================================
--  毕业设计管理系统  建表脚本
--  数据库: MySQL 8.x  /  字符集: utf8mb4
--  使用方法: source schema.sql
--
--  v2 (Phase 1):
--    - Added UNIQUE constraint on application(student_id, topic_id)
--    - Made teacher.password_hash NOT NULL
--    - Added foreign key indexes
--    - Added academic_year to student & topic
--    - Added "未通过" to topic.status
--    - Widened phone to VARCHAR(20)
--    - Changed topic.type to ENUM
--    - Added role to teacher_defense and admin
--    - Added comment fields to score & file_path to midterm_check
--    - Added tables: operation_log, notification, deadline, grade_appeal, defense_score_detail
-- ============================================================

CREATE DATABASE IF NOT EXISTS graduation_mgmt
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE graduation_mgmt;

-- ============================================================
-- 1. 管理员表
-- ============================================================
CREATE TABLE admin (
    admin_id      INT          NOT NULL AUTO_INCREMENT COMMENT '管理员编号',
    name          VARCHAR(50)  NOT NULL                COMMENT '姓名',
    account       VARCHAR(50)  NOT NULL                COMMENT '登录账号',
    password_hash VARCHAR(255) NOT NULL                COMMENT '密码哈希',
    role          ENUM('super_admin','admin') NOT NULL DEFAULT 'admin' COMMENT '管理员角色',
    created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (admin_id),
    UNIQUE KEY uq_admin_account (account)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='管理员';

-- ============================================================
-- 2. 教师表
-- ============================================================
CREATE TABLE teacher (
    teacher_id    CHAR(8)      NOT NULL               COMMENT '教师编号',
    name          VARCHAR(50)  NOT NULL               COMMENT '姓名',
    title         VARCHAR(50)                         COMMENT '职称',
    department    VARCHAR(100)                        COMMENT '院系',
    phone         VARCHAR(20)                         COMMENT '联系电话',
    email         VARCHAR(100)                        COMMENT '邮箱',
    password_hash VARCHAR(255) NOT NULL               COMMENT '密码哈希',
    is_active     TINYINT(1)   NOT NULL DEFAULT 1     COMMENT '账号是否启用（1=正常，0=停用）',
    created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (teacher_id),
    UNIQUE KEY uq_teacher_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='教师';

-- ============================================================
-- 3. 专业表
-- ============================================================
CREATE TABLE major (
    major_id   INT          NOT NULL AUTO_INCREMENT COMMENT '专业编号',
    major_name VARCHAR(100) NOT NULL               COMMENT '专业名称',
    department VARCHAR(100)                        COMMENT '所属院系',
    created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (major_id),
    UNIQUE KEY uq_major_name (major_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='专业';

-- ============================================================
-- 4. 班级表
-- ============================================================
CREATE TABLE class_info (
    class_id   INT         NOT NULL AUTO_INCREMENT COMMENT '班级编号',
    class_name VARCHAR(50) NOT NULL               COMMENT '班级名称',
    major_id   INT         NOT NULL               COMMENT '所属专业编号',
    created_at DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (class_id),
    UNIQUE KEY uq_class_major (class_name, major_id),
    CONSTRAINT fk_class_major
        FOREIGN KEY (major_id) REFERENCES major (major_id)
        ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='班级';

-- ============================================================
-- 5. 学生表
-- ============================================================
CREATE TABLE student (
    student_id           CHAR(12)       NOT NULL               COMMENT '学号',
    name                 VARCHAR(50)    NOT NULL               COMMENT '姓名',
    gender               ENUM('男','女')                        COMMENT '性别',
    major_id             INT            DEFAULT NULL           COMMENT '专业编号（外键）',
    class_id             INT            DEFAULT NULL           COMMENT '班级编号（外键）',
    phone                VARCHAR(20)                           COMMENT '联系电话',
    email                VARCHAR(100)   DEFAULT NULL           COMMENT '邮箱',
    academic_year        CHAR(9)        DEFAULT NULL           COMMENT '学年（如 2025-2026）',
    password_hash        VARCHAR(255)   DEFAULT NULL           COMMENT '密码哈希（NULL=未激活）',
    activation_code_hash VARCHAR(255)   DEFAULT NULL           COMMENT '激活校验码哈希（激活后清除）',
    is_active            TINYINT(1)     NOT NULL DEFAULT 1     COMMENT '账号是否启用（1=正常，0=停用）',
    supervisor_id        CHAR(8)        DEFAULT NULL           COMMENT '指导教师编号',
    created_at           DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (student_id),
    UNIQUE KEY uq_student_email (email),
    CONSTRAINT fk_student_major
        FOREIGN KEY (major_id) REFERENCES major (major_id)
        ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT fk_student_class
        FOREIGN KEY (class_id) REFERENCES class_info (class_id)
        ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT fk_student_supervisor
        FOREIGN KEY (supervisor_id) REFERENCES teacher (teacher_id)
        ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='学生';

-- ============================================================
-- 6. 课题表
-- ============================================================
CREATE TABLE topic (
    topic_id     INT          NOT NULL AUTO_INCREMENT COMMENT '课题编号',
    title        VARCHAR(200) NOT NULL               COMMENT '课题名称',
    description  TEXT                                COMMENT '课题描述',
    type         ENUM('应用型','研究型','设计型','工程型','其他') DEFAULT NULL COMMENT '课题类型',
    quota        TINYINT      NOT NULL DEFAULT 1     COMMENT '可接受学生数',
    status       ENUM('待审核','已发布','未通过','已完结') NOT NULL DEFAULT '待审核' COMMENT '状态',
    academic_year CHAR(9)     DEFAULT NULL           COMMENT '学年（如 2025-2026）',
    teacher_id   CHAR(8)      NOT NULL               COMMENT '发布教师编号',
    publish_time DATETIME     DEFAULT NULL           COMMENT '发布时间',
    created_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (topic_id),
    CONSTRAINT fk_topic_teacher
        FOREIGN KEY (teacher_id) REFERENCES teacher (teacher_id)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    INDEX idx_topic_status  (status),
    INDEX idx_topic_teacher (teacher_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='课题';

-- ============================================================
-- 7. 选题申请表（学生 M:N 课题）
-- ============================================================
CREATE TABLE application (
    app_id     INT      NOT NULL AUTO_INCREMENT COMMENT '申请编号',
    student_id CHAR(12) NOT NULL               COMMENT '学号',
    topic_id   INT      NOT NULL               COMMENT '课题编号',
    apply_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '申请时间',
    status     ENUM('待确认','已通过','已拒绝') NOT NULL DEFAULT '待确认' COMMENT '状态',
    reason     VARCHAR(255)                    COMMENT '拒绝原因',
    PRIMARY KEY (app_id),
    CONSTRAINT fk_app_student
        FOREIGN KEY (student_id) REFERENCES student (student_id)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_app_topic
        FOREIGN KEY (topic_id) REFERENCES topic (topic_id)
        ON UPDATE CASCADE ON DELETE CASCADE,
    UNIQUE KEY uq_app_student_topic (student_id, topic_id),
    INDEX idx_app_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='选题申请';

-- ============================================================
-- 8. 开题报告表
-- ============================================================
CREATE TABLE proposal (
    proposal_id INT          NOT NULL AUTO_INCREMENT COMMENT '报告编号',
    student_id  CHAR(12)     NOT NULL               COMMENT '学号',
    teacher_id  CHAR(8)      DEFAULT NULL           COMMENT '审阅教师编号',
    submit_time DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '提交时间',
    file_path   VARCHAR(500)                        COMMENT '文件路径',
    status      ENUM('待审核','通过','退回') NOT NULL DEFAULT '待审核' COMMENT '审核状态',
    comment     TEXT                                COMMENT '教师批注',
    PRIMARY KEY (proposal_id),
    UNIQUE KEY uq_proposal_student (student_id),
    CONSTRAINT fk_proposal_student
        FOREIGN KEY (student_id) REFERENCES student (student_id)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_proposal_teacher
        FOREIGN KEY (teacher_id) REFERENCES teacher (teacher_id)
        ON UPDATE CASCADE ON DELETE SET NULL,
    INDEX idx_proposal_teacher (teacher_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='开题报告';

-- ============================================================
-- 9. 中期检查表
-- ============================================================
CREATE TABLE midterm_check (
    check_id      INT      NOT NULL AUTO_INCREMENT COMMENT '检查编号',
    student_id    CHAR(12) NOT NULL               COMMENT '学号',
    teacher_id    CHAR(8)  NOT NULL               COMMENT '检查教师编号',
    check_time    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '检查时间',
    progress_desc TEXT                            COMMENT '完成情况',
    problems      TEXT                            COMMENT '存在问题',
    conclusion    ENUM('通过','需整改','不通过') NOT NULL DEFAULT '通过' COMMENT '检查结论',
    file_path     VARCHAR(500) DEFAULT NULL       COMMENT '附件路径',
    PRIMARY KEY (check_id),
    CONSTRAINT fk_midterm_student
        FOREIGN KEY (student_id) REFERENCES student (student_id)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_midterm_teacher
        FOREIGN KEY (teacher_id) REFERENCES teacher (teacher_id)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    INDEX idx_midterm_student (student_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='中期检查';

-- ============================================================
-- 10. 论文成果表
-- ============================================================
CREATE TABLE thesis (
    thesis_id   INT          NOT NULL AUTO_INCREMENT COMMENT '论文编号',
    student_id  CHAR(12)     NOT NULL               COMMENT '学号',
    topic_id    INT          DEFAULT NULL           COMMENT '课题编号',
    submit_time DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '提交时间',
    file_path   VARCHAR(500)                        COMMENT '论文文件路径',
    repo_url    VARCHAR(500)                        COMMENT '代码仓库地址',
    abstract    TEXT                                COMMENT '摘要',
    reviewer_id CHAR(8)      DEFAULT NULL           COMMENT '评阅教师编号',
    PRIMARY KEY (thesis_id),
    UNIQUE KEY uq_thesis_student (student_id),
    CONSTRAINT fk_thesis_student
        FOREIGN KEY (student_id) REFERENCES student (student_id)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_thesis_topic
        FOREIGN KEY (topic_id) REFERENCES topic (topic_id)
        ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT fk_thesis_reviewer
        FOREIGN KEY (reviewer_id) REFERENCES teacher (teacher_id)
        ON UPDATE CASCADE ON DELETE SET NULL,
    INDEX idx_thesis_topic (topic_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='论文成果';

-- ============================================================
-- 11. 成绩表
-- ============================================================
CREATE TABLE score (
    score_id         INT           NOT NULL AUTO_INCREMENT COMMENT '成绩编号',
    student_id       CHAR(12)      NOT NULL               COMMENT '学号',
    supervisor_score DECIMAL(5,2)  DEFAULT NULL           COMMENT '指导教师成绩（满分100）',
    reviewer_score   DECIMAL(5,2)  DEFAULT NULL           COMMENT '评阅教师成绩（满分100）',
    supervisor_comment TEXT                               COMMENT '指导教师评语',
    reviewer_comment   TEXT                               COMMENT '评阅教师评语',
    defense_comment    TEXT                               COMMENT '答辩评语',
    updated_at       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (score_id),
    UNIQUE KEY uq_score_student (student_id),
    CONSTRAINT fk_score_student
        FOREIGN KEY (student_id) REFERENCES student (student_id)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT chk_supervisor CHECK (supervisor_score BETWEEN 0 AND 100),
    CONSTRAINT chk_reviewer   CHECK (reviewer_score   BETWEEN 0 AND 100)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='成绩';

-- ============================================================
-- 12. 答辩安排表
-- ============================================================
CREATE TABLE defense_arrangement (
    arrangement_id INT          NOT NULL AUTO_INCREMENT COMMENT '安排编号',
    defense_time   DATETIME     NOT NULL               COMMENT '答辩时间',
    location       VARCHAR(200) NOT NULL               COMMENT '答辩地点',
    group_no       TINYINT      NOT NULL DEFAULT 1     COMMENT '答辩小组编号',
    created_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (arrangement_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='答辩安排';

-- ============================================================
-- 13. 学生-答辩关联表（M:N）
-- ============================================================
CREATE TABLE student_defense (
    student_id     CHAR(12) NOT NULL COMMENT '学号',
    arrangement_id INT      NOT NULL COMMENT '安排编号',
    PRIMARY KEY (student_id, arrangement_id),
    CONSTRAINT fk_sd_student
        FOREIGN KEY (student_id) REFERENCES student (student_id)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_sd_arrangement
        FOREIGN KEY (arrangement_id) REFERENCES defense_arrangement (arrangement_id)
        ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='学生答辩关联';

-- ============================================================
-- 14. 教师-答辩委员关联表（M:N）
-- ============================================================
CREATE TABLE teacher_defense (
    teacher_id     CHAR(8) NOT NULL COMMENT '教师编号',
    arrangement_id INT     NOT NULL COMMENT '安排编号',
    role           ENUM('主席','委员','秘书') NOT NULL DEFAULT '委员' COMMENT '答辩委员会角色',
    PRIMARY KEY (teacher_id, arrangement_id),
    CONSTRAINT fk_td_teacher
        FOREIGN KEY (teacher_id) REFERENCES teacher (teacher_id)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_td_arrangement
        FOREIGN KEY (arrangement_id) REFERENCES defense_arrangement (arrangement_id)
        ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='教师答辩委员关联';

-- ============================================================
-- 15. 答辩评分明细表（每位委员独立打分，平均后写入 score.defense_score）
-- ============================================================
CREATE TABLE defense_score_detail (
    detail_id      INT           NOT NULL AUTO_INCREMENT COMMENT '明细编号',
    arrangement_id INT           NOT NULL               COMMENT '答辩安排编号',
    teacher_id     CHAR(8)       NOT NULL               COMMENT '答辩委员编号',
    student_id     CHAR(12)      NOT NULL               COMMENT '学号',
    score          DECIMAL(5,2)  NOT NULL               COMMENT '委员打分（0-100）',
    comment        TEXT                                 COMMENT '委员评语',
    created_at     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at     DATETIME      ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (detail_id),
    UNIQUE KEY uq_detail (arrangement_id, teacher_id, student_id),
    CONSTRAINT fk_dsd_arrangement
        FOREIGN KEY (arrangement_id) REFERENCES defense_arrangement (arrangement_id)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_dsd_teacher
        FOREIGN KEY (teacher_id) REFERENCES teacher (teacher_id)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_dsd_student
        FOREIGN KEY (student_id) REFERENCES student (student_id)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT chk_detail_score CHECK (score BETWEEN 0 AND 100),
    INDEX idx_dsd_student (student_id),
    INDEX idx_dsd_arrangement (arrangement_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='答辩评分明细';

-- ============================================================
-- 16. 操作日志表
-- ============================================================
CREATE TABLE operation_log (
    log_id      BIGINT AUTO_INCREMENT PRIMARY KEY,
    operator_id VARCHAR(64)   NOT NULL COMMENT '操作者标识（admin:1 / teacher:T0001 / student:2021001）',
    action      VARCHAR(128)  NOT NULL COMMENT '操作动作',
    target_type VARCHAR(64)   COMMENT '目标实体类型',
    target_id   VARCHAR(128)  COMMENT '目标实体标识',
    detail      JSON          COMMENT '操作详情',
    ip_address  VARCHAR(45)   COMMENT '操作者IP',
    created_at  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_log_operator (operator_id),
    INDEX idx_log_action (action),
    INDEX idx_log_time (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='操作日志';

-- ============================================================
-- 17. 通知表
-- ============================================================
CREATE TABLE notification (
    notif_id    BIGINT AUTO_INCREMENT PRIMARY KEY,
    recipient   VARCHAR(64)  NOT NULL COMMENT '接收者（student:xxx / teacher:xxx / admin:xxx）',
    title       VARCHAR(256) NOT NULL,
    content     TEXT,
    notif_type  VARCHAR(64)  NOT NULL COMMENT '通知类型',
    ref_url     VARCHAR(512) COMMENT '关联页面路径',
    is_read     TINYINT(1)   NOT NULL DEFAULT 0,
    created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_notif_recipient (recipient, is_read, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='通知';

-- ============================================================
-- 18. 截止日期表
-- ============================================================
CREATE TABLE deadline (
    deadline_id   INT AUTO_INCREMENT PRIMARY KEY,
    phase         VARCHAR(64)  NOT NULL COMMENT '阶段（topic_selection/proposal/midterm/thesis/defense）',
    start_time    DATETIME     NOT NULL,
    end_time      DATETIME     NOT NULL,
    academic_year VARCHAR(9)   NOT NULL,
    created_by    VARCHAR(64)  NOT NULL,
    created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    DATETIME     ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_phase_year (phase, academic_year),
    CHECK (start_time <= end_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='截止日期';

-- ============================================================
-- 19. 成绩申诉表
-- ============================================================
CREATE TABLE grade_appeal (
    appeal_id   INT AUTO_INCREMENT PRIMARY KEY,
    student_id  CHAR(12)   NOT NULL,
    score_id    INT        NOT NULL,
    reason      TEXT       NOT NULL,
    status      ENUM('待处理','已受理','已驳回') DEFAULT '待处理',
    response    TEXT,
    handled_by  VARCHAR(64),
    created_at  DATETIME   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    resolved_at DATETIME,
    FOREIGN KEY (student_id) REFERENCES student(student_id) ON DELETE CASCADE,
    FOREIGN KEY (score_id) REFERENCES score(score_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='成绩申诉';

-- ============================================================
-- 成绩视图（BCNF 规范：defense_score 由 defense_score_detail
-- 各位委员独立打分取平均值回写，final_score 和 grade 实时计算）
-- 注意：此视图必须在 defense_score_detail 表之后创建
-- ============================================================
CREATE OR REPLACE VIEW score_view AS
SELECT
    score_id,
    student_id,
    supervisor_score,
    reviewer_score,
    -- defense_score 由 defense_score_detail 各委员打分取平均，避免冗余存储
    (SELECT COALESCE(ROUND(AVG(dsd.score), 2), NULL)
       FROM defense_score_detail dsd
      WHERE dsd.student_id = s.student_id) AS defense_score,
    CASE
        WHEN supervisor_score IS NOT NULL
         AND reviewer_score   IS NOT NULL
         AND (SELECT COALESCE(ROUND(AVG(dsd.score), 2), NULL)
                FROM defense_score_detail dsd
               WHERE dsd.student_id = s.student_id) IS NOT NULL
        THEN ROUND(supervisor_score * 0.3 + reviewer_score * 0.3 +
                   (SELECT COALESCE(ROUND(AVG(dsd.score), 2), 0)
                      FROM defense_score_detail dsd
                     WHERE dsd.student_id = s.student_id) * 0.4, 2)
        ELSE NULL
    END AS final_score,
    CASE
        WHEN supervisor_score IS NOT NULL
         AND reviewer_score   IS NOT NULL
         AND (SELECT COALESCE(ROUND(AVG(dsd.score), 2), NULL)
                FROM defense_score_detail dsd
               WHERE dsd.student_id = s.student_id) IS NOT NULL
        THEN
            CASE
                WHEN (supervisor_score * 0.3 + reviewer_score * 0.3 +
                      (SELECT COALESCE(ROUND(AVG(dsd.score), 2), 0)
                         FROM defense_score_detail dsd
                        WHERE dsd.student_id = s.student_id) * 0.4) >= 90 THEN '优秀'
                WHEN (supervisor_score * 0.3 + reviewer_score * 0.3 +
                      (SELECT COALESCE(ROUND(AVG(dsd.score), 2), 0)
                         FROM defense_score_detail dsd
                        WHERE dsd.student_id = s.student_id) * 0.4) >= 80 THEN '良好'
                WHEN (supervisor_score * 0.3 + reviewer_score * 0.3 +
                      (SELECT COALESCE(ROUND(AVG(dsd.score), 2), 0)
                         FROM defense_score_detail dsd
                        WHERE dsd.student_id = s.student_id) * 0.4) >= 70 THEN '中等'
                WHEN (supervisor_score * 0.3 + reviewer_score * 0.3 +
                      (SELECT COALESCE(ROUND(AVG(dsd.score), 2), 0)
                         FROM defense_score_detail dsd
                        WHERE dsd.student_id = s.student_id) * 0.4) >= 60 THEN '及格'
                ELSE '不及格'
            END
        ELSE NULL
    END AS grade,
    updated_at
FROM score s;

-- ============================================================
-- 附加索引（优化外键与常用查询性能）
-- ============================================================
CREATE INDEX idx_student_supervisor ON student(supervisor_id);
CREATE INDEX idx_student_major ON student(major_id);
CREATE INDEX idx_student_class ON student(class_id);
CREATE INDEX idx_application_student ON application(student_id);
CREATE INDEX idx_application_topic ON application(topic_id);
CREATE INDEX idx_application_apply_time ON application(apply_time);
CREATE INDEX idx_thesis_reviewer ON thesis(reviewer_id);

-- ============================================================
-- 初始管理员账号（密码: admin123）
-- 如需重新生成哈希：
--   python -c "from werkzeug.security import generate_password_hash; print(generate_password_hash('admin123'))"
-- ============================================================
INSERT INTO admin (name, account, password_hash, role) VALUES
('系统管理员', 'admin',
 'scrypt:32768:8:1$qCwu94C94KsMbRkK$434c3546b7836d35549d36461308ebd9f6d87e2b964a73fefd264bb01fbbc00d51f8b8c7399c514dbbae021fb11dcacdf702b0c10f7f32325671307149d7c0bd',
 'super_admin');

-- ============================================================
-- 审计触发器（AFTER INSERT / UPDATE / DELETE）
-- 配合后端 before_request 钩子设置的 @operator_id 会话变量，
-- 自动将关键表的数据变更写入 operation_log。
-- 触发器日志 action 前缀为 "trigger."，与应用层 audit_log() 区分。
-- ============================================================
DROP TRIGGER IF EXISTS trg_student_ai;
DROP TRIGGER IF EXISTS trg_student_au;
DROP TRIGGER IF EXISTS trg_student_ad;
DROP TRIGGER IF EXISTS trg_teacher_ai;
DROP TRIGGER IF EXISTS trg_teacher_au;
DROP TRIGGER IF EXISTS trg_teacher_ad;
DROP TRIGGER IF EXISTS trg_topic_au;
DROP TRIGGER IF EXISTS trg_topic_ad;
DROP TRIGGER IF EXISTS trg_score_au;
DROP TRIGGER IF EXISTS trg_score_ad;
DROP TRIGGER IF EXISTS trg_thesis_au;
DROP TRIGGER IF EXISTS trg_thesis_ad;
DROP TRIGGER IF EXISTS trg_defense_detail_ai;
DROP TRIGGER IF EXISTS trg_defense_detail_au;
DROP TRIGGER IF EXISTS trg_defense_arr_au;
DROP TRIGGER IF EXISTS trg_grade_appeal_au;

DELIMITER //

-- ── student ──
CREATE TRIGGER trg_student_ai AFTER INSERT ON student
FOR EACH ROW
BEGIN
    INSERT INTO operation_log (operator_id, action, target_type, target_id, detail)
    VALUES (IFNULL(@operator_id,'system'), 'trigger.student.insert', 'student', NEW.student_id,
            JSON_OBJECT('name', NEW.name, 'major_id', NEW.major_id, 'supervisor_id', NEW.supervisor_id));
END//

CREATE TRIGGER trg_student_au AFTER UPDATE ON student
FOR EACH ROW
BEGIN
    INSERT INTO operation_log (operator_id, action, target_type, target_id, detail)
    VALUES (IFNULL(@operator_id,'system'), 'trigger.student.update', 'student', NEW.student_id,
            JSON_OBJECT('old_name', OLD.name, 'new_name', NEW.name,
                        'supervisor_changed', OLD.supervisor_id IS NOT NULL AND OLD.supervisor_id <> NEW.supervisor_id));
END//

CREATE TRIGGER trg_student_ad AFTER DELETE ON student
FOR EACH ROW
BEGIN
    INSERT INTO operation_log (operator_id, action, target_type, target_id, detail)
    VALUES (IFNULL(@operator_id,'system'), 'trigger.student.delete', 'student', OLD.student_id,
            JSON_OBJECT('name', OLD.name));
END//

-- ── teacher ──
CREATE TRIGGER trg_teacher_ai AFTER INSERT ON teacher
FOR EACH ROW
BEGIN
    INSERT INTO operation_log (operator_id, action, target_type, target_id, detail)
    VALUES (IFNULL(@operator_id,'system'), 'trigger.teacher.insert', 'teacher', NEW.teacher_id,
            JSON_OBJECT('name', NEW.name, 'department', NEW.department));
END//

CREATE TRIGGER trg_teacher_au AFTER UPDATE ON teacher
FOR EACH ROW
BEGIN
    INSERT INTO operation_log (operator_id, action, target_type, target_id, detail)
    VALUES (IFNULL(@operator_id,'system'), 'trigger.teacher.update', 'teacher', NEW.teacher_id,
            JSON_OBJECT('name', NEW.name, 'is_active', NEW.is_active));
END//

CREATE TRIGGER trg_teacher_ad AFTER DELETE ON teacher
FOR EACH ROW
BEGIN
    INSERT INTO operation_log (operator_id, action, target_type, target_id, detail)
    VALUES (IFNULL(@operator_id,'system'), 'trigger.teacher.delete', 'teacher', OLD.teacher_id,
            JSON_OBJECT('name', OLD.name));
END//

-- ── topic ──
CREATE TRIGGER trg_topic_au AFTER UPDATE ON topic
FOR EACH ROW
BEGIN
    IF OLD.status <> NEW.status THEN
        INSERT INTO operation_log (operator_id, action, target_type, target_id, detail)
        VALUES (IFNULL(@operator_id,'system'), 'trigger.topic.update', 'topic', NEW.topic_id,
                JSON_OBJECT('old_status', OLD.status, 'new_status', NEW.status, 'title', NEW.title));
    END IF;
END//

CREATE TRIGGER trg_topic_ad AFTER DELETE ON topic
FOR EACH ROW
BEGIN
    INSERT INTO operation_log (operator_id, action, target_type, target_id, detail)
    VALUES (IFNULL(@operator_id,'system'), 'trigger.topic.delete', 'topic', OLD.topic_id,
            JSON_OBJECT('title', OLD.title));
END//

-- ── score ──
CREATE TRIGGER trg_score_au AFTER UPDATE ON score
FOR EACH ROW
BEGIN
    INSERT INTO operation_log (operator_id, action, target_type, target_id, detail)
    VALUES (IFNULL(@operator_id,'system'), 'trigger.score.update', 'score', NEW.student_id,
            JSON_OBJECT('old_supervisor_score', OLD.supervisor_score, 'new_supervisor_score', NEW.supervisor_score,
                        'old_reviewer_score', OLD.reviewer_score, 'new_reviewer_score', NEW.reviewer_score));
END//

CREATE TRIGGER trg_score_ad AFTER DELETE ON score
FOR EACH ROW
BEGIN
    INSERT INTO operation_log (operator_id, action, target_type, target_id, detail)
    VALUES (IFNULL(@operator_id,'system'), 'trigger.score.delete', 'score', OLD.student_id,
            JSON_OBJECT('student_id', OLD.student_id));
END//

-- ── thesis ──
CREATE TRIGGER trg_thesis_au AFTER UPDATE ON thesis
FOR EACH ROW
BEGIN
    IF OLD.reviewer_id IS NULL AND NEW.reviewer_id IS NOT NULL
       OR OLD.reviewer_id IS NOT NULL AND NEW.reviewer_id IS NULL
       OR OLD.reviewer_id <> NEW.reviewer_id THEN
        INSERT INTO operation_log (operator_id, action, target_type, target_id, detail)
        VALUES (IFNULL(@operator_id,'system'), 'trigger.thesis.update', 'thesis', NEW.thesis_id,
                JSON_OBJECT('old_reviewer_id', OLD.reviewer_id, 'new_reviewer_id', NEW.reviewer_id,
                            'student_id', NEW.student_id));
    END IF;
END//

CREATE TRIGGER trg_thesis_ad AFTER DELETE ON thesis
FOR EACH ROW
BEGIN
    INSERT INTO operation_log (operator_id, action, target_type, target_id, detail)
    VALUES (IFNULL(@operator_id,'system'), 'trigger.thesis.delete', 'thesis', OLD.thesis_id,
            JSON_OBJECT('student_id', OLD.student_id));
END//

-- ── defense_score_detail ──
CREATE TRIGGER trg_defense_detail_ai AFTER INSERT ON defense_score_detail
FOR EACH ROW
BEGIN
    INSERT INTO operation_log (operator_id, action, target_type, target_id, detail)
    VALUES (IFNULL(@operator_id,'system'), 'trigger.defense_detail.insert', 'defense_score_detail', NEW.detail_id,
            JSON_OBJECT('arrangement_id', NEW.arrangement_id, 'teacher_id', NEW.teacher_id,
                        'student_id', NEW.student_id, 'score', NEW.score));
END//

CREATE TRIGGER trg_defense_detail_au AFTER UPDATE ON defense_score_detail
FOR EACH ROW
BEGIN
    INSERT INTO operation_log (operator_id, action, target_type, target_id, detail)
    VALUES (IFNULL(@operator_id,'system'), 'trigger.defense_detail.update', 'defense_score_detail', NEW.detail_id,
            JSON_OBJECT('old_score', OLD.score, 'new_score', NEW.score, 'student_id', NEW.student_id));
END//

-- ── defense_arrangement ──
CREATE TRIGGER trg_defense_arr_au AFTER UPDATE ON defense_arrangement
FOR EACH ROW
BEGIN
    INSERT INTO operation_log (operator_id, action, target_type, target_id, detail)
    VALUES (IFNULL(@operator_id,'system'), 'trigger.defense_arrangement.update', 'defense_arrangement', NEW.arrangement_id,
            JSON_OBJECT('old_location', OLD.location, 'new_location', NEW.location,
                        'old_defense_time', OLD.defense_time, 'new_defense_time', NEW.defense_time));
END//

-- ── grade_appeal ──
CREATE TRIGGER trg_grade_appeal_au AFTER UPDATE ON grade_appeal
FOR EACH ROW
BEGIN
    IF OLD.status <> NEW.status THEN
        INSERT INTO operation_log (operator_id, action, target_type, target_id, detail)
        VALUES (IFNULL(@operator_id,'system'), 'trigger.grade_appeal.update', 'grade_appeal', NEW.appeal_id,
                JSON_OBJECT('old_status', OLD.status, 'new_status', NEW.status,
                            'student_id', NEW.student_id));
    END IF;
END//

-- ── deadline 环节顺序校验 ──
-- 确保同一学年内，前一个环节的截止日期不晚于后一个环节
-- 环节顺序: topic_selection(1) < proposal(2) < midterm(3) < thesis(4) < defense(5)
DROP TRIGGER IF EXISTS trg_deadline_bi;
DROP TRIGGER IF EXISTS trg_deadline_bu;

CREATE TRIGGER trg_deadline_bi BEFORE INSERT ON deadline
FOR EACH ROW
BEGIN
    DECLARE _phase_order INT;
    DECLARE _other_end   DATETIME;
    DECLARE _other_phase VARCHAR(64);
    SET _phase_order = CASE NEW.phase
        WHEN 'topic_selection' THEN 1
        WHEN 'proposal'        THEN 2
        WHEN 'midterm'         THEN 3
        WHEN 'thesis'          THEN 4
        WHEN 'defense'         THEN 5
        ELSE 0
    END;
    IF _phase_order = 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = '无效的阶段标识(phase)';
    END IF;

    -- 检查：前面环节的截止日期不能晚于当前
    SELECT d.end_time, d.phase INTO _other_end, _other_phase
        FROM deadline d
        WHERE d.academic_year = NEW.academic_year
          AND CASE d.phase
                WHEN 'topic_selection' THEN 1
                WHEN 'proposal'        THEN 2
                WHEN 'midterm'         THEN 3
                WHEN 'thesis'          THEN 4
                WHEN 'defense'         THEN 5
              END < _phase_order
          AND d.end_time > NEW.end_time
        LIMIT 1;
    IF _other_end IS NOT NULL THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = CONCAT('截止日期顺序错误：「', _other_phase, '」环节在前，其截止日期不得晚于「', NEW.phase, '」');
    END IF;

    -- 检查：当前环节的截止日期不能晚于后面环节
    SELECT d.end_time, d.phase INTO _other_end, _other_phase
        FROM deadline d
        WHERE d.academic_year = NEW.academic_year
          AND CASE d.phase
                WHEN 'topic_selection' THEN 1
                WHEN 'proposal'        THEN 2
                WHEN 'midterm'         THEN 3
                WHEN 'thesis'          THEN 4
                WHEN 'defense'         THEN 5
              END > _phase_order
          AND NEW.end_time > d.end_time
        LIMIT 1;
    IF _other_end IS NOT NULL THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = CONCAT('截止日期顺序错误：「', NEW.phase, '」环节在前，其截止日期不得晚于「', _other_phase, '」');
    END IF;
END//

CREATE TRIGGER trg_deadline_bu BEFORE UPDATE ON deadline
FOR EACH ROW
BEGIN
    DECLARE _phase_order INT;
    DECLARE _other_end   DATETIME;
    DECLARE _other_phase VARCHAR(64);
    -- 仅当 end_time、phase 或 academic_year 变更时校验
    IF NEW.end_time = OLD.end_time AND NEW.phase = OLD.phase AND NEW.academic_year = OLD.academic_year THEN
        -- 无变化，跳过校验
        BEGIN END;
    ELSE
        SET _phase_order = CASE NEW.phase
            WHEN 'topic_selection' THEN 1
            WHEN 'proposal'        THEN 2
            WHEN 'midterm'         THEN 3
            WHEN 'thesis'          THEN 4
            WHEN 'defense'         THEN 5
            ELSE 0
        END;
        IF _phase_order = 0 THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = '无效的阶段标识(phase)';
        END IF;

        SELECT d.end_time, d.phase INTO _other_end, _other_phase
            FROM deadline d
            WHERE d.academic_year = NEW.academic_year
              AND d.deadline_id != NEW.deadline_id
              AND CASE d.phase
                    WHEN 'topic_selection' THEN 1
                    WHEN 'proposal'        THEN 2
                    WHEN 'midterm'         THEN 3
                    WHEN 'thesis'          THEN 4
                    WHEN 'defense'         THEN 5
                  END < _phase_order
              AND d.end_time > NEW.end_time
            LIMIT 1;
        IF _other_end IS NOT NULL THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = CONCAT('截止日期顺序错误：「', _other_phase, '」环节在前，其截止日期不得晚于「', NEW.phase, '」');
        END IF;

        SELECT d.end_time, d.phase INTO _other_end, _other_phase
            FROM deadline d
            WHERE d.academic_year = NEW.academic_year
              AND d.deadline_id != NEW.deadline_id
              AND CASE d.phase
                    WHEN 'topic_selection' THEN 1
                    WHEN 'proposal'        THEN 2
                    WHEN 'midterm'         THEN 3
                    WHEN 'thesis'          THEN 4
                    WHEN 'defense'         THEN 5
                  END > _phase_order
              AND NEW.end_time > d.end_time
            LIMIT 1;
        IF _other_end IS NOT NULL THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = CONCAT('截止日期顺序错误：「', NEW.phase, '」环节在前，其截止日期不得晚于「', _other_phase, '」');
        END IF;
    END IF;
END//

DELIMITER ;
