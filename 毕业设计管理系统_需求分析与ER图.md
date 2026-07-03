# 毕业设计管理系统——需求分析与 E-R 图设计

>  ** 课程 ** ：数据库系统概论（DBS2026）  
>  ** 架构 ** ：B/S（Browser/Server）  
>  ** 数据库 ** ：MySQL  

---

## 一、系统简介

### 1.1 系统背景

毕业设计是高校本科培养方案的重要环节，涉及教师出题、学生选题、中期检查、成果评阅、答辩组织等多个业务流程。传统纸质或分散管理方式效率低、信息不透明，亟需一套统一的信息化管理系统。

### 1.2 系统目标

构建一个基于 B/S 架构的 ** 毕业设计管理系统 ** ，覆盖毕业设计全生命周期（选题 → 开题 → 中期检查 → 提交成果 → 评阅 → 答辩 → 成绩归档），为学生、指导教师、评阅教师、答辩委员及管理员提供便捷的信息管理与查询服务。

### 1.3 系统主要功能

| 功能模块 | 说明 |
|---|---|
| 课题管理 | 教师发布、编辑、关闭课题；管理员审核课题 |
| 选题管理 | 学生浏览课题、提交选题申请；教师确认 |
| 开题管理 | 学生提交开题报告；教师审核通过 |
| 中期检查 | 教师填写中期检查记录；记录进度情况 |
| 成果提交 | 学生上传论文/代码等附件；教师确认收取 |
| 成绩管理 | 指导教师打分、评阅教师打分、答辩小组打分；系统自动计算最终成绩 |
| 答辩管理 | 安排答辩时间、答辩组；记录答辩结果 |
| 统计报表 | 管理员查看选题统计、成绩分布、未完成情况等 |
| 用户管理 | 账号注册/登录、权限分配 |

---

## 二、用户角色分析

| 角色 | 说明 | 主要权限 |
|---|---|---|
|  ** 学生 **  | 进行毕业设计的在读本科生 | 浏览课题、提交选题申请、查看自己的进度与成绩、上传论文 |
|  ** 指导教师 **  | 负责指导学生毕业设计的教师 | 发布/管理课题、确认选题、记录中期检查、提交指导教师成绩 |
|  ** 评阅教师 **  | 对论文进行盲审评阅的教师（与指导教师不同） | 查看分配到的论文、提交评阅成绩与评语 |
|  ** 答辩委员 **  | 参与答辩评分的教师 | 查看答辩安排、提交答辩成绩 |
|  ** 管理员 **  | 系统管理人员（教学秘书等） | 审核课题、管理用户账号、安排答辩、查看所有统计信息、归档成绩 |

---

## 三、实体信息分析

> 核心实体共  ** 8 个 ** ：教师、课题、学生、开题报告记录、中期检查记录、答辩安排、成绩、论文成果。  
> 系统辅助实体另有  ** 管理员（Admin） **  负责整体管控，不列入核心 E-R 分析范围。

### 3.1 学生（Student）

| 属性 | 类型 | 说明 |
|---|---|---|
|  ** 学号（student_id） **  ★ | CHAR(12) | 主键，唯一标识学生 |
| 姓名（name） | VARCHAR(50) | 学生真实姓名 |
| 性别（gender） | ENUM('男','女') | |
| 专业（major） | VARCHAR(100) | 所在专业 |
| 班级（class_name） | VARCHAR(50) | 所在班级 |
| 联系电话（phone） | CHAR(11) | |
| 邮箱（email） | VARCHAR(100) | 用于系统通知 |
| 账号密码（password_hash） | VARCHAR(255) | 登录凭证（存哈希值） |

### 3.2 教师（Teacher）

| 属性 | 类型 | 说明 |
|---|---|---|
|  ** 教师编号（teacher_id） **  ★ | CHAR(8) | 主键 |
| 姓名（name） | VARCHAR(50) | |
| 职称（title） | VARCHAR(50) | 如教授、副教授 |
| 院系（department） | VARCHAR(100) | |
| 联系电话（phone） | CHAR(11) | |
| 邮箱（email） | VARCHAR(100) | |
| 账号密码（password_hash） | VARCHAR(255) | |

> 注：同一个 Teacher 实体在不同业务关系中扮演不同角色—— ** 指导教师 ** （通过"指导"关系与学生关联）、 ** 审阅教师 ** （通过"审阅"关系与开题/中期记录关联）、 ** 评阅教师 ** （通过"评阅"关系与论文成果关联）、 ** 答辩委员 ** （通过"评审答辩"关系与答辩记录关联）。不为每个角色单独建实体，而是靠联系语义区分。

### 3.3 课题（Topic）

| 属性 | 类型 | 说明 |
|---|---|---|
|  ** 课题编号（topic_id） **  ★ | INT AUTO_INCREMENT | 主键 |
| 课题名称（title） | VARCHAR(200) | |
| 课题描述（description） | TEXT | 课题背景、要求等 |
| 课题类型（type） | VARCHAR(50) | 如工程类、研究类、设计类 |
| 所需人数（quota） | TINYINT | 可接受的学生数量 |
| 状态（status） | ENUM('待审核','已发布','已完结') | |
| 发布时间（publish_time） | DATETIME | |

### 3.4 开题报告记录（Proposal）

| 属性 | 类型 | 说明 |
|---|---|---|
|  ** 报告编号（proposal_id） **  ★ | INT AUTO_INCREMENT | 主键 |
| 提交时间（submit_time） | DATETIME | |
| 报告文件路径（file_path） | VARCHAR(500) | 存储上传文件路径 |
| 审核状态（status） | ENUM('待审核','通过','退回') | |
| 教师批注（comment） | TEXT | 审阅教师的审核意见 |

### 3.5 中期检查记录（MidtermCheck）

| 属性 | 类型 | 说明 |
|---|---|---|
|  ** 检查编号（check_id） **  ★ | INT AUTO_INCREMENT | 主键 |
| 检查时间（check_time） | DATETIME | |
| 完成情况（progress_desc） | TEXT | 当前进度描述 |
| 存在问题（problems） | TEXT | 指出的问题 |
| 检查结论（conclusion） | ENUM('通过','需整改','不通过') | |

### 3.6 答辩安排（DefenseArrangement）

> 答辩安排以 ** 场次 ** 为单位进行组织，记录每场答辩的时间、地点和所属小组编号。答辩结论（通过/未通过/待定）记录在  ** Score **  表的 `defense_score` 字段中，由答辩委员在答辩完成后填写。

| 属性 | 类型 | 说明 |
|---|---|---|
|  ** 答辩编号（arrangement_id） **  ★ | INT AUTO_INCREMENT | 主键 |
| 答辩时间（defense_time） | DATETIME | 场次时间 |
| 答辩地点（location） | VARCHAR(200) | 场次地点 |
| 答辩小组编号（group_no） | TINYINT | 区分不同答辩组 |

### 3.7 成绩（Score）

| 属性 | 类型 | 说明 |
|---|---|---|
|  ** 成绩编号（score_id） **  ★ | INT AUTO_INCREMENT | 主键 |
| 指导教师成绩（supervisor_score） | DECIMAL(5,2) | 满分 100 |
| 评阅教师成绩（reviewer_score） | DECIMAL(5,2) | 满分 100 |
| 答辩小组成绩（defense_score） | DECIMAL(5,2) | 满分 100 |
| 最终成绩（final_score） | DECIMAL(5,2) | 按权重自动计算 |
| 成绩等级（grade） | ENUM('优秀','良好','中等','及格','不及格') | 由最终成绩映射 |

>  ** 最终成绩计算公式 ** ：  
> `final_score = supervisor_score × 30% + reviewer_score × 30% + defense_score × 40%`

### 3.8 论文成果（Thesis）

| 属性 | 类型 | 说明 |
|---|---|---|
|  ** 论文编号（thesis_id） **  ★ | INT AUTO_INCREMENT | 主键 |
| 课题编号（topic_id） | INT | 外键 → TOPIC.topic_id |
| 提交时间（submit_time） | DATETIME | |
| 论文文件路径（file_path） | VARCHAR(500) | |
| 代码仓库地址（repo_url） | VARCHAR(500) | 可选 |
| 摘要（abstract） | TEXT | |

### 3.9 管理员（Admin）【辅助实体】

| 属性 | 类型 | 说明 |
|---|---|---|
|  ** 管理员编号（admin_id） **  ★ | INT AUTO_INCREMENT | 主键 |
| 姓名（name） | VARCHAR(50) | |
| 账号（account） | VARCHAR(50) | 登录账号 |
| 密码（password_hash） | VARCHAR(255) | |

---

## 四、实体关系分析

> 共  ** 13 条核心关系 ** ，以用户指定的语义命名，并说明基数与关联方式。

| # | 关系名称 | 实体 A | 实体 B | 基数 | 说明 |
|---|---|---|---|---|---|
| 1 |  ** 教师发布课题 **  | 教师 | 课题 | 1:N | 一位教师可发布多个课题；一个课题由唯一一位教师发布 |
| 2 |  ** 教师指导学生 **  | 教师 | 学生 | 1:N | 一位指导教师可指导多名学生；一名学生只有一位指导教师 |
| 3 |  ** 学生申请课题 **  | 学生 | 课题 | M:N | 学生可申请多个课题，课题可被多名学生申请；关系属性：申请时间、状态、拒绝原因 |
| 4 |  ** 学生提交开题 **  | 学生 | 开题报告记录 | 1:1 | 每名学生最多提交一份开题报告 |
| 5 |  ** 教师审阅开题 **  | 教师 | 开题报告记录 | 1:N | 一位教师（指导教师）可审阅其负责学生的开题报告 |
| 6 |  ** 学生参与中期 **  | 学生 | 中期检查记录 | 1:N | 一名学生可有多次中期检查记录 |
| 7 |  ** 教师审查中期 **  | 教师 | 中期检查记录 | 1:N | 一位教师（指导教师）可对多条中期记录做审查 |
| 8 |  ** 学生参与答辩 **  | 学生 | 答辩安排 | M:N | 一场答辩可安排多名学生；一名学生原则上参加一场答辩（实践中可重考） |
| 9 |  ** 教师评审答辩 **  | 教师 | 答辩安排 | M:N | 一名答辩委员可参与多场答辩；一场答辩有多位委员 |
| 10 |  ** 学生享有成绩 **  | 学生 | 成绩 | 1:1 | 每名学生对应唯一一条成绩记录 |
| 11 |  ** 教师评定成绩 **  | 教师 | 成绩 | 1:N | 教师（含指导教师、评阅教师、答辩委员）向成绩记录写入分项成绩 |
| 12 |  ** 学生享有论文成果 **  | 学生 | 论文成果 | 1:1 | 每名学生提交唯一一篇论文成果 |
| 13 |  ** 论文成果归属课题 **  | 论文成果 | 课题 | 1:N | 每篇论文对应一个课题；一个课题可被多篇论文关联（若允许一题多生，当前实际为 1:1） |

>  ** 说明 ** ：
> - 关系 5（教师审阅开题）与关系 7（教师审查中期）中的"教师"均指 ** 指导教师 ** 角色，外键体现为 proposal.teacher_id → teacher.teacher_id / midterm_check.teacher_id → teacher.teacher_id。
> - 关系 11（教师评定成绩）是逻辑语义关系：指导教师填写 supervisor_score，评阅教师填写 reviewer_score，答辩委员通过答辩安排汇总 defense_score，三者共同构成成绩实体，数据库层面通过 score.student_id + 各角色外键追溯。
> - 关系 13（论文成果归属课题）：论文成果通过 `thesis.topic_id` 外键直接关联课题，与"学生→选题申请→课题"的间接路径形成受控冗余，显著提升查询效率。

---

## 五、E-R 图

### 5.1 核心实体关系示意（文字结构）

```
              ┌─────────────────────────────────────────────┐
              │                   教师                       │
              │  teacher_id★ / 姓名 / 职称 / 院系 / 邮箱    │
              └────┬──────┬──────┬──────┬──────┬────────────┘
                   │发布   │指导   │审阅  │审查  │评审答辩  │评定成绩
                   ↓(1:N) ↓(1:N) ↓(1:N)↓(1:N) ↓(M:N)    ↓(1:N)
┌──────────┐  ┌──────────────────────────────────────────────────────┐
│  课  题  │  │                      学  生                           │
│topic_id★ │  │  student_id★ / 姓名 / 专业 / 班级 / 邮箱             │
└──────────┘  └────┬──────┬───────┬─────┬──────┬─────────────────────┘
    ↑申请(M:N)     │提交  │提交   │参与  │参与 │享有       │享有
    └──────────────┘(1:1) │(1:1)  │(1:N) │(M:N)│(1:1)      │(1:1)
                          ↓       ↓      ↓     ↓   ↓            ↓
                    ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐
                    │开题报告  │ │中期检查  │ │答辩安排  │ │论文成果  │
                    │记录      │ │记录      │ │          │ │          │
                    └──────────┘ └──────────┘ └──────────┘ └──────────┘
                                                                  ↑
                                                              ┌──────────┐
                                                              │  成  绩  │
                                                              └──────────┘
```

---

### 5.2 实体属性清单

```
实体：学生（Student）
  属性：学号★, 姓名, 性别, 专业, 班级, 联系电话, 邮箱

实体：教师（Teacher）
  属性：教师编号★, 姓名, 职称, 院系, 联系电话, 邮箱
  角色：指导教师 / 审阅教师 / 评阅教师 / 答辩委员（靠关系区分）

实体：课题（Topic）
  属性：课题编号★, 课题名称, 课题描述, 课题类型, 所需人数, 状态, 发布时间

实体：开题报告记录（Proposal）
  属性：报告编号★, 提交时间, 文件路径, 审核状态, 教师批注

实体：中期检查记录（MidtermCheck）
  属性：检查编号★, 检查时间, 完成情况, 存在问题, 检查结论

实体：答辩安排（DefenseArrangement）
  属性：答辩编号★, 答辩时间, 答辩地点, 答辩小组编号

实体：成绩（Score）
  属性：成绩编号★, 指导教师成绩, 评阅教师成绩, 答辩小组成绩, 最终成绩, 成绩等级

实体：论文成果（Thesis）
  属性：论文编号★, 学号(FK), 课题编号(FK), 提交时间, 文件路径, 代码仓库地址, 摘要
```

---

### 5.3 13 条关系——含基数（文字表）

```
① 教师 ——[发布]——> 课题            1:N
② 教师 ——[指导]——> 学生            1:N
③ 学生 <——[申请]——> 课题           M:N  关系属性：申请时间, 申请状态, 拒绝原因
④ 学生 ——[提交开题]——> 开题报告记录  1:1
⑤ 教师 ——[审阅开题]——> 开题报告记录  1:N  （指导教师角色）
⑥ 学生 ——[参与中期]——> 中期检查记录  1:N
⑦ 教师 ——[审查中期]——> 中期检查记录  1:N  （指导教师角色）
⑧ 学生 <——[参与答辩]——> 答辩安排    M:N
⑨ 教师 <——[评审答辩]——> 答辩安排    M:N  （答辩委员角色）
⑩ 学生 ——[享有成绩]——> 成绩         1:1
⑪ 教师 ——[评定成绩]——> 成绩         1:N  （汇聚三种评分角色）
⑫ 学生 ——[享有论文成果]——> 论文成果  1:1
⑬ 论文成果 ——[归属课题]——> 课题     1:N
```

---

### 5.4 E-R 图（Mermaid 语法）

```mermaid
erDiagram
    STUDENT {
        char student_id PK "学号"
        varchar name "姓名"
        enum gender "性别"
        varchar major "专业"
        varchar class_name "班级"
        char phone "联系电话"
        varchar email "邮箱"
    }

    TEACHER {
        char teacher_id PK "教师编号"
        varchar name "姓名"
        varchar title "职称"
        varchar department "院系"
        char phone "联系电话"
        varchar email "邮箱"
    }

    TOPIC {
        int topic_id PK "课题编号"
        char teacher_id FK "发布教师"
        varchar title "课题名称"
        text description "课题描述"
        varchar type "课题类型"
        tinyint quota "所需人数"
        enum status "状态"
        datetime publish_time "发布时间"
    }

    APPLICATION {
        int app_id PK "申请编号"
        char student_id FK "学号"
        int topic_id FK "课题编号"
        datetime apply_time "申请时间"
        enum status "申请状态"
        varchar reason "拒绝原因"
    }

    PROPOSAL {
        int proposal_id PK "报告编号"
        char student_id FK "学号"
        char teacher_id FK "审阅教师"
        datetime submit_time "提交时间"
        varchar file_path "文件路径"
        enum status "审核状态"
        text comment "教师批注"
    }

    MIDTERM_CHECK {
        int check_id PK "检查编号"
        char student_id FK "学号"
        char teacher_id FK "审查教师"
        datetime check_time "检查时间"
        text progress_desc "完成情况"
        text problems "存在问题"
        enum conclusion "检查结论"
    }

    DEFENSE_ARRANGEMENT {
        int arrangement_id PK "答辩编号"
        datetime defense_time "答辩时间"
        varchar location "答辩地点"
        tinyint group_no "小组编号"
    }

    STUDENT_DEFENSE {
        char student_id FK "学号"
        int arrangement_id FK "答辩编号"
    }

    TEACHER_DEFENSE {
        char teacher_id FK "教师编号"
        int arrangement_id FK "答辩编号"
    }

    SCORE {
        int score_id PK "成绩编号"
        char student_id FK "学号"
        char supervisor_id FK "指导教师"
        decimal supervisor_score "指导教师成绩"
        decimal reviewer_score "评阅教师成绩"
        decimal defense_score "答辩成绩"
        decimal final_score "最终成绩"
        enum grade "成绩等级"
    }

    THESIS {
        int thesis_id PK "论文编号"
        char student_id FK "学号"
        int topic_id FK "课题编号"
        char reviewer_id FK "评阅教师"
        datetime submit_time "提交时间"
        varchar file_path "文件路径"
        varchar repo_url "代码仓库"
        text abstract "摘要"
    }

    %% ① 教师发布课题 (1:N)
    TEACHER ||--o{ TOPIC : "①发布"

    %% ② 教师指导学生 (1:N)
    TEACHER ||--o{ STUDENT : "②指导"

    %% ③ 学生申请课题 (M:N) —— 通过 APPLICATION 关联表实现
    STUDENT ||--o{ APPLICATION : "③申请"
    APPLICATION }o--|| TOPIC : "针对"

    %% ④ 学生提交开题 (1:1)
    STUDENT ||--o| PROPOSAL : "④提交开题"

    %% ⑤ 教师审阅开题 (1:N)
    TEACHER ||--o{ PROPOSAL : "⑤审阅开题"

    %% ⑥ 学生参与中期 (1:N)
    STUDENT ||--o{ MIDTERM_CHECK : "⑥参与中期"

    %% ⑦ 教师审查中期 (1:N)
    TEACHER ||--o{ MIDTERM_CHECK : "⑦审查中期"

    %% ⑧ 学生参与答辩 (M:N) —— 通过 STUDENT_DEFENSE 关联表实现
    STUDENT ||--o{ STUDENT_DEFENSE : "⑧参与答辩"
    STUDENT_DEFENSE }o--|| DEFENSE_ARRANGEMENT : "属于"

    %% ⑨ 教师评审答辩 (M:N) —— 通过 TEACHER_DEFENSE 关联表实现
    TEACHER ||--o{ TEACHER_DEFENSE : "⑨评审答辩"
    TEACHER_DEFENSE }o--|| DEFENSE_ARRANGEMENT : "属于"

    %% ⑩ 学生享有成绩 (1:1)
    STUDENT ||--o| SCORE : "⑩享有成绩"

    %% ⑪ 教师评定成绩 (1:N)
    TEACHER ||--o{ SCORE : "⑪评定成绩"

    %% ⑫ 学生享有论文成果 (1:1)
    STUDENT ||--o| THESIS : "⑫享有论文成果"

    %% 补充：评阅教师与论文成果的关联
    TEACHER ||--o{ THESIS : "评阅论文"

    %% ⑬ 论文成果归属课题 (1:N)
    THESIS }o--|| TOPIC : "⑬归属课题"
```

---

## 六、业务流程说明

```
[管理员发布学年任务] 
       ↓
[教师发布课题] → [管理员审核] → [课题上线]
       ↓
[学生浏览并申请课题] → [教师确认选题]
       ↓
[学生提交开题报告] → [指导教师审核]
       ↓
[中期检查] ← 指导教师记录进度
       ↓
[学生提交论文成果]
       ↓
[管理员分配评阅教师] → [评阅教师提交评阅成绩]
       ↓
[管理员安排答辩] → [学生参加答辩] → [答辩委员打分]
       ↓
[系统自动计算最终成绩] → [管理员归档]
```

---

## 七、设计说明与补充

### 7.1 权重说明

成绩由三部分组成，具体权重可在系统配置中调整：

| 成绩分项 | 默认权重 |
|---|---|
| 指导教师成绩 | 30% |
| 评阅教师成绩 | 30% |
| 答辩小组成绩 | 40% |

### 7.2 选题约束

- 每名学生 ** 最多 ** 同时持有一个"已通过"状态的选题；
- 申请记录允许存在多条，但只有一条可处于"已通过"状态；
- 课题 `quota`（所需人数）限制了最大通过申请数。

### 7.3 数据完整性约束（待逻辑设计阶段细化）

- 外键约束：`APPLICATION.student_id → STUDENT.student_id`，`APPLICATION.topic_id → TOPIC.topic_id`，等；
- 非空约束：姓名、学号、教师编号等关键标识字段；
- 唯一约束：学生与成绩的 1:1 联系；
- 检查约束：成绩范围 0 ≤ score ≤ 100。

### 7.4 Bonus 功能（加分项，后续实现）

- 论文文件、代码仓库的上传与管理（文件管理）；
- 答辩视频录制链接存储（视频管理）；
- 登录加密、权限鉴权等安全措施（应用安全性）。

---

## 八、数据库范式分析

### 8.1 BCNF (Boyce-Codd Normal Form) 分析

 ** BCNF定义 ** ：对于每张表，所有非平凡函数依赖 X → Y 的左侧 X 必须是超键（主键或唯一键）。

 ** 逐表分析 ** ：

| 表名 | 主键 | 候选键 | BCNF合规性 | 说明 |
|------|------|--------|-----------|------|
| admin | admin_id | admin_id, account (UNIQUE) | ✅ 符合 | 所有函数依赖左侧都是超键 |
| teacher | teacher_id | teacher_id, email (UNIQUE) | ✅ 符合 | 所有函数依赖左侧都是超键 |
| student | student_id | student_id, email (UNIQUE) | ✅ 符合 | 所有函数依赖左侧都是超键 |
| topic | topic_id | topic_id | ✅ 符合 | teacher_id不是超键，但不存在teacher_id→其他属性的依赖 |
| application | app_id | app_id, (student_id, topic_id) (UNIQUE) | ✅ 符合 | 所有函数依赖左侧都是超键 |
| proposal | proposal_id | proposal_id, student_id (UNIQUE) | ✅ 符合 | 所有函数依赖左侧都是超键 |
| midterm_check | check_id | check_id | ✅ 符合 | 所有函数依赖左侧都是超键 |
| thesis | thesis_id | thesis_id, student_id (UNIQUE) | ✅ 符合 | 所有函数依赖左侧都是超键 |
| score | score_id | score_id, student_id (UNIQUE) | ⚠️ 轻微违反 | final_score可由supervisor_score, reviewer_score, defense_score计算 |
| defense_arrangement | arrangement_id | arrangement_id | ✅ 符合 | 所有函数依赖左侧都是超键 |
| student_defense | (student_id, arrangement_id) | (student_id, arrangement_id) | ✅ 符合 | 只有主键，无多余函数依赖 |
| teacher_defense | (teacher_id, arrangement_id) | (teacher_id, arrangement_id) | ✅ 符合 | 只有主键，无多余函数依赖 |

 ** BCNF结论 ** ：
-  ** 11/12张表完全符合BCNF ** 
- score表存在轻微违反：final_score是计算字段（final = supervisor×30% + reviewer×30% + defense×40%），存在函数依赖 `{supervisor_score, reviewer_score, defense_score} → final_score`，但左侧不是超键
-  ** 设计取舍 ** ：故意保留final_score字段以提高查询效率，通过应用层逻辑（Score.compute_final()方法）维护数据一致性

### 8.2 4NF (Fourth Normal Form) 分析

 ** 4NF定义 ** ：表必须符合BCNF，且不存在非平凡多值依赖。

 ** 多值依赖示例 ** ：
- 如果一个表同时存储"学生-电话号码"和"学生-兴趣爱好"两个独立的多值属性，会导致大量冗余行
- 例如：学生A有2个电话号码和3个兴趣爱好，需要6行记录

 ** 本设计分析结果 ** ：
- 所有实体属性都是 ** 单值属性 ** （学生只有一个姓名、一个专业、一个班级）
- 多值关系已通过 ** 关联表 ** 正确规范化：
  - `student_defense`表：消除学生与答辩安排之间的多值依赖
  - `teacher_defense`表：消除教师与答辩安排之间的多值依赖
- 不存在独立的多值属性对

 ** 4NF结论 ** ： ** 所有表都符合4NF ** 

### 8.3 范式优化建议

如果需要严格执行BCNF，可以考虑以下方案：

 ** 方案1：移除计算字段 ** 
- 移除score表中的final_score字段
- 每次查询时实时计算：`SELECT student_id, (supervisor_score*0.3 + reviewer_score*0.3 + defense_score*0.4) AS final_score FROM score`
-  ** 优点 ** ：完全符合BCNF
-  ** 缺点 ** ：每次查询都需要计算，影响性能

 ** 方案2：使用数据库触发器 ** 
- 保留final_score字段
- 使用触发器在supervisor_score、reviewer_score或defense_score更新时自动计算final_score
-  ** 优点 ** ：保持查询效率，自动维护数据一致性
-  ** 缺点 ** ：增加数据库复杂度

 ** 方案3：接受当前设计（推荐） ** 
- 保持当前设计，在应用层维护final_score
- 在Score模型中实现compute_final()方法
-  ** 优点 ** ：简单易实现，查询效率高
-  ** 缺点 ** ：轻微违反BCNF（但实际应用中可接受）

 ** 推荐方案 ** ： ** 方案3 ** ，因为在应用层维护final_score的性能开销很小，且显著提高了查询效率。

---

*文档版本：v1.2 | 日期：2026-05-19 | 作者：数据库课程设计小组*
