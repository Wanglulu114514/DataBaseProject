// lib/api.ts — Flask 后端 API 客户端
import type {
  Student, Teacher, Admin, Topic, Application,
  Proposal, MidtermCheck, Thesis, Score, Defense,
  Stats, StatsDetail, StudentProgress, TeacherCascadePreview,
  Major, ClassInfo,
} from "@/types";

const BASE_URL = "/api";  // Vite 代理 /api → localhost:5000
const TIMEOUT_MS = 10_000;

// ── token 管理 ────────────────────────────────────────
// 使用 sessionStorage（Tab 级别隔离），避免多标签页用户串味

let _token: string | null = sessionStorage.getItem("token");

export function setToken(t: string | null) {
  _token = t;
  if (t) sessionStorage.setItem("token", t);
  else sessionStorage.removeItem("token");
}

export function getToken() {
  return _token;
}

// ── 通用请求 ──────────────────────────────────────────

async function _req<T>(
  method: string, path: string,
  body?: unknown, isForm?: boolean
): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);

  const headers: Record<string, string> = {};
  if (_token) headers["Authorization"] = `Bearer ${_token}`;
  if (!isForm) headers["Content-Type"] = "application/json";

  try {
    const res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: isForm ? (body as FormData) : body ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
    });
    const data = await res.json();
    if (!res.ok) throw new ApiError(data.msg || `${res.status}`, res.status);
    return data as T;
  } finally {
    clearTimeout(timer);
  }
}

export class ApiError extends Error {
  status: number;
  constructor(msg: string, status: number) {
    super(msg);
    this.status = status;
    this.name = "ApiError";
  }
}

// ── 认证 ──────────────────────────────────────────────

export async function loginApi(role: string, account: string, password: string) {
  // 后端返回字段：access_token, role, id, name, is_super
  return _req<{ access_token: string; token?: string; role: string; id: string; uid?: string; name: string; is_super?: boolean }>(
    "POST", "/auth/login", { role, account, password }
  );
}

/**  校验当前 JWT 对应的账号是否仍存在（页面刷新时调用） */
export async function checkMe() {
  return _req<{ ok: boolean; role: string; id: string; name: string }>(
    "GET", "/auth/me"
  );
}

export async function activateApi(
  student_id: string, activation_code: string, password: string,
  name?: string, email?: string, phone?: string
) {
  return _req<{
    msg: string; name: string;
    access_token: string; role: string; id: string;
  }>(
    "POST", "/auth/activate/student",
    { student_id, activation_code, password, name, email, phone }
  );
}

/**  修改当前登录用户的密码 */
export async function changePassword(oldPassword: string, newPassword: string) {
  return _req<{ msg: string }>(
    "PUT", "/auth/password",
    { old_password: oldPassword, new_password: newPassword }
  );
}

/**  获取当前登录用户的完整个人资料 */
export async function getMyProfile() {
  return _req<any>("GET", "/auth/me/profile");
}

/**  更新当前登录用户的个人信息 */
export async function updateMyProfile(data: Record<string, string | null>) {
  return _req<{ msg: string; profile: any }>("PUT", "/auth/me/profile", data);
}

// ── 课题 ──────────────────────────────────────────────

export async function getTopics(status = "已发布", page = 1, per_page = 50) {
  // 后端返回分页结构 { total, page, data }，前端只需要 data 数组
  const res = await _req<{ total: number; page: number; data: Topic[] }>(
    "GET", `/topics?status=${status}&page=${page}&per_page=${per_page}`
  );
  return res.data;
}

export async function createTopic(data: Partial<Topic>) {
  return _req<{ msg: string }>("POST", "/topics", data);
}

export async function updateTopic(topic_id: number, data: Partial<Topic>) {
  return _req<{ msg: string }>("PUT", `/topics/${topic_id}`, data);
}

export async function deleteTopic(topic_id: number) {
  return _req<{ msg: string }>("DELETE", `/topics/${topic_id}`);
}

// ── 申请 ──────────────────────────────────────────────

export async function getApplications() {
  return _req<Application[]>("GET", "/applications");
}

export async function applyTopic(topic_id: number) {
  return _req<{ msg: string }>("POST", "/applications", { topic_id });
}

export async function reviewApplication(app_id: number, status: string, reason = "") {
  return _req<{ msg: string }>("PUT", `/applications/${app_id}`, { status, reason });
}

// ── 开题报告 ──────────────────────────────────────────

export async function getProposals() {
  return _req<Proposal[]>("GET", "/proposals");
}

export async function uploadProposal(file: File) {
  const fd = new FormData();
  fd.append("file", file);
  return _req<{ msg: string }>("POST", "/proposals", fd, true);
}

export async function reviewProposal(proposal_id: number, status: string, comment = "") {
  return _req<{ msg: string }>("PUT", `/proposals/${proposal_id}`, { status, comment });
}

/** 
 * 下载开题报告文件（触发浏览器下载）
 * 通过带 Authorization 头的 fetch 获取 Blob，再用 <a> 标签触发下载
 */
export async function downloadProposal(proposal_id: number, filename?: string) {
  const headers: Record<string, string> = {};
  if (_token) headers["Authorization"] = `Bearer ${_token}`;

  const res = await fetch(`${BASE_URL}/proposals/${proposal_id}/download`, { headers });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new ApiError((data as { msg?: string }).msg || `${res.status}`, res.status);
  }
  const blob = await res.blob();
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement("a");
  a.href     = url;
  a.download = filename ?? `开题报告_${proposal_id}.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ── 中期检查 ──────────────────────────────────────────

export async function getMidterm() {
  return _req<MidtermCheck[]>("GET", "/midterm");
}

export async function createMidterm(data: Partial<MidtermCheck>) {
  return _req<{ msg: string }>("POST", "/midterm", data);
}

export async function searchMidtermStudents(q: string) {
  return _req<{ student_id: string; name: string; major_name: string | null; class_name: string | null }[]>(
    "GET", `/midterm/students/search?q=${encodeURIComponent(q)}`
  );
}

// ── 论文 ──────────────────────────────────────────────

export async function getThesis() {
  return _req<Thesis[]>("GET", "/thesis");
}

export async function uploadThesis(file: File, repo_url = "", abstract = "") {
  const fd = new FormData();
  fd.append("file", file);
  fd.append("repo_url", repo_url);
  fd.append("abstract", abstract);
  return _req<{ msg: string }>("POST", "/thesis", fd, true);
}

export async function assignThesisReviewer(thesis_id: number, reviewer_id: string) {
  return _req<{ msg: string }>("PUT", `/thesis/${thesis_id}/assign_reviewer`, { reviewer_id });
}

export async function autoAssignReviewers() {
  return _req<{
    msg: string;
    assigned: { thesis_id: number; student_id: string; student_name: string; reviewer_id: string; reviewer_name: string; reviewer_review_count: number }[];
    errors: string[];
  }>("POST", "/thesis/auto-assign-reviewers");
}

export async function downloadThesis(thesis_id: number, filename?: string) {
  const headers: Record<string, string> = {};
  if (_token) headers["Authorization"] = `Bearer ${_token}`;

  const res = await fetch(`${BASE_URL}/thesis/${thesis_id}/download`, { headers });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new ApiError((data as { msg?: string }).msg || `${res.status}`, res.status);
  }
  const blob = await res.blob();
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement("a");
  a.href     = url;
  a.download = filename ?? `论文_${thesis_id}.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ── 成绩 ──────────────────────────────────────────────

export async function getScores(filter?: string) {
  const q = filter ? `?filter=${filter}` : "";
  return _req<Score[]>("GET", `/scores${q}`);
}

export async function updateScore(student_id: string, data: Partial<Score>) {
  return _req<{ msg: string; final_score?: number; grade?: string }>(
    "PUT", `/scores/${student_id}`, data
  );
}

// ── 答辩评分明细（每位委员独立打分）──────────────────────
export async function submitDefenseDetail(student_id: string, score: number, comment?: string) {
  return _req<{ msg: string; defense_score: string | null; detail_count: number }>(
    "POST", `/scores/${student_id}/defense/detail`, { score, comment }
  );
}

export async function getDefenseDetails(student_id: string) {
  return _req<import("@/types").DefenseScoreInfo>(
    "GET", `/scores/${student_id}/defense/details`
  );
}

/** 教师端：获取自己的答辩安排分组数据（委员会+学生+评分明细） */
export async function getDefenseGrouped() {
  return _req<import("@/types").DefenseGroupedArrangement[]>(
    "GET", "/scores/defense/grouped"
  );
}

// ── 答辩 ──────────────────────────────────────────────

export async function getDefense() {
  return _req<Defense[]>("GET", "/defense");
}

/**  获取下一个可用的答辩小组编号 */
export async function getNextGroupNo() {
  return _req<{ next_group_no: number }>("GET", "/defense/next-group");
}

export async function createDefense(data: {
  defense_time: string; location: string; group_no: number;
  student_ids: string[]; teacher_ids: string[];
}) {
  return _req<{ msg: string; arrangement: Defense }>("POST", "/defense", data);
}

export async function searchStudents(q: string, majorId?: number, classId?: number) {
  let qs = `status=active&q=${encodeURIComponent(q)}`;
  if (majorId) qs += `&major_id=${majorId}`;
  if (classId) qs += `&class_id=${classId}`;
  const r = await _req<{ data: Student[]; total: number; page: number; per_page: number }>("GET", `/admin/students?${qs}`);
  return r.data;
}

export async function searchTeachers(q: string) {
  const r = await _req<{ data: Teacher[]; total: number; page: number; per_page: number }>("GET", `/admin/teachers?q=${encodeURIComponent(q)}`);
  return r.data;
}

/**  随机抽取教师（优先答辩场数少的，且同一半天内无冲突） */
export async function randomSelectTeachers(defenseTime: string, count = 3) {
  return _req<{ teacher_id: string; name: string; title: string; defense_count: number }[]>(
    "GET", `/defense/random-teachers?defense_time=${encodeURIComponent(defenseTime)}&count=${count}`
  );
}

// ── 管理员 ────────────────────────────────────────────

export async function getStats() {
  return _req<Stats>("GET", "/admin/stats");
}

export async function getStatsDetail() {
  return _req<StatsDetail>("GET", "/admin/stats/detail");
}

export async function getProgress() {
  return _req<StudentProgress[]>("GET", "/admin/progress");
}

export async function getStudents(status = "all") {
  return _req<Student[]>("GET", `/admin/students?status=${status}`);
}

export async function getTeachers() {
  const res = await _req<{ data: Teacher[]; total: number; page: number; per_page: number }>("GET", "/admin/teachers");
  return res.data;
}

export async function getAdmins() {
  return _req<Admin[]>("GET", "/admin/admins");
}

export async function createStudent(data: Partial<Student>) {
  return _req<{ msg: string; student: Student; activation_code: string }>("POST", "/admin/students", data);
}

/**  管理员重置未激活学生的激活校验码，返回新的明文校验码 */
export async function resetActivationCode(student_id: string) {
  return _req<{ msg: string; student_id: string; activation_code: string }>(
    "POST", `/admin/students/${student_id}/reset-code`, {}
  );
}

export async function deleteStudent(student_id: string) {
  return _req<{ msg: string }>("DELETE", `/admin/students/${student_id}`);
}

/**  停用/启用学生（所有管理员可用） */
export async function toggleStudent(student_id: string) {
  return _req<{ msg: string }>("PUT", `/admin/students/${student_id}/toggle`);
}

export async function createTeacher(data: Partial<Teacher> & { password: string }) {
  return _req<{ msg: string }>("POST", "/admin/teachers", data);
}

export async function updateTeacher(teacher_id: string, data: Partial<Teacher>) {
  return _req<{ msg: string }>("PUT", `/admin/teachers/${teacher_id}`, data);
}

export async function deleteTeacher(teacher_id: string) {
  return _req<{ msg: string }>("DELETE", `/admin/teachers/${teacher_id}`);
}

/**  预览删除教师的级联影响（仅超管） */
export async function previewTeacherDeletion(teacher_id: string) {
  return _req<TeacherCascadePreview>("GET", `/admin/teachers/${teacher_id}/cascade-preview`);
}

/**  停用/启用教师（所有管理员可用） */
export async function toggleTeacher(teacher_id: string) {
  return _req<{ msg: string }>("PUT", `/admin/teachers/${teacher_id}/toggle`);
}

export async function createAdmin(data: { name: string; account: string; password: string }) {
  return _req<{ msg: string }>("POST", "/admin/admins", data);
}

export async function deleteAdmin(admin_id: number) {
  return _req<{ msg: string }>("DELETE", `/admin/admins/${admin_id}`);
}

/**  管理员注销自己的账户（需验证密码），超管不可使用 */
export async function deleteMyAdminAccount(password: string) {
  return _req<{ msg: string }>("DELETE", "/admin/admins/self", { password });
}

/** 切换管理员超管权限（仅 #1 可操作） */
export async function toggleAdminSuper(admin_id: number) {
  return _req<{ msg: string; admin: Admin }>("PATCH", `/admin/admins/${admin_id}/toggle-super`);
}

// ── 专业 / 班级 ──────────────────────────────────────

export async function getMajors() {
  return _req<Major[]>("GET", "/misc/majors");
}

export async function getClasses(majorId?: number) {
  const qs = majorId ? `?major_id=${majorId}` : "";
  return _req<ClassInfo[]>("GET", `/misc/classes${qs}`);
}

/**  管理员：新增专业 */
export async function createMajor(data: { major_name: string; department?: string }) {
  return _req<{ msg: string; major: Major }>("POST", "/admin/majors", data);
}

/**  管理员：编辑专业 */
export async function updateMajor(major_id: number, data: { major_name?: string; department?: string }) {
  return _req<{ msg: string; major: Major }>("PUT", `/admin/majors/${major_id}`, data);
}

/**  管理员：删除专业（级联删除班级，学生 major_id/class_id → NULL） */
export async function deleteMajor(major_id: number) {
  return _req<{ msg: string; affected_students: number; affected_classes: number }>("DELETE", `/admin/majors/${major_id}`);
}

/**  管理员：新增班级 */
export async function createClass(data: { class_name: string; major_id: number }) {
  return _req<{ msg: string; class: ClassInfo }>("POST", "/admin/classes", data);
}

/**  管理员：编辑班级 */
export async function updateClass(class_id: number, data: { class_name?: string; major_id?: number }) {
  return _req<{ msg: string; class: ClassInfo }>("PUT", `/admin/classes/${class_id}`, data);
}

/**  管理员：删除班级（学生 class_id → NULL） */
export async function deleteClass(class_id: number) {
  return _req<{ msg: string; affected_students: number }>("DELETE", `/admin/classes/${class_id}`);
}

// ── 分页 / 批量 / 扩展 ──────────────────────────────────────────

/** 分页获取学生列表（用于大数据量场景） */
export async function getStudentsPaginated(status = "all", page = 1, perPage = 50, search = "", majorId?: number, classId?: number) {
  const params = new URLSearchParams({ status, page: String(page), per_page: String(perPage) });
  if (search) params.set("q", search);
  if (majorId) params.set("major_id", String(majorId));
  if (classId) params.set("class_id", String(classId));
  return _req<{ data: Student[]; total: number; page: number; per_page: number }>(
    "GET", `/admin/students?${params.toString()}`
  );
}

/** 分页获取教师列表 */
export async function getTeachersPaginated(page = 1, perPage = 50, search = "") {
  const params = new URLSearchParams({ page: String(page), per_page: String(perPage) });
  if (search) params.set("q", search);
  return _req<{ data: Teacher[]; total: number; page: number; per_page: number }>(
    "GET", `/admin/teachers?${params.toString()}`
  );
}

/** 分页获取选题申请列表 */
export async function getApplicationsPaginated(page = 1, perPage = 50) {
  return _req<{ data: Application[]; total: number; page: number; per_page: number }>(
    "GET", `/applications?page=${page}&per_page=${perPage}`
  );
}

/** 批量转导师 */
export async function batchReassignSupervisor(fromTeacherId: string, toTeacherId: string) {
  return _req<{ msg: string; count: number }>(
    "PUT", "/admin/students/batch-reassign", { from_teacher_id: fromTeacherId, to_teacher_id: toTeacherId }
  );
}

/** 学生重新提交论文 */
export async function resubmitThesis(thesisId: number, file?: File, repoUrl?: string, abstract?: string) {
  const fd = new FormData();
  if (file) fd.append("file", file);
  if (repoUrl) fd.append("repo_url", repoUrl);
  if (abstract) fd.append("abstract", abstract);
  return _req<{ msg: string }>("PUT", `/thesis/${thesisId}/resubmit`, fd, true);
}

/** 获取操作日志（管理员） */
export async function getOperationLogs(params?: {
  page?: number; perPage?: number;
  action?: string; operator?: string; target_type?: string;
}) {
  const p = new URLSearchParams();
  p.set("page", String(params?.page ?? 1));
  p.set("per_page", String(params?.perPage ?? 50));
  if (params?.action) p.set("action", params.action);
  if (params?.operator) p.set("operator", params.operator);
  if (params?.target_type) p.set("target_type", params.target_type);
  return _req<{ data: any[]; total: number; page: number; per_page: number; pages: number }>(
    "GET", `/admin/logs?${p.toString()}`
  );
}

/** 健康检查 */
export async function healthCheck() {
  return _req<{ status: string; db: string }>("GET", "/health");
}

// ── 通知 ──────────────────────────────────────────────

export type NotifItem = {
  notif_id: number; recipient: string; title: string; content: string;
  notif_type: string; ref_url: string | null; is_read: boolean; created_at: string;
};

export async function getNotifications(page = 1, perPage = 20) {
  return _req<{ data: NotifItem[]; total: number; page: number; per_page: number }>(
    "GET", `/notifications?page=${page}&per_page=${perPage}`
  );
}

export async function getUnreadCount() {
  return _req<{ count: number }>("GET", "/notifications/unread-count");
}

export async function markNotificationRead(id: number) {
  return _req<{ msg: string }>("PUT", `/notifications/${id}/read`);
}

export async function markAllRead() {
  return _req<{ msg: string }>("PUT", "/notifications/read-all");
}

// ── 截止日期 ──────────────────────────────────────────

export type DeadlineItem = {
  deadline_id: number; phase: string; start_time: string;
  end_time: string; academic_year: string; created_by: string;
};

export async function getDeadlines() {
  return _req<DeadlineItem[]>("GET", "/deadlines");
}

export async function checkDeadline(phase: string) {
  return _req<{ in_window: boolean; deadline: DeadlineItem | null; msg: string }>(
    "GET", `/deadlines/check?phase=${phase}`
  );
}

export async function createDeadline(d: Partial<DeadlineItem>) {
  return _req<DeadlineItem>("POST", "/deadlines", d);
}

export async function updateDeadline(id: number, d: Partial<DeadlineItem>) {
  return _req<DeadlineItem>("PUT", `/deadlines/${id}`, d);
}

export async function deleteDeadline(id: number) {
  return _req<{ msg: string }>("DELETE", `/deadlines/${id}`);
}

// ── 导出 ──────────────────────────────────────────────

export function getExportScoresUrl() { return `${BASE_URL}/admin/export/scores`; }
export function getExportStudentsUrl() { return `${BASE_URL}/admin/export/students`; }

/** Excel 导出 URL */
export function getExportScoresXlsxUrl() { return `${BASE_URL}/exports/scores/xlsx`; }
export function getExportStudentsXlsxUrl() { return `${BASE_URL}/exports/students/xlsx`; }
export function getExportTeachersXlsxUrl() { return `${BASE_URL}/exports/teachers/xlsx`; }
export function getExportTopicsXlsxUrl() { return `${BASE_URL}/exports/topics/xlsx`; }
export function getExportDefenseXlsxUrl() { return `${BASE_URL}/exports/defense/xlsx`; }

export async function downloadExport(url: string, filename: string) {
  const headers: Record<string, string> = {};
  if (_token) headers["Authorization"] = `Bearer ${_token}`;
  const res = await fetch(url, { headers });
  if (!res.ok) throw new ApiError("导出失败", res.status);
  const blob = await res.blob();
  const blobUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = blobUrl; a.download = filename;
  document.body.appendChild(a); a.click();
  document.body.removeChild(a); URL.revokeObjectURL(blobUrl);
}

// ── 批量导入 ──────────────────────────────────────────

export async function importStudents(file: File) {
  const fd = new FormData();
  fd.append("file", file);
  const headers: Record<string, string> = {};
  if (_token) headers["Authorization"] = `Bearer ${_token}`;
  const res = await fetch(`${BASE_URL}/admin/import/students`, {
    method: "POST", headers, body: fd,
  });
  const data = await res.json();
  if (!res.ok) throw new ApiError(data.msg || "导入失败", res.status);
  return data as { msg: string; success: number; skipped: number; errors: string[] };
}

export async function importTeachers(file: File) {
  const fd = new FormData();
  fd.append("file", file);
  const headers: Record<string, string> = {};
  if (_token) headers["Authorization"] = `Bearer ${_token}`;
  const res = await fetch(`${BASE_URL}/admin/import/teachers`, {
    method: "POST", headers, body: fd,
  });
  const data = await res.json();
  if (!res.ok) throw new ApiError(data.msg || "导入失败", res.status);
  return data as { msg: string; success: number; skipped: number; errors: string[] };
}

// ── 申诉 ──────────────────────────────────────────────

export type AppealItem = {
  appeal_id: number; student_id: string; student_name?: string;
  score_id: number; reason: string; status: string;
  response: string | null; handled_by: string | null;
  created_at: string; resolved_at: string | null;
};

export async function getAppeals() {
  return _req<AppealItem[]>("GET", "/appeals");
}

export async function createAppeal(scoreId: number, reason: string) {
  return _req<{ msg: string }>("POST", "/appeals", { score_id: scoreId, reason });
}

export async function handleAppeal(appealId: number, status: string, response: string) {
  return _req<{ msg: string }>("PUT", `/appeals/${appealId}`, { status, response });
}

// ── 教师工作量 ────────────────────────────────────────

export type TeacherWorkload = {
  teacher_id: string; name: string; title: string; department: string;
  supervised_students: number; topics: number; thesis_to_review: number;
  midterm_checks: number; defense_groups: number; total_workload: number;
};

export async function getTeacherWorkload() {
  return _req<TeacherWorkload[]>("GET", "/admin/teacher-workload");
}
