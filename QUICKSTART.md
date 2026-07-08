# 快速启动指南

本文档说明从零开始启动本项目的完整流程，包括数据库建表、环境变量配置、前后端首次启动。

---

## 前置条件

| 依赖 | 版本要求 | 检查方式 |
|------|----------|----------|
| MySQL | 8.x | `mysql --version` |
| Python | 3.10+ | `python --version` |
| Node.js | 18+ | `node --version` |
| npm | 9+ | `npm --version` |

---

## 第一步：环境变量配置

项目根目录下有 `.env.example` 模板文件，**复制一份并填入你的实际配置**：

```bash
# 在项目根目录执行
cp .env.example .env
```

然后编辑 `.env` 文件，至少需要修改以下两项：

```ini
# .env
MYSQL_PASSWORD=你的MySQL密码        # ← 必填
JWT_SECRET_KEY=                    # ← 可选留空，后端会自动生成随机密钥
```

> `.env` 已在 `.gitignore` 中，不会被提交到 Git。

### 完整变量参考

| 变量 | 说明 | 默认值 |
|------|------|--------|
| `MYSQL_HOST` | MySQL 主机地址 | `localhost` |
| `MYSQL_PORT` | MySQL 端口 | `3306` |
| `MYSQL_USER` | MySQL 用户名 | `root` |
| `MYSQL_PASSWORD` | MySQL 密码 | —（**必须设置**）|
| `MYSQL_DB` | 数据库名 | `graduation_mgmt` |
| `JWT_SECRET_KEY` | JWT 签名密钥 | 未设置则每次启动随机生成 |
| `CORS_ORIGINS` | 允许的前端源 | `http://localhost:5173` |

---

## 第二步：建表（导入 SQL 脚本）

确保 MySQL 服务已启动，然后在项目根目录执行：

```bash
# 1. 建表（19 张表 + 1 视图 + 触发器 + 索引）
mysql -u root -p < sql/schema.sql

# 2.（可选）导入示例数据
mysql -u root -p < sql/sample_data.sql
```

`schema.sql` 会自动创建 `graduation_mgmt` 数据库，无需手动 `CREATE DATABASE`。

> 如果提示 `Unknown column` 或 `Incorrect datetime value`，请检查 MySQL 版本是否为 8.x。5.7 版本不支持部分 DATETIME 默认值语法。

### 删除 / 重建数据库

如需清空重来：

```bash
mysql -u root -p < sql/drop.sql          # 删除所有表
mysql -u root -p < sql/schema.sql        # 重新建表
```

---

## 第三步：启动后端（Flask）

```bash
# 1. 进入后端目录
cd backend

# 2. 安装 Python 依赖（仅首次）
pip install -r ../requirements.txt

# 3. 启动开发服务器
python app.py
```

启动成功后输出类似：

```
 * Running on http://127.0.0.1:5000
```

后端 API 运行在 **`http://localhost:5000`**。

> **Windows 用户注意**：如果 `pip install` 报错找不到 `mysqlclient`，不用担心——本项目使用纯 Python 的 `PyMySQL` 驱动，无需编译 C 扩展。

---

## 第四步：启动前端（React + Vite）

```bash
# 打开一个新终端窗口，进入前端目录
cd frontend-react

# 1. 安装 npm 依赖（仅首次，可能需要 2-5 分钟）
npm install

# 2. 启动开发服务器
npm run dev
```

启动成功后输出类似：

```
  VITE v7.x  ready in xxx ms

  ➜  Local:   http://localhost:5173/
```

前端运行在 **`http://localhost:5173`**。Vite 开发服务器已配置代理，`/api` 请求会自动转发到后端 `http://localhost:5000`，无需额外配置。

---

## 第五步：验证

在浏览器打开 **`http://localhost:5173`**，使用以下预置账号登录：

| 角色 | 账号 | 密码 |
|------|------|------|
| 超管 | `admin` | `admin123` |
| 教师 | `T2024001` | `admin123` |
| 学生 | `202401001001` | `admin123` |

> 超管账号由 `schema.sql` 初始化写入，不可删除。教师和学生账号来自 `sample_data.sql`。

---

## 常见问题

### Q: 后端启动报 `ModuleNotFoundError: No module named 'flask'`

A: 未安装依赖，执行 `pip install -r requirements.txt`。如果使用了虚拟环境，请先激活。

### Q: 后端报 `Can't connect to MySQL server`

A: MySQL 服务未启动，或 `.env` 中的 `MYSQL_HOST` / `MYSQL_PASSWORD` 配置不正确。

### Q: 后端报 `Unknown database 'graduation_mgmt'`

A: 未执行建表脚本，请先执行第二步的 `mysql -u root -p < sql/schema.sql`。

### Q: 前端报 `npm: command not found`

A: 未安装 Node.js，请从 [nodejs.org](https://nodejs.org/) 下载安装 LTS 版本。

### Q: 前端页面能打开但 API 请求 404

A: 确认后端已启动在 `http://localhost:5000`。前端 Vite 代理仅转发 `/api` 路径，后端未启动会导致代理失败。

### Q: `node_modules` 需要提交到 Git 吗？

A: **不需要。** 运行 `npm install` 即可根据 `package.json` 和 `package-lock.json` 完整还原。建议确认 `.gitignore` 中包含 `node_modules/` 一行（当前尚未加入，可手动添加）。

---

## 一键启动回顾

```bash
# ═══════════════════════════════════════════════════
#  初次使用：按顺序执行以下 6 条命令即可启动整个项目
# ═══════════════════════════════════════════════════

# 1. 配置环境变量
cp .env.example .env
#    → 编辑 .env，填入 MYSQL_PASSWORD

# 2. 建表
mysql -u root -p < sql/schema.sql

# 3.（可选）导入示例数据
mysql -u root -p < sql/sample_data.sql

# 4. 后端：安装依赖并启动
cd backend
pip install -r ../requirements.txt
python app.py

# 5. 前端：新开终端，安装依赖并启动
cd frontend-react
npm install
npm run dev

# 6. 浏览器访问 http://localhost:5173
```
