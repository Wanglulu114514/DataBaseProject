# 毕业设计管理系统

基于 Flask + React 的毕业设计全流程管理系统，覆盖课题发布、双向选题、开题审核、中期检查、论文提交与评阅、答辩安排到成绩评定的完整生命周期。

## 技术栈

| 层 | 技术 |
|------|------|
| 后端 | Python 3.13 + Flask 3 + SQLAlchemy 2 |
| 前端 | React 19 + TypeScript + Vite 7 + Tailwind CSS |
| UI 组件 | shadcn/ui (Radix Primitives) |
| 数据库 | MySQL 8.x + InnoDB + utf8mb4 |
| 认证 | JWT (Flask-JWT-Extended) |

## 目录结构

```
├── sql/                       # 数据库脚本
│   ├── schema.sql             # 建表（19 表 + 1 视图 + 触发器 + 索引）
│   └── sample_data.sql        # 示例数据
├── backend/                   # Flask 后端
│   ├── app.py                 # 应用入口（工厂模式）
│   ├── config.py              # 配置文件
│   ├── models.py              # ORM 模型（19 个类）
│   └── routes/                # API 路由（14 个蓝图，87 个接口）
├── frontend-react/            # React 前端
│   └── src/
│       ├── lib/               # API 客户端 / AuthContext / Hooks
│       ├── components/        # 共享组件
│       ├── pages/             # 页面（学生 9 Tab / 教师 9 Tab / 管理员 13 Tab）
│       └── types/             # TypeScript 类型
├── report.tex                 # 实验报告（LaTeX）
├── requirements.txt           # Python 依赖
└── README.md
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
| `MYSQL_PASSWORD` | MySQL 密码 | 生产环境必须设置 |
| `MYSQL_DB` | 数据库名 | graduation_mgmt |
| `JWT_SECRET_KEY` | JWT 签名密钥 | 生产环境必须设置 |
| `CORS_ORIGINS` | 允许的前端源 | http://localhost:5173,http://localhost:3000 |

## 三种角色

| 角色 | 初始账号 | 说明 |
|------|---------|------|
| 系统管理员 | admin / admin123 | 预置超管，不可删除 |
| 教师 | 由管理员创建 | 8 位工号 |
| 学生 | 由管理员预创建 | 12 位学号，凭激活码激活 |

## 数据库设计

19 张表 + 1 个计算视图，符合 BCNF/4NF。完整 DDL 见 `sql/schema.sql`，ER 图与关系推导见 `report.tex` 第一章。

- **用户与权限**：admin, teacher, student, major, class_info
- **毕设流程**：topic, application, proposal, midterm_check, thesis, score, defense_arrangement, student_defense, teacher_defense, defense_score_detail
- **系统辅助**：notification, deadline, grade_appeal, operation_log
- **计算视图**：score_view（实时计算答辩平均分、最终成绩和等级）
