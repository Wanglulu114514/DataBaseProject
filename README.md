# 毕业设计管理系统

基于 Flask + React 的毕业设计全流程管理系统，覆盖从课题发布、选题、开题、中期检查、论文提交、答辩安排到成绩管理的完整生命周期。

## 技术栈

| 层 | 技术 |
|------|------|
| 后端 | Python 3.13 + Flask 3 + SQLAlchemy 2 |
| 前端 | React 19 + TypeScript + Vite 7 + Tailwind CSS |
| UI 组件 | shadcn/ui (Radix Primitives) |
| 数据库 | MySQL 8.x (utf8mb4) |
| 认证 | JWT (Flask-JWT-Extended) |

## 目录结构

```
├── backend/                  # Flask 后端
│   ├── app.py               # 应用入口
│   ├── config.py            # 配置文件
│   ├── models.py            # SQLAlchemy ORM 模型（18 张表/视图）
│   └── routes/              # API 路由（14 个蓝图）
│       ├── auth.py          # 登录 / 激活 / 密码
│       ├── admin.py         # 管理员（用户/专业/班级/统计/日志）
│       ├── topics.py        # 课题管理
│       ├── applications.py  # 选题申请
│       ├── proposals.py     # 开题报告
│       ├── midterm.py       # 中期检查
│       ├── thesis.py        # 论文成果
│       ├── scores.py        # 成绩管理
│       ├── defense.py       # 答辩安排
│       ├── notifications.py # 站内通知
│       ├── deadlines.py     # 截止日期
│       ├── exports.py       # Excel 导出
│       ├── appeals.py       # 成绩申诉
│       └── misc.py          # 专业/班级查询
├── frontend-react/           # React 前端
│   └── src/
│       ├── lib/             # API 客户端 / Auth 上下文 / Hooks
│       ├── components/      # 共享组件（RoleLayout / NotificationBell 等）
│       ├── pages/           # 页面组件
│       │   ├── student/     # 学生端（8 个 Tab）
│       │   ├── teacher/     # 教师端（7 个 Tab）
│       │   └── admin/       # 管理员端（9 个 Tab）
│       └── types/           # TypeScript 类型定义
├── sql/                      # 数据库脚本
│   ├── schema.sql           # 建表脚本（含视图 + 索引）
│   ├── drop.sql             # 删表脚本
│   └── sample_data.sql      # 示例数据
├── docs/                     # 项目文档
├── logs/                     # 应用日志
├── uploads/                  # 文件上传目录
├── demand.md                 # 生产标准改进需求分析
├── CHANGELOG.md              # 改进日志
├── ACCEPTANCE.md             # 验收标准
├── CODE_GUIDE.md             # 代码指南
├── 开发人员手册.md            # 开发人员手册
└── requirements.txt          # Python 依赖
```

## 快速启动

### 1. 数据库
```bash
mysql -u root -p < sql/schema.sql
# 可选：导入示例数据
mysql -u root -p < sql/sample_data.sql
```

### 2. 后端
```bash
cd backend
pip install -r ../requirements.txt
python app.py
# 启动于 http://localhost:5000
```

### 3. 前端
```bash
cd frontend-react
npm install
npm run dev
# 启动于 http://localhost:5173
```

### 环境变量
| 变量 | 说明 | 默认值 |
|------|------|--------|
| `MYSQL_HOST` | MySQL 主机 | localhost |
| `MYSQL_PORT` | MySQL 端口 | 3306 |
| `MYSQL_USER` | MySQL 用户 | root |
| `MYSQL_PASSWORD` | MySQL 密码 | **生产环境必须设置** |
| `MYSQL_DB` | 数据库名 | graduation_mgmt |
| `JWT_SECRET_KEY` | JWT 签名密钥 | **自动生成随机密钥（不持久）** |
| `CORS_ORIGINS` | 允许的前端源 | http://localhost:5173,http://localhost:3000 |

## 三种角色

| 角色 | 初始账号 | 密码 |
|------|---------|------|
| 系统管理员 | admin | admin123 |
| 教师 | 由管理员创建 | — |
| 学生 | 由管理员预创建，学生凭激活码激活 | — |

## 核心业务流程

```
教师发布课题 → 管理员审核 → 学生选题申请 → 教师审批
→ 学生上传开题报告 → 教师审核开题
→ 教师中期检查
→ 学生提交论文 → 分配评阅教师
→ 管理员安排答辩 → 答辩委员评分
→ 指导教师评分 + 评阅教师评分 + 答辩评分 → 自动计算最终成绩
```

## 数据模型

14 张实体表 + 4 张系统表 + 1 个计算视图，符合 BCNF/4NF 范式。

- **实体**：admin, teacher, student, topic, major, class_info
- **关系**：application (M:N 学生-课题), student_defense, teacher_defense
- **流程**：proposal, midterm_check, thesis, score
- **系统**：operation_log, notification, deadline, grade_appeal
- **视图**：score_view（自动计算 final_score 和 grade）
