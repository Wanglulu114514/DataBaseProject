# CODE_GUIDE.md — 代码导读

## 后端架构

### 入口：`backend/app.py`
- `create_app()` 工厂函数创建 Flask 应用
- 注册 14 个 Blueprint，全部挂载在 `/api` 前缀下
- 请求日志钩子（含 JWT 用户身份提取）
- 全局 JSON 异常处理
- `/api/health` 健康检查

### 配置：`backend/config.py`
- 所有配置从环境变量读取（带开发回退）
- `validate()` 启动时校验弱密码，自动生成 JWT 密钥

### 数据模型：`backend/models.py`
- 18 个 ORM 模型（SQLAlchemy），与 `sql/schema.sql` 一一对应
- `to_dict()` 方法统一序列化输出
- `Score` 模型的 `get_final_score()` / `get_grade()` 计算派生值（BCNF 合规）
- `student_defense` / `teacher_defense` 为 `db.Table`（M:N 关联）

### 路由层：`backend/routes/`
- **`__init__.py`** — 共享工具：`_identity()`（JWT 解析）、`_require_role()`、`_require_super_admin()`、`audit_log()`
- **`auth.py`** — 登录/激活/密码/个人信息。统一错误信息防枚举
- **`admin.py`** — 最大文件（~1200行）。用户 CRUD、统计报表、进度总览、专业班级、教师工作量、操作日志
- **`applications.py`** — 选题申请。限额检查使用 `SELECT...FOR UPDATE`
- **`topics.py`** — 课题 CRUD。管理员审核改变状态
- **`proposals.py`** — 开题报告上传/审核。魔术字节文件校验
- **`midterm.py`** — 中期检查 CRUD。支持文件附件
- **`thesis.py`** — 论文上传/评阅/重提交。自动分配评阅教师
- **`scores.py`** — 成绩录入。角色区分导师/评阅人/答辩委员
- **`defense.py`** — 答辩安排。随机抽签、时间冲突检测
- **`notifications.py`** — 站内通知 API + `send_notification()` 工具函数
- **`deadlines.py`** — 截止日期 CRUD + 窗口检查
- **`exports.py`** — Excel 导出（成绩/学生）
- **`appeals.py`** — 成绩申诉提交/处理
- **`misc.py`** — 专业/班级只读查询

## 前端架构

### 入口流程
```
main.tsx → App.tsx
  ├── ThemeProvider（暗色模式）
  ├── ErrorBoundary（渲染错误捕获）
  ├── AuthProvider（认证上下文）
  │   └── useAuth(): { user, login, logout }
  └── Toaster（全局 toast 通知）
```

### 路由（基于状态）
```
AppRouter:
  !user → LoginPage
  role=student → StudentPage（8 Tab）
  role=teacher → TeacherPage（7 Tab）
  role=admin   → AdminPage（9 Tab）
```

### 核心库文件
- **`lib/api.ts`** — 所有 API 调用（~500行）。`_req<T>()` 通用请求、`ApiError` 类
- **`lib/auth.tsx`** — AuthContext + AuthProvider。token 存 sessionStorage
- **`lib/hooks.ts`** — `useData<T>()`（数据获取+缓存）、`useKeepAlive()`（Tab 状态保持）
- **`lib/utils.ts`** — 工具函数（cn 等）

### 组件结构
- **`components/layout/RoleLayout.tsx`** — 角色布局：顶栏（用户信息+修改密码+通知铃铛+暗色切换+退出）+ Tab 导航 + 内容区
- **`components/NotificationBell.tsx`** — 通知铃铛（30s 轮询、Popover 列表）
- **`components/ChangePasswordDialog.tsx`** — 修改密码弹窗（react-hook-form+zod）
- **`components/ProfileTab.tsx`** — 个人信息编辑
- **`components/DefenseView.tsx`** — 答辩安排查看
- **`components/ui/`** — shadcn/ui 组件库（~50个组件）

### 关键模式
- **表单验证**：react-hook-form + zod（LoginPage、ChangePasswordDialog）
- **Toast 通知**：sonner（替代内联 Alert）
- **确认对话框**：AlertDialog（替代浏览器 confirm()）
- **分页**：后端 page/per_page + 前端上一页/下一页控件
- **Tab 保活**：useKeepAlive hook（CSS hidden，避免重复挂载）

## 数据库

### 关键设计决策
- `score_view` 视图：派生 `final_score` 和 `grade`，避免 BCNF 违规
- `application` UNIQUE(student_id, topic_id)：防重复申请
- `teacher_defense.role` ENUM('主席','委员','秘书')：答辩委员会角色
- 所有外键有合适的 ON DELETE 语义（CASCADE / SET NULL / RESTRICT）
- 7 个高频连接列有显式索引

### 评分公式
```
final_score = supervisor_score × 0.3 + reviewer_score × 0.3 + defense_score × 0.4
grade:
  ≥90 → 优秀  ≥80 → 良好  ≥70 → 中等  ≥60 → 及格  <60 → 不及格
```
