# 毕业设计管理系统 — 改进日志

---

## 2026-06-15

### 1. 选项卡排序优化

**问题**：学生端和教师端顶部导航栏顺序不合理，答辩安排在成绩查看之前。

**改动**：

| 文件 | 改动 |
|------|------|
| `frontend-react/src/pages/student/StudentPage.tsx` | TABS 数组交换 `defense` 和 `scores` 位置 |
| `frontend-react/src/pages/teacher/TeacherPage.tsx` | TABS 数组交换 `defense` 和 `scores` 位置 |

### 2. 修改密码功能

**问题**：学生/教师/管理员无法自行修改密码。

**改动**：

| 层 | 文件 | 改动 |
|------|------|------|
| 后端 | `backend/routes/auth.py` | 新增 `PUT /auth/password` |
| 前端 | `frontend-react/src/components/ChangePasswordDialog.tsx` | 新建修改密码弹窗 |
| 前端 | `frontend-react/src/components/layout/RoleLayout.tsx` | 顶栏增加"修改密码"按钮 |

---

## 2026-06-16

### 多角色功能完善

| 文件 | 改动类型 |
|------|---------|
| `backend/routes/auth.py` | 新增 `/auth/password`、`/auth/me` |
| `backend/routes/admin.py` | 扩展 stats、级联删除、toggle、cascade-preview |
| `backend/routes/defense.py` | 新增 `/defense/next-group` |
| `backend/routes/applications.py` | 新增重复申请拦截 |
| `backend/models.py` | student/teacher 加 `is_active` 字段 |
| `sql/schema.sql` | student/teacher 加 `is_active` 列 |
| `frontend-react/src/types/index.ts` | 新增 4 个接口 + 补字段 |
| `frontend-react/src/lib/api.ts` | 新增 6 个 API 函数 |
| `frontend-react/src/lib/auth.tsx` | 挂载时校验账号存活 |
| `frontend-react/src/pages/admin/Dashboard.tsx` | 重写数据大屏 |
| `frontend-react/src/pages/admin/UserManagement.tsx` | 停用/启用 + 级联预览 + 超管鉴权 |
| `frontend-react/src/pages/admin/DefenseArrangement.tsx` | 组号自动填充 |
| `frontend-react/src/pages/student/StudentPage.tsx` | 排序 + 论文成果 Tab |
| `frontend-react/src/pages/student/TopicSelection.tsx` | 重复申请限制 |
| `frontend-react/src/pages/student/ThesisResult.tsx` | 新建论文成果页 |
| `frontend-react/src/pages/teacher/TeacherPage.tsx` | 选项卡排序 |

---

## 2026-07-01 — 系统全面调优（Phase 1–4）

基于生产标准审查了数据库设计、后端安全与架构、前端可用性和用户功能完备性，共完成 **40+ 项改进**。详见 `demand.md`。

### Phase 1: SQL 数据库改进

#### 数据完整性修复
- `application` 表新增 `UNIQUE KEY uq_app_student_topic`
- `teacher.password_hash` 改为 `NOT NULL`

#### 性能优化 — 外键索引
- 新增 `idx_student_supervisor`、`idx_student_major`、`idx_student_class`
- 新增 `idx_application_student`、`idx_application_topic`、`idx_application_apply_time`
- 新增 `idx_thesis_reviewer`

#### 业务字段扩展
- `student`、`topic` 增加 `academic_year CHAR(9)`
- `topic.status` ENUM 增加 `'未通过'`
- `topic.type` 改为 ENUM
- `student.phone`、`teacher.phone` `CHAR(11)` → `VARCHAR(20)`
- `score` 增加评语三列
- `midterm_check` 增加 `file_path`
- `teacher_defense` 增加 `role ENUM('主席','委员','秘书')`
- `admin` 增加 `role ENUM('super_admin','admin')`

#### 新增表
- `operation_log` — 操作审计日志
- `notification` — 站内通知
- `deadline` — 阶段截止日期
- `grade_appeal` — 成绩申诉

### Phase 2: 后端安全与架构改进

#### 安全加固
- config.py 移除硬编码密码和 JWT 密钥默认值
- CORS 从 `"*"` 改为域名白名单
- 登录防枚举（统一错误信息）
- 密码强度提升（≥8位，大小写+数字）
- 文件上传增加魔术字节校验
- 新增 `GET /api/health` 健康检查

#### 并发修复
- 选题限额检查：`SELECT...FOR UPDATE` 行级锁
- 移除 `_next_admin_id()` TOCTOU 竞态
- 成绩创建 try/except 防重复

#### 审计日志
- `routes/__init__.py` 新增共享 `audit_log()` 函数
- 所有关键操作增加审计日志

#### 代码重构
- 所有路由模块统一使用 `routes` 包共享的 `_identity()` 等函数（消除 9 处重复）
- `is_super` 改用数据驱动的 `admin.role` 列
- 请求日志增加 `user=role:id`
- 异常详情不再泄露到客户端

#### 新增端点
- `PUT /api/admin/students/batch-reassign`
- `PUT /api/thesis/:id/resubmit`
- 分页：`list_students()`、`list_teachers()` 增加 `page`/`per_page`

### Phase 3: 前端可用性改进

- **sonner Toast**：全局 Toaster，所有操作反馈从内联 Alert → toast
- **ErrorBoundary**：渲染错误友好提示
- **暗色模式**：ThemeProvider + Sun/Moon 切换按钮
- **react-hook-form + zod**：LoginPage、ChangePasswordDialog 标准化表单
- **密码强度指示器**：5 段强度条
- **AlertDialog 确认**：删除/发布/拒绝操作前二次确认
- **表格分页**：学生/教师列表后端分页（20条/页）

### Phase 4: 用户功能扩展

- **站内通知系统**：选题/开题审核后自动推送，导航栏铃铛 30s 轮询
- **截止日期管理**：CRUD + 窗口检查 API
- **Excel 导出**：成绩汇总 / 学生列表（openpyxl）
- **成绩申诉**：学生提交 → 管理员处理 → 自动通知
- **教师工作量**：`GET /api/admin/teacher-workload`
- **操作日志查看**：`GET /api/admin/logs`

---

### 改动统计

| 维度 | Phase 1 | Phase 2 | Phase 3 | Phase 4 | 合计 |
|------|---------|---------|---------|---------|------|
| SQL 文件 | 1 | 0 | 0 | 0 | **1** |
| 后端文件修改 | 1 | 12 | 0 | 4 | **17** |
| 后端文件新建 | 0 | 0 | 0 | 4 | **4** |
| 前端文件修改 | 0 | 0 | 8 | 3 | **11** |
| 前端文件新建 | 0 | 0 | 0 | 1 | **1** |
| 配置/文档 | 0 | 1 | 0 | 2 | **3** |
| 新增数据表 | 4 | 0 | 0 | 0 | **4** |
| 新增 API 端点 | — | 4 | — | 12 | **16** |

---

## 2026-07-03 — 答辩委员独立打分机制

### 新增 defense_score_detail 表与委员独立评分

答辩评分从"一人打一个总分"升级为"答辩组每位委员独立打分、系统自动取平均"。

| 层 | 文件 | 改动 |
|------|------|------|
| SQL | `schema.sql` | 新增 `defense_score_detail` 表（19→20 表），字段：detail_id, arrangement_id, teacher_id, student_id, score(0-100 CHECK), comment, created_at, updated_at；UNIQUE(arrangement_id, teacher_id, student_id) |
| SQL | `sample_data.sql` | 新增 13 条评分明细（覆盖全评/部分评/未评三种场景）；新增第 4 答辩组供李明测试空白打分 |
| 后端 | `models.py` | 新增 `DefenseScoreDetail` ORM 模型；`Score` 新增 `defense_details` relationship + `compute_defense_avg()` 方法；修正 `primaryjoin` 缺少 `foreign()` 注解导致的 FK 关联错误；修正 `back_populates` 名称不匹配；补上 `teacher_defense` 表漏定义的 `role` 列 |
| 后端 | `scores.py` | 新增 `POST /scores/:sid/defense/detail`（委员独立打分）、`GET /scores/:sid/defense/details`、`GET /scores/defense/grouped`（按答辩安排分组返回委员会 + 学生 + 评分明细）；后端强制校验教师只能提交自己的评分 |
| 前端 | `api.ts` | 新增 `submitDefenseDetail()`、`getDefenseDetails()`、`getDefenseGrouped()` |
| 前端 | `types/index.ts` | 新增 `DefenseScoreDetail`、`DefenseScoreInfo`、`DefenseGroupedArrangement` 等类型 |
| 前端 | `ScoreEntry.tsx` | 答辩 Tab 重构为 `DefenseArrangementCard` 组件，按答辩安排分组展示；每位委员独立输入框 + 实时平均分；当前教师可编辑（标注"我"），其他委员只读；提交后不可修改 |
| 前端 | `ScoresTab.tsx` | 学生端新增答辩委员评分明细展示面板 |
| 前端 | `ScoreManagement.tsx` | 管理员端每个学生卡片新增"答辩明细"折叠面板 |

### defense_score BCNF 重构

`defense_score`（委员评分均值）依赖 `student_id` → `AVG(defense_score_detail.score)`，而 `student_id` 已决定 `score` 表所有其他非主属性，故该列为冗余列，违反 BCNF。将其从表列移除，改为在 `score_view` 中通过子查询实时计算。

| 文件 | 改动 |
|------|------|
| `schema.sql` | `score` 表移除 `defense_score` 列及 `chk_defense` 约束；`score_view` 的 `defense_score` 改为 `(SELECT AVG(dsd.score) FROM defense_score_detail dsd WHERE dsd.student_id = s.student_id)` |
| `models.py` | 移除 `Score.defense_score` Column，改为 `defense_score()` 方法实时查询；`get_final_score()`、`is_complete`、`to_dict()` 同步适配 |
| `scores.py` | 移除 `_recalc_defense_score()`；`grouped` 端点从 detail_map 实时计算均值（修复了总分不显示的 bug）；`update_score` 拒绝直接写 defense_score |
| `admin.py` | scored 统计改为子查询 `Score.student_id.in_(SELECT DISTINCT student_id FROM defense_score_detail)` |
| `exports.py` | `s.defense_score` → `s.defense_score()` |
| `sample_data.sql` | 所有 score INSERT 移除 defense_score 值 |

### report.tex 同步更新（15 处修改）

- ER 图新增 `DefenseScoreDetail` 节点 + 三条关系连线
- 表清单 18→19 表
- BCNF 章节重写为三阶段演进过程（初始→引入 detail 表→移除冗余列）
- API 清单 85→87（新增 defense/detail POST/GET、defense/grouped GET）
- 教师功能需求 7→8 项
- 附录 DDL、数据完整性约束、文件清单等同步更新

### 改动统计

| 维度 | 数量 |
|------|------|
| 新增数据表 | 1 |
| 新增 API 端点 | 3 |
| 后端文件修改 | 5 |
| 前端文件修改 | 6 |
| SQL 文件修改 | 2 |
| 文档修改 | 1（report.tex） |

---
 
*最后更新：2026-07-03*
