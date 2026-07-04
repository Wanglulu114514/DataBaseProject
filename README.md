# 毕业设计管理系统

数据库系统概论课程项目。基于 Flask + React 的毕业设计全流程管理平台，覆盖课题发布、双向选题、开题审核、中期检查、论文提交与评阅、答辩安排和成绩评定的完整生命周期。

## 技术栈

| 层 | 技术 |
|------|------|
| 后端 | Python 3.13 + Flask 3 + SQLAlchemy 2 |
| 前端 | React 19 + TypeScript + Vite 7 + Tailwind CSS |
| UI 组件 | shadcn/ui (Radix Primitives) |
| 数据库 | MySQL 8 + InnoDB + utf8mb4 |
| 认证 | JWT (Flask-JWT-Extended) |
| 测试 | pytest + requests |

## 目录结构

```
├── sql/
│   ├── schema.sql             # 建表脚本（19 表 + 1 视图 + 16 触发器 + 13 索引）
│   ├── sample_data.sql        # 示例数据（4 答辩组，15 课题，28 学生）
│   └── drop.sql               # 删表脚本
├── backend/
│   ├── app.py                 # Flask 入口（应用工厂 + 中间件 + 请求钩子）
│   ├── config.py              # 数据库 / JWT / 连接池 / 限流 / 文件上传配置
│   ├── models.py              # ORM 模型（19 个类 + to_dict() + defense_score()）
│   └── routes/                # 14 个蓝图，87 个 API 接口
│       ├── auth.py            # 登录 / 激活 / 密码修改
│       ├── admin.py           # 用户管理 / 批量导入 / 统计 / 进度 / 日志
│       ├── topics.py          # 课题 CRUD + 管理员审批
│       ├── applications.py    # 选题申请 + 教师审核（行级锁）
│       ├── proposals.py       # 开题报告（文件上传 + 审核批注）
│       ├── midterm.py         # 中期检查
│       ├── thesis.py          # 论文提交 + 评阅教师分配
│       ├── scores.py          # 成绩录入 + 委员独立答辩打分
│       ├── defense.py         # 答辩安排 + 随机抽签 + 组号计算
│       ├── notifications.py   # 站内通知
│       ├── deadlines.py       # 截止日期
│       ├── exports.py         # Excel 导出
│       ├── appeals.py         # 成绩申诉
│       └── misc.py            # 专业 / 班级 / 教师字典
├── frontend-react/
│   └── src/
│       ├── lib/               # api.ts / auth.tsx / hooks.ts
│       ├── components/        # RoleLayout / NotificationBell / ImportDialog 等
│       ├── pages/
│       │   ├── student/       # 9 个 Tab 组件
│       │   ├── teacher/       # 9 个 Tab 组件
│       │   └── admin/         # 13 个 Tab 组件
│       └── types/             # TypeScript 类型定义
├── tests/
│   ├── conftest.py            # 共享夹具与工具函数
│   ├── test_security.py       # 安全性测试（16 用例）
│   ├── test_concurrency.py    # 并发测试（4 用例）
│   ├── test_load.py           # 负载测试（8 用例）
│   └── run_all.py             # 一键运行
├── report.tex                 # 实验报告（LaTeX 源码）
├── requirements.txt           # Python 依赖
└── README.md
```

## 快速启动

### 1. 数据库

```bash
mysql -u root -p < sql/schema.sql
mysql -u root -p < sql/sample_data.sql   # 可选：导入示例数据
```

### 2. 后端

首先打开`config.py`，配置`MYSQL_USER`和`MYSQL_PASSWORD`

配置完成后，执行：

```bash
cd backend
pip install -r ../requirements.txt
python app.py
```

启动于 `http://localhost:5000`。

### 3. 前端

```bash
cd frontend-react
npm install
npm run dev
```

启动于 `http://localhost:5173`，开发服务器自动代理 `/api` 请求到后端。

### 4. 运行测试

```bash
cd tests
pip install pytest requests
python run_all.py
```

或分模块运行：`pytest test_security.py -v` / `pytest test_concurrency.py -v` / `pytest test_load.py -v`。

## 环境变量

后端通过 `python-dotenv` 读取项目根目录下的 `.env` 文件，所有敏感配置均通过环境变量管理，不硬编码在代码中。

### 配置步骤

1. 在项目根目录创建 `.env` 文件（可直接复制模板）：
   ```bash
   cp .env.example .env
   ```
2. 编辑 `.env`，填入你的 MySQL 密码：
   ```
   MYSQL_PASSWORD=你的密码
   ```
3. 可选：固定 `JWT_SECRET_KEY` 以避免每次重启后令牌失效。

> **注意**：`.env` 文件已加入 `.gitignore`，不会被提交到版本库。

### 变量说明

| 变量 | 说明 | 默认值 |
|------|------|--------|
| `MYSQL_HOST` | MySQL 主机 | localhost |
| `MYSQL_PORT` | MySQL 端口 | 3306 |
| `MYSQL_USER` | MySQL 用户 | root |
| `MYSQL_PASSWORD` | MySQL 密码 | —（**必须设置**）|
| `MYSQL_DB` | 数据库名 | graduation_mgmt |
| `JWT_SECRET_KEY` | JWT 签名密钥 | 未设置时自动生成随机密钥 |
| `CORS_ORIGINS` | 允许的前端源 | http://localhost:5173,http://localhost:3000 |

## 预置账号

| 角色 | 账号 | 密码 | 说明 |
|------|------|------|------|
| 超管 | admin | admin123 | 系统初始化写入，不可删除 |
| 教师 | T2024001 | admin123 | 示例数据中的教师 |
| 学生 | 202401001001 | admin123 | 示例数据中的学生，已激活 |

## 数据库

19 张表 + 1 个计算视图，符合 BCNF。DDL 见 `sql/schema.sql`，ER 图见 `report.tex` 第一章。

| 模块 | 表 |
|------|-----|
| 用户与权限 | admin, teacher, student, major, class_info |
| 毕设流程 | topic, application, proposal, midterm_check, thesis, score, defense_arrangement, student_defense, teacher_defense, defense_score_detail |
| 系统辅助 | notification, deadline, grade_appeal, operation_log |
| 视图 | score_view（子查询实时计算答辩均分、加权总分和等级）|

## 测试结果（28 用例）

| 维度 | 通过/总数 | 说明 |
|------|-----------|------|
| 安全性 | 16/16 | SQL 注入（8 种 payload 全拦截）、认证越权、输入校验、畸形请求 |
| 并发 | 4/4 | 重复申请拦截、FOR UPDATE 行级锁、读写并发、分页一致性 |
| 负载 | 3/8 | 速率限制正常；5 个超时受限于 Flask 开发服务器单进程，生产用 gunicorn 可解决 |
