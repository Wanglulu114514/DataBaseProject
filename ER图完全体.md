## 毕业设计管理系统 — 完整 ER 模型

---

### 实体一览（共 19 张表 + 1 个视图）

---

#### 1. admin（管理员）

| 属性 | 类型 | 约束 |
|------|------|------|
| `admin_id` | INT | PK, AUTO_INCREMENT |
| `name` | VARCHAR(50) | NOT NULL |
| `account` | VARCHAR(50) | NOT NULL, UNIQUE |
| `password_hash` | VARCHAR(255) | NOT NULL |
| `role` | ENUM('super_admin', 'admin') | NOT NULL, DEFAULT 'admin' |
| `created_at` | DATETIME | DEFAULT CURRENT_TIMESTAMP |

---

#### 2. teacher（教师）

| 属性 | 类型 | 约束 |
|------|------|------|
| `teacher_id` | CHAR(8) | PK |
| `name` | VARCHAR(50) | NOT NULL |
| `title` | VARCHAR(50) | NULL |
| `department` | VARCHAR(100) | NULL |
| `phone` | VARCHAR(20) | NULL |
| `email` | VARCHAR(100) | NULL, UNIQUE |
| `password_hash` | VARCHAR(255) | NOT NULL |
| `is_active` | TINYINT(1) | NOT NULL, DEFAULT 1 |
| `created_at` | DATETIME | DEFAULT CURRENT_TIMESTAMP |

---

#### 3. major（专业）

| 属性 | 类型 | 约束 |
|------|------|------|
| `major_id` | INT | PK, AUTO_INCREMENT |
| `major_name` | VARCHAR(100) | NOT NULL, UNIQUE |
| `department` | VARCHAR(100) | NULL |
| `created_at` | DATETIME | DEFAULT CURRENT_TIMESTAMP |

---

#### 4. class_info（班级）

| 属性 | 类型 | 约束 |
|------|------|------|
| `class_id` | INT | PK, AUTO_INCREMENT |
| `class_name` | VARCHAR(50) | NOT NULL |
| `major_id` | INT | FK → major, NOT NULL |
| `created_at` | DATETIME | DEFAULT CURRENT_TIMESTAMP |
| | | UNIQUE (class_name, major_id) |

---

#### 5. student（学生）

| 属性 | 类型 | 约束 |
|------|------|------|
| `student_id` | CHAR(12) | PK |
| `name` | VARCHAR(50) | NOT NULL |
| `gender` | ENUM('男','女') | NULL |
| `major_id` | INT | FK → major, NULL |
| `class_id` | INT | FK → class_info, NULL |
| `phone` | VARCHAR(20) | NULL |
| `email` | VARCHAR(100) | NULL, UNIQUE |
| `academic_year` | CHAR(9) | NULL |
| `password_hash` | VARCHAR(255) | NULL |
| `activation_code_hash` | VARCHAR(255) | NULL |
| `is_active` | TINYINT(1) | DEFAULT 1 |
| `supervisor_id` | CHAR(8) | FK → teacher, NULL |
| `created_at` | DATETIME | DEFAULT CURRENT_TIMESTAMP |

---

#### 6. topic（课题）

| 属性 | 类型 | 约束 |
|------|------|------|
| `topic_id` | INT | PK, AUTO_INCREMENT |
| `title` | VARCHAR(200) | NOT NULL |
| `description` | TEXT | NULL |
| `type` | ENUM('应用型','研究型','设计型','工程型','其他') | NULL |
| `quota` | TINYINT | NOT NULL, DEFAULT 1 |
| `status` | ENUM('待审核','已发布','未通过','已完结') | NOT NULL, DEFAULT '待审核' |
| `academic_year` | CHAR(9) | NULL |
| `teacher_id` | CHAR(8) | FK → teacher, NOT NULL |
| `publish_time` | DATETIME | NULL |
| `created_at` | DATETIME | DEFAULT CURRENT_TIMESTAMP |

---

#### 7. application（选题申请）

| 属性 | 类型 | 约束 |
|------|------|------|
| `app_id` | INT | PK, AUTO_INCREMENT |
| `student_id` | CHAR(12) | FK → student, NOT NULL |
| `topic_id` | INT | FK → topic, NOT NULL |
| `apply_time` | DATETIME | DEFAULT CURRENT_TIMESTAMP |
| `status` | ENUM('待确认','已通过','已拒绝') | NOT NULL, DEFAULT '待确认' |
| `reason` | VARCHAR(255) | NULL |
| | | UNIQUE (student_id, topic_id) |

---

#### 8. proposal（开题报告）

| 属性 | 类型 | 约束 |
|------|------|------|
| `proposal_id` | INT | PK, AUTO_INCREMENT |
| `student_id` | CHAR(12) | FK → student, NOT NULL, UNIQUE |
| `teacher_id` | CHAR(8) | FK → teacher, NULL |
| `submit_time` | DATETIME | DEFAULT CURRENT_TIMESTAMP |
| `file_path` | VARCHAR(500) | NULL |
| `status` | ENUM('待审核','通过','退回') | NOT NULL, DEFAULT '待审核' |
| `comment` | TEXT | NULL |

---

#### 9. midterm_check（中期检查）

| 属性 | 类型 | 约束 |
|------|------|------|
| `check_id` | INT | PK, AUTO_INCREMENT |
| `student_id` | CHAR(12) | FK → student, NOT NULL |
| `teacher_id` | CHAR(8) | FK → teacher, NOT NULL |
| `check_time` | DATETIME | DEFAULT CURRENT_TIMESTAMP |
| `progress_desc` | TEXT | NULL |
| `problems` | TEXT | NULL |
| `conclusion` | ENUM('通过','需整改','不通过') | NOT NULL, DEFAULT '通过' |
| `file_path` | VARCHAR(500) | NULL |

---

#### 10. thesis（论文成果）

| 属性 | 类型 | 约束 |
|------|------|------|
| `thesis_id` | INT | PK, AUTO_INCREMENT |
| `student_id` | CHAR(12) | FK → student, NOT NULL, UNIQUE |
| `topic_id` | INT | FK → topic, NULL |
| `submit_time` | DATETIME | DEFAULT CURRENT_TIMESTAMP |
| `file_path` | VARCHAR(500) | NULL |
| `repo_url` | VARCHAR(500) | NULL |
| `abstract` | TEXT | NULL |
| `reviewer_id` | CHAR(8) | FK → teacher, NULL |

---

#### 11. score（成绩）

| 属性 | 类型 | 约束 |
|------|------|------|
| `score_id` | INT | PK, AUTO_INCREMENT |
| `student_id` | CHAR(12) | FK → student, NOT NULL, UNIQUE |
| `supervisor_score` | DECIMAL(5,2) | NULL, CHECK 0~100 |
| `reviewer_score` | DECIMAL(5,2) | NULL, CHECK 0~100 |
| `supervisor_comment` | TEXT | NULL |
| `reviewer_comment` | TEXT | NULL |
| `defense_comment` | TEXT | NULL |
| `updated_at` | DATETIME | DEFAULT CURRENT_TIMESTAMP ON UPDATE |

> **BCNF 说明**：`defense_score` 已从 score 表移除，由 `score_view` 从 `defense_score_detail` 子查询实时计算避免冗余。

---

#### 12. defense_arrangement（答辩安排）

| 属性 | 类型 | 约束 |
|------|------|------|
| `arrangement_id` | INT | PK, AUTO_INCREMENT |
| `defense_time` | DATETIME | NOT NULL |
| `location` | VARCHAR(200) | NOT NULL |
| `group_no` | TINYINT | NOT NULL, DEFAULT 1 |
| `created_at` | DATETIME | DEFAULT CURRENT_TIMESTAMP |

---

#### 13. student_defense（学生-答辩关联）

| 属性 | 类型 | 约束 |
|------|------|------|
| `student_id` | CHAR(12) | PK + FK → student |
| `arrangement_id` | INT | PK + FK → defense_arrangement |

---

#### 14. teacher_defense（教师-答辩委员关联）

| 属性 | 类型 | 约束 |
|------|------|------|
| `teacher_id` | CHAR(8) | PK + FK → teacher |
| `arrangement_id` | INT | PK + FK → defense_arrangement |
| `role` | ENUM('主席','委员','秘书') | NOT NULL, DEFAULT '委员' |

---

#### 15. defense_score_detail（答辩评分明细）

| 属性 | 类型 | 约束 |
|------|------|------|
| `detail_id` | INT | PK, AUTO_INCREMENT |
| `arrangement_id` | INT | FK → defense_arrangement, NOT NULL |
| `teacher_id` | CHAR(8) | FK → teacher, NOT NULL |
| `student_id` | CHAR(12) | FK → student, NOT NULL |
| `score` | DECIMAL(5,2) | NOT NULL, CHECK 0~100 |
| `comment` | TEXT | NULL |
| `created_at` | DATETIME | DEFAULT CURRENT_TIMESTAMP |
| `updated_at` | DATETIME | ON UPDATE CURRENT_TIMESTAMP |
| | | UNIQUE (arrangement_id, teacher_id, student_id) |

---

#### 16. operation_log（操作日志）

| 属性 | 类型 | 约束 |
|------|------|------|
| `log_id` | BIGINT | PK, AUTO_INCREMENT |
| `operator_id` | VARCHAR(64) | NOT NULL |
| `action` | VARCHAR(128) | NOT NULL |
| `target_type` | VARCHAR(64) | NULL |
| `target_id` | VARCHAR(128) | NULL |
| `detail` | JSON | NULL |
| `ip_address` | VARCHAR(45) | NULL |
| `created_at` | DATETIME | DEFAULT CURRENT_TIMESTAMP |

---

#### 17. notification（通知）

| 属性 | 类型 | 约束 |
|------|------|------|
| `notif_id` | BIGINT | PK, AUTO_INCREMENT |
| `recipient` | VARCHAR(64) | NOT NULL |
| `title` | VARCHAR(256) | NOT NULL |
| `content` | TEXT | NULL |
| `notif_type` | VARCHAR(64) | NOT NULL |
| `ref_url` | VARCHAR(512) | NULL |
| `is_read` | TINYINT(1) | DEFAULT 0 |
| `created_at` | DATETIME | DEFAULT CURRENT_TIMESTAMP |

---

#### 18. deadline（截止日期）

| 属性 | 类型 | 约束 |
|------|------|------|
| `deadline_id` | INT | PK, AUTO_INCREMENT |
| `phase` | VARCHAR(64) | NOT NULL |
| `start_time` | DATETIME | NOT NULL |
| `end_time` | DATETIME | NOT NULL |
| `academic_year` | VARCHAR(9) | NOT NULL |
| `created_by` | VARCHAR(64) | NOT NULL |
| `created_at` | DATETIME | DEFAULT CURRENT_TIMESTAMP |
| `updated_at` | DATETIME | ON UPDATE CURRENT_TIMESTAMP |
| | | UNIQUE (phase, academic_year) |

---

#### 19. grade_appeal（成绩申诉）

| 属性 | 类型 | 约束 |
|------|------|------|
| `appeal_id` | INT | PK, AUTO_INCREMENT |
| `student_id` | CHAR(12) | FK → student, NOT NULL |
| `score_id` | INT | FK → score, NOT NULL |
| `reason` | TEXT | NOT NULL |
| `status` | ENUM('待处理','已受理','已驳回') | DEFAULT '待处理' |
| `response` | TEXT | NULL |
| `handled_by` | VARCHAR(64) | NULL |
| `created_at` | DATETIME | DEFAULT CURRENT_TIMESTAMP |
| `resolved_at` | DATETIME | NULL |

---

#### ※ score_view（成绩视图 — 非实体表）

| 派生属性 | 来源 |
|------|------|
| `defense_score` | `SELECT AVG(score) FROM defense_score_detail WHERE student_id = ...` |
| `final_score` | `supervisor_score × 0.3 + reviewer_score × 0.3 + defense_score × 0.4` |
| `grade` | 按 final_score 划分：≥90 优秀 / ≥80 良好 / ≥70 中等 / ≥60 及格 / <60 不及格 |

---

### 关系汇总

| # | 关系 | 基数 | 说明 |
|---|------|------|------|
| R1 | major → class_info | 1 : N | 专业包含多个班级 |
| R2 | major → student | 1 : N | 专业包含多名学生 |
| R3 | class_info → student | 1 : N | 班级包含多名学生 |
| R4 | teacher → student | 1 : N | **指导教师**指导学生（supervisor_id） |
| R5 | teacher → topic | 1 : N | 教师发布多个课题 |
| R6 | teacher → proposal | 1 : N | 教师审阅多份开题报告 |
| R7 | teacher → midterm_check | 1 : N | 教师执行多次中期检查 |
| R8 | teacher → thesis | 1 : N | **评阅教师**评阅多篇论文（reviewer_id） |
| R9 | student → proposal | 1 : 1 | 每位学生一份开题报告 |
| R10 | student → thesis | 1 : 1 | 每位学生一篇论文 |
| R11 | student → score | 1 : 1 | 每位学生一条成绩记录 |
| R12 | student → application | 1 : N | 学生可提交多个选题申请 |
| R13 | topic → application | 1 : N | 课题可被多个学生申请 |
| R14 | topic → thesis | 1 : N | 课题对应多篇论文 |
| R15 | student → midterm_check | 1 : N | 学生可经历多次中期检查 |
| **R16** | **student → defense_arrangement** | **M : N** | **通过 student_defense 关联（答辩分组）** |
| **R17** | **teacher → defense_arrangement** | **M : N** | **通过 teacher_defense 关联（答辩委员会）** |
| R18 | defense_arrangement → defense_score_detail | 1 : N | 一个答辩组有多条评分明细 |
| R19 | teacher → defense_score_detail | 1 : N | 一位委员给多名学生打分 |
| R20 | student → defense_score_detail | 1 : N | 一名学生被多位委员打分 |
| R21 | student → grade_appeal | 1 : N | 学生可提交多次申诉 |
| R22 | score → grade_appeal | 1 : N | 一条成绩可被多次申诉 |

> **注 1**：application 表有独立业务属性（申请时间、状态、原因），已作为独立实体处理，学生—课题的 M:N 关系拆分为 R12（学生→选题申请 1:N）和 R13（课题→选题申请 1:N）两个 1:N 关系。

> **注 2**：第 4 / 8 / 16 / 17 行用粗体标记，因为涉及 **1 对 多** 和 **M : N** 两种不同维度——同一位教师可以既是学生的指导教师（R4），又是论文的评阅教师（R8），还可以是答辩委员（R17）。

---

## ER 图绘制指南（Chen 记法）

> 以下按照 **矩形 = 实体、菱形 = 关系、椭圆 = 属性** 的标准 Chen 记法，逐一列出需要画出的全部图形元素及连线基数。

---

### 一、绘图符号规范

| 符号 | 形状 | 含义 | 示例 |
|------|------|------|------|
| **矩形** | ▭ | 实体（Entity） | `[学生]`、`[教师]` |
| **菱形** | ◇ | 关系（Relationship） | `<指导>`、`<选题>` |
| **椭圆** | ⬭ | 属性（Attribute） | `(学号)`、`(姓名)` |
| **下划线椭圆** | ⬭̲ | 主键属性（Primary Key） | `(̲学号̲)` |
| **双线椭圆** | ⬬ | 多值属性 | —（本系统无多值属性） |
| **虚线椭圆** | ⬭̸ | 派生属性 | `(总分)`（由视图计算） |
| **连线** | ─ | 连接实体↔关系↔属性 | 线上标注基数 `1` / `n` / `m` |
| **双菱形** | ◆◆ | 弱实体的识别关系 | —（本系统无弱实体） |

> **基数标注规则**：在实体与关系之间的连线上，靠近实体的一端写数字或字母：
> - `1` 表示"一"
> - `n` 或 `N` 表示"多"  
> - `m` 和 `n` 组合表示 M:N
>
> **读法**：`[实体A] —1— <关系> —n— [实体B]` 读作"一个 A 对应 n 个 B"。

---

### 二、实体清单（矩形）— 共 17 个独立实体

> 以下 17 个表作为**矩形**画出。另有 2 个 M:N 中间表（student_defense、teacher_defense）画为**菱形**（见第三节），不画矩形。application 表有独立业务属性（申请时间、状态、原因），已作为独立实体画出。

#### 核心实体（矩形 1–10）

| 序号 | 矩形文字（中文） | 矩形文字（英文） | 说明 |
|------|------------------|------------------|------|
| E1 | 管理员 | admin | 系统管理员，含超管和普通管理员 |
| E2 | 教师 | teacher | 指导教师 / 评阅教师 / 答辩委员 |
| E3 | 专业 | major | 教学单位 |
| E4 | 班级 | class_info | 隶属于专业 |
| E5 | 学生 | student | 核心实体，关联最多 |
| E6 | 课题 | topic | 教师发布、学生申请 |
| E7 | 开题报告 | proposal | 学生提交、教师审核 |
| E8 | 中期检查 | midterm_check | 教师对学生的阶段性检查 |
| E9 | 论文成果 | thesis | 学生最终提交的论文 |
| E10 | 成绩 | score | 导师分 + 评阅分 + 答辩分（视图算） |

#### 答辩与辅助实体（矩形 11–16）

| 序号 | 矩形文字（中文） | 矩形文字（英文） | 说明 |
|------|------------------|------------------|------|
| E11 | 答辩安排 | defense_arrangement | 答辩场次 |
| E12 | 答辩评分明细 | defense_score_detail | 每位委员给每个学生的打分 |
| E13 | 操作日志 | operation_log | 审计日志 |
| E14 | 通知 | notification | 系统内通知 |
| E15 | 截止日期 | deadline | 各阶段时间窗口 |
| E16 | 成绩申诉 | grade_appeal | 学生对成绩的申诉 |
| E17 | 选题申请 | application | 学生对课题的申请记录（含状态、原因） |

---

### 三、关系清单（菱形）— 共 22 个关系

> 每个关系画为一个**菱形**，用连线连接到相关实体，线上标注基数（1 / n / m）。

#### 3.1 一对一关系（1:1）— 3 个

| 序号 | 菱形文字 | 连接的实体 | 基数 | 连线标注 |
|------|----------|------------|------|----------|
| D1 | 提交开题 | 学生 ── 开题报告 | 1 : 1 | 学生端标 `1`，开题报告端标 `1` |
| D2 | 提交论文 | 学生 ── 论文成果 | 1 : 1 | 学生端标 `1`，论文端标 `1` |
| D3 | 成绩记录 | 学生 ── 成绩 | 1 : 1 | 学生端标 `1`，成绩端标 `1` |

**画法示意**：
```
[学生] ──1── <提交开题> ──1── [开题报告]
[学生] ──1── <提交论文> ──1── [论文成果]
[学生] ──1── <成绩记录> ──1── [成绩]
```

#### 3.2 一对多关系（1:N）— 17 个

| 序号 | 菱形文字 | 连接的实体（1 端 → N 端） | 连线标注 |
|------|----------|--------------------------|----------|
| D4 | 属于 | 专业(1) ── 班级(N) | 专业端 `1`，班级端 `n` |
| D5 | 所在专业 | 专业(1) ── 学生(N) | 专业端 `1`，学生端 `n` |
| D6 | 所在班级 | 班级(1) ── 学生(N) | 班级端 `1`，学生端 `n` |
| D7 | 指导 | 教师(1) ── 学生(N) | 教师端 `1`，学生端 `n` |
| D8 | 发布 | 教师(1) ── 课题(N) | 教师端 `1`，课题端 `n` |
| D9 | 审阅开题 | 教师(1) ── 开题报告(N) | 教师端 `1`，开题报告端 `n` |
| D10 | 执行中期检查 | 教师(1) ── 中期检查(N) | 教师端 `1`，中期检查端 `n` |
| D11 | 评阅论文 | 教师(1) ── 论文成果(N) | 教师端 `1`，论文端 `n` |
| D12 | 受中期检查 | 学生(1) ── 中期检查(N) | 学生端 `1`，中期检查端 `n` |
| D13 | 课题对应 | 课题(1) ── 论文成果(N) | 课题端 `1`，论文端 `n` |
| D14 | 答辩评分 | 答辩安排(1) ── 答辩评分明细(N) | 答辩安排端 `1`，评分明细端 `n` |
| D15 | 委员打分 | 教师(1) ── 答辩评分明细(N) | 教师端 `1`，评分明细端 `n` |
| D16 | 学生被评 | 学生(1) ── 答辩评分明细(N) | 学生端 `1`，评分明细端 `n` |
| D17 | 提出申诉 | 学生(1) ── 成绩申诉(N) | 学生端 `1`，申诉端 `n` |
| D18 | 申诉成绩 | 成绩(1) ── 成绩申诉(N) | 成绩端 `1`，申诉端 `n` |
| D19 | 提交申请 | 学生(1) ── 选题申请(N) | 学生端 `1`，申请端 `n` |
| D20 | 被申请 | 课题(1) ── 选题申请(N) | 课题端 `1`，申请端 `n` |

**画法示意**（以 D7 指导为例）：
```
[教师] ──1── <指导> ──n── [学生]
```

#### 3.3 多对多关系（M:N）— 2 个

| 序号 | 菱形文字 | 连接的实体 | 基数 | 连线标注 | 备注 |
|------|----------|------------|------|----------|------|
| **D21** | **参加答辩** | 学生 ── 答辩安排 | M : N | 学生端 `m`，答辩安排端 `n` | 纯关联，无属性 |
| **D22** | **答辩委员** | 教师 ── 答辩安排 | M : N | 教师端 `m`，答辩安排端 `n` | 菱形上挂 1 个属性椭圆 |

**画法示意**：
```
[学生] ──m── <参加答辩> ──n── [答辩安排]

              (角色)
                |
[教师] ──m── <答辩委员> ──n── [答辩安排]
```

> **M:N 关系属性说明**：
> - D21「参加答辩」**无属性** —— 对应 student_defense 表（纯关联）
> - D22「答辩委员」的属性椭圆：`(角色)` —— 对应 teacher_defense 表

---

### 四、属性清单（椭圆）— 按实体分组

> 每个属性画为一个**椭圆**，用连线连到所属的实体（矩形）或关系（菱形）。
> **主键属性**的椭圆内文字加**下划线**（如 `(̲学号̲)`）。
> 派生属性用**虚线椭圆**。

#### E1. 管理员（admin）— 5 个椭圆

| 属性椭圆文字 | 是否主键 | 说明 |
|-------------|----------|------|
| `̲管理员编号̲` | ✅ PK | INT, 自增 |
| `姓名` | | |
| `账号` | | UNIQUE |
| `密码哈希` | | |
| `角色` | | super_admin / admin |

```
  (̲管理员编号̲)   (姓名)   (账号)   (密码哈希)   (角色)
       \          |        |          |          /
        ──────────┴────────┴──────────┴──────────
                          |
                       [管理员]
```

#### E2. 教师（teacher）— 8 个椭圆

| 属性椭圆文字 | 是否主键 |
|-------------|----------|
| `̲教师编号̲` | ✅ PK |
| `姓名` | |
| `职称` | |
| `院系` | |
| `联系电话` | |
| `邮箱` | |
| `密码哈希` | |
| `是否启用` | |

#### E3. 专业（major）— 3 个椭圆

| 属性椭圆文字 | 是否主键 |
|-------------|----------|
| `̲专业编号̲` | ✅ PK |
| `专业名称` | |
| `院系` | |

#### E4. 班级（class_info）— 3 个椭圆

| 属性椭圆文字 | 是否主键 |
|-------------|----------|
| `̲班级编号̲` | ✅ PK |
| `班级名称` | |
| `创建时间` | |

> `major_id` 是外键，不画为属性椭圆，而是通过 D4「属于」关系连线表示。

#### E5. 学生（student）— 10 个椭圆

| 属性椭圆文字 | 是否主键 |
|-------------|----------|
| `̲学号̲` | ✅ PK |
| `姓名` | |
| `性别` | |
| `联系电话` | |
| `邮箱` | |
| `学年` | |
| `密码哈希` | |
| `激活码哈希` | |
| `是否激活` | |
| `创建时间` | |

> `major_id`、`class_id`、`supervisor_id` 是外键，不画为属性椭圆，分别通过 D5「所在专业」、D6「所在班级」、D7「指导」关系连线表示。

#### E6. 课题（topic）— 8 个椭圆

| 属性椭圆文字 | 是否主键 |
|-------------|----------|
| `̲课题编号̲` | ✅ PK |
| `标题` | |
| `描述` | |
| `类型` | |
| `名额` | |
| `状态` | |
| `学年` | |
| `发布时间` | |

> `teacher_id` 是外键，通过 D8「发布」关系连线表示。

#### E7. 开题报告（proposal）— 5 个椭圆

| 属性椭圆文字 | 是否主键 |
|-------------|----------|
| `̲开题编号̲` | ✅ PK |
| `提交时间` | |
| `文件路径` | |
| `状态` | |
| `审核意见` | |

> `student_id`、`teacher_id` 是外键，通过 D1「提交开题」、D9「审阅开题」关系连线表示。

#### E8. 中期检查（midterm_check）— 6 个椭圆

| 属性椭圆文字 | 是否主键 |
|-------------|----------|
| `̲检查编号̲` | ✅ PK |
| `检查时间` | |
| `进度描述` | |
| `存在问题` | |
| `结论` | |
| `文件路径` | |

> `student_id`、`teacher_id` 是外键，通过 D12「受中期检查」、D10「执行中期检查」关系连线表示。

#### E9. 论文成果（thesis）— 5 个椭圆

| 属性椭圆文字 | 是否主键 |
|-------------|----------|
| `̲论文编号̲` | ✅ PK |
| `提交时间` | |
| `文件路径` | |
| `仓库地址` | |
| `摘要` | |

> `student_id`、`topic_id`、`reviewer_id` 是外键，通过 D2「提交论文」、D13「课题对应」、D11「评阅论文」关系连线表示。

#### E10. 成绩（score）— 5 个椭圆 + 3 个派生属性（虚线椭圆）

| 属性椭圆文字 | 是否主键 | 备注 |
|-------------|----------|------|
| `̲成绩编号̲` | ✅ PK | |
| `导师评分` | | CHECK 0–100 |
| `评阅评分` | | CHECK 0–100 |
| `导师评语` | | |
| `评阅评语` | | |
| `答辩评语` | | |
| ⋮ `答辩成绩` | 派生 | 虚线椭圆，由评分明细 AVG 计算 |
| ⋮ `总评成绩` | 派生 | 虚线椭圆，加权计算 |
| ⋮ `等级` | 派生 | 虚线椭圆，由总评成绩划分 |

```
(̲成绩编号̲)  (导师评分)  (评阅评分)  (导师评语)  (评阅评语)  (答辩评语)
     \          |          |          |          |          /
      ──────────┴──────────┴──────────┴──────────┴──────────
                              |
                           [成绩]
                              |
              ⋮答辩成绩⋮(虚线)  ⋮总评成绩⋮(虚线)  ⋮等级⋮(虚线)
```

#### E11. 答辩安排（defense_arrangement）— 4 个椭圆

| 属性椭圆文字 | 是否主键 |
|-------------|----------|
| `̲答辩编号̲` | ✅ PK |
| `答辩时间` | |
| `地点` | |
| `组号` | |

#### E12. 答辩评分明细（defense_score_detail）— 4 个椭圆

| 属性椭圆文字 | 是否主键 |
|-------------|----------|
| `̲明细编号̲` | ✅ PK |
| `分数` | |
| `评语` | |
| `创建时间` | |

> `arrangement_id`、`teacher_id`、`student_id` 是外键，通过 D14/D15/D16 关系连线表示。

#### E13. 操作日志（operation_log）— 6 个椭圆

| 属性椭圆文字 | 是否主键 |
|-------------|----------|
| `̲日志编号̲` | ✅ PK |
| `操作者` | |
| `动作` | |
| `目标类型` | |
| `目标编号` | |
| `IP地址` | |

> `detail`(JSON) 和 `created_at` 可省略或作为普通椭圆画出。

#### E14. 通知（notification）— 6 个椭圆

| 属性椭圆文字 | 是否主键 |
|-------------|----------|
| `̲通知编号̲` | ✅ PK |
| `接收者` | |
| `标题` | |
| `内容` | |
| `通知类型` | |
| `是否已读` | |

#### E15. 截止日期（deadline）— 6 个椭圆

| 属性椭圆文字 | 是否主键 |
|-------------|----------|
| `̲截止编号̲` | ✅ PK |
| `阶段` | |
| `开始时间` | |
| `结束时间` | |
| `学年` | |
| `创建者` | |

#### E16. 成绩申诉（grade_appeal）— 7 个椭圆

| 属性椭圆文字 | 是否主键 |
|-------------|----------|
| `̲申诉编号̲` | ✅ PK |
| `申诉理由` | |
| `状态` | |
| `处理回复` | |
| `处理人` | |
| `创建时间` | |
| `处理时间` | |

> `student_id`、`score_id` 是外键，通过 D17「提出申诉」、D18「申诉成绩」关系连线表示。

#### E17. 选题申请（application）— 4 个椭圆

| 属性椭圆文字 | 是否主键 |
|-------------|----------|
| `̲申请编号̲` | ✅ PK |
| `申请时间` | |
| `状态` | |
| `申请原因` | |

> `student_id`、`topic_id` 是外键，通过 D19「提交申请」、D20「被申请」关系连线表示。

#### M:N 关系上的属性椭圆

| 所属关系（菱形） | 属性椭圆 |
|------------------|----------|
| D21 `<参加答辩>` | **无属性** |
| D22 `<答辩委员>` | `(角色)` |

---

### 五、完整连线总表

> 以下表格列出**每一条连线**：从哪个实体出发，经过哪个菱形（关系），到哪个实体，两端各标什么基数。

| 连线# | 实体A | → 菱形 | → 实体B | A端标注 | B端标注 | 基数类型 |
|-------|-------|--------|--------|---------|---------|----------|
| L1 | [专业] | <属于> | [班级] | 1 | n | 1:N |
| L2 | [专业] | <所在专业> | [学生] | 1 | n | 1:N |
| L3 | [班级] | <所在班级> | [学生] | 1 | n | 1:N |
| L4 | [教师] | <指导> | [学生] | 1 | n | 1:N |
| L5 | [教师] | <发布> | [课题] | 1 | n | 1:N |
| L6 | [教师] | <审阅开题> | [开题报告] | 1 | n | 1:N |
| L7 | [教师] | <执行中期检查> | [中期检查] | 1 | n | 1:N |
| L8 | [教师] | <评阅论文> | [论文成果] | 1 | n | 1:N |
| L9 | [学生] | <提交开题> | [开题报告] | 1 | 1 | 1:1 |
| L10 | [学生] | <提交论文> | [论文成果] | 1 | 1 | 1:1 |
| L11 | [学生] | <成绩记录> | [成绩] | 1 | 1 | 1:1 |
| L12 | [学生] | <受中期检查> | [中期检查] | 1 | n | 1:N |
| L13 | [课题] | <课题对应> | [论文成果] | 1 | n | 1:N |
| L14 | [学生] | <提交申请> | [选题申请] | 1 | n | 1:N |
| L15 | [课题] | <被申请> | [选题申请] | 1 | n | 1:N |
| L16 | [学生] | <参加答辩> | [答辩安排] | m | n | **M:N** |
| L17 | [教师] | <答辩委员> | [答辩安排] | m | n | **M:N** |
| L18 | [答辩安排] | <答辩评分> | [答辩评分明细] | 1 | n | 1:N |
| L19 | [教师] | <委员打分> | [答辩评分明细] | 1 | n | 1:N |
| L20 | [学生] | <学生被评> | [答辩评分明细] | 1 | n | 1:N |
| L21 | [学生] | <提出申诉> | [成绩申诉] | 1 | n | 1:N |
| L22 | [成绩] | <申诉成绩> | [成绩申诉] | 1 | n | 1:N |

---

### 六、绘图数量统计

| 图形类型 | 数量 | 说明 |
|----------|------|------|
| **矩形（实体）** | 17 个 | E1–E17 |
| **菱形（关系）** | 22 个 | D1–D22（含 2 个 M:N） |
| **椭圆（属性）** | ~96 个 | 含 3 个虚线派生属性 |
| **连线（实体↔关系）** | 22 条 | L1–L22，每条两端标基数 |
| **连线（实体/关系↔属性）** | ~96 条 | 每个属性一条线连到所属实体或关系 |

---

### 七、布局建议

为避免连线交叉过多，建议按以下区域分区绘制：

```
┌─────────────────────────────────────────────────────────┐
│                    上层：教师区域                          │
│              [教师] ──<指导>── [学生]                    │
│                |              |                          │
│           <发布>          <提交开题>                      │
│                |              |                          │
│           [课题]         [开题报告]                       │
│                |              |                          │
│           <被申请>        <审阅开题>                      │
│                |              |                          │
│         [选题申请]         (1:n)                         │
│                |                                           │
│           <提交申请>                                      │
│                |              |                          │
│             (1:n)          (1:n)                         │
│    中层：学生区域                                          │
│  [学生] ──<提交论文>── [论文成果] ──<评阅论文>── [教师]   │
│    |                                                      │
│  <成绩记录>── [成绩] ──<申诉成绩>── [成绩申诉]            │
│    |                                                      │
│  <参加答辩>──(m:n)── [答辩安排] ──<答辩委员>──(m:n)──[教师]│
│    |                      |                               │
│  [答辩评分明细] ──<答辩评分>──┘                            │
│    |          |                                           │
│  <委员打分>  <学生被评>                                    │
│    |                                                      │
│  [教师]    [学生]                                         │
│                                                           │
│  下层：辅助实体                                            │
│  [专业]──<属于>──[班级]──<所在班级>──[学生]               │
│  [操作日志]  [通知]  [截止日期]                            │
└─────────────────────────────────────────────────────────┘
```

**分区原则**：
1. **教师**放上方，因为教师向下方辐射出多条关系（指导、发布、评阅、答辩委员）
2. **学生**放中央，因为学生是关联最多的核心实体
3. **课题/开题报告/论文/成绩**围绕学生布局
4. **答辩安排**放在学生右侧，连接学生（M:N）和教师（M:N）
5. **专业/班级**放在左下角，通过 1:N 连到学生
6. **操作日志/通知/截止日期**放在右下角独立区域，它们不与其他业务实体有关系连线（仅通过 `created_by` / `recipient` 等字段弱关联，概念 ER 图中不画关系线）

---

### 八、基数标注速查

| 基数类型 | 数量 | 关系列表 |
|----------|------|----------|
| **1:1** | 3 个 | D1 提交开题、D2 提交论文、D3 成绩记录 |
| **1:N** | 17 个 | D4–D20（详见第三节 3.2 表格） |
| **M:N** | 2 个 | D21 参加答辩、D22 答辩委员 |

> **关键提醒**：
> - M:N 关系（D21/D22）的菱形上需要挂属性椭圆（D21 无，D22 有 1 个）
> - 1:1 和 1:N 关系的属性都挂在实体矩形上，不挂在菱形上
> - 外键字段不画为属性椭圆，而是用关系连线表示（这是概念 ER 图与物理表结构的关键区别）
> - `score` 表的 `答辩成绩`、`总评成绩`、`等级` 是派生属性，画**虚线椭圆**