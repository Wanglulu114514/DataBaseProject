// ── API 响应基础类型 ──────────────────────────────────

export type Role = "student" | "teacher" | "admin";

export interface User {
  token: string;
  role: Role;
  uid: string;    // student_id / teacher_id / admin_id
  name: string;
  is_super: boolean;  // 仅 admin_id=1 为 true
}

// ── 学生 ──────────────────────────────────────────────

export interface Student {
  student_id: string;
  name: string;
  gender: string;
  major_id: number | null;
  major_name: string | null;
  class_id: number | null;
  class_name: string | null;
  phone: string | null;
  email: string | null;
  is_active: boolean;    // 账号是否停用（管理切换）
  activated: boolean;    // 是否已激活（学生设过密码）
  has_activation_code: boolean;  // 是否有待使用的激活校验码
  supervisor_id: string | null;
  supervisor_name: string | null;
}

// ── 专业 / 班级 ───────────────────────────────────────

export interface Major {
  major_id: number;
  major_name: string;
  department: string | null;
}

export interface ClassInfo {
  class_id: number;
  class_name: string;
  major_id: number;
  major_name: string | null;
}

// ── 教师 ──────────────────────────────────────────────

export interface Teacher {
  teacher_id: string;
  name: string;
  title: string | null;
  department: string | null;
  email: string | null;
  phone: string | null;
  is_active: boolean;
}

// ── 管理员 ────────────────────────────────────────────

export interface Admin {
  admin_id: number;
  name: string;
  account: string;
  is_super: boolean;  // admin_id=1 为系统管理员
}

// ── 课题 ──────────────────────────────────────────────

export interface Topic {
  topic_id: number;
  title: string;
  description: string;
  type: string;        // "应用型" | "研究型" | "设计型" | "工程型" | "其他"
  quota: number;
  status: string;      // "待审核" | "已发布" | "已完结"
  teacher_name: string;
}

// ── 申请 ──────────────────────────────────────────────

export interface Application {
  app_id: number;
  student_id: string;
  student_name?: string;
  student_gender?: string;
  student_major?: string;
  student_class?: string;
  student_phone?: string;
  student_email?: string;
  topic_title: string;
  teacher_name?: string;
  apply_time: string;
  status: string;      // "待确认" | "已通过" | "已拒绝"
  reason: string | null;
}

// ── 开题报告 ──────────────────────────────────────────

export interface Proposal {
  proposal_id: number;
  student_id: string;
  student_name?: string;
  teacher_name?: string;
  submit_time: string;
  status: string;      // "待审核" | "通过" | "退回"
  comment: string | null;
  file_path: string;
}

// ── 中期检查 ──────────────────────────────────────────

export interface MidtermCheck {
  check_id?: number;
  student_id: string;
  student_name?: string;
  teacher_name?: string;
  check_time: string;
  conclusion: string;   // "通过" | "需整改" | "不通过"
  progress_desc: string;
  problems: string;
}

// ── 论文 ──────────────────────────────────────────────

export interface Thesis {
  thesis_id: number;
  student_id: string;
  student_name?: string;
  topic_title: string;
  submit_time: string;
  abstract: string;
  file_path: string;
  repo_url: string | null;
  reviewer_id: string | null;
  reviewer_name: string | null;
}

// ── 成绩 ──────────────────────────────────────────────

export interface Score {
  student_id: string;
  student_name?: string;
  student_gender?: string;
  student_major?: string;
  student_class?: string;
  student_phone?: string;
  student_email?: string;
  supervisor_id?: string;
  supervisor_name?: string;
  supervisor_score: number | null;
  reviewer_score: number | null;
  defense_score: number | null;
  final_score: number | null;
  grade: string | null;
  defense_details?: DefenseScoreDetail[];
  supervisor_comment?: string | null;
  reviewer_comment?: string | null;
  defense_comment?: string | null;
}

/** 答辩委员独立打分明细 */
export interface DefenseScoreDetail {
  detail_id: number;
  arrangement_id: number;
  teacher_id: string;
  teacher_name: string | null;
  student_id: string;
  score: string;
  comment: string | null;
}

/** 答辩评分明细汇总 */
export interface DefenseScoreInfo {
  details: DefenseScoreDetail[];
  committee: { teacher_id: string; name: string | null; role: string }[];
  average: string | null;
}

/** 按答辩安排分组的完整数据（教师端答辩打分用） */
export interface DefenseGroupedMember {
  teacher_id: string;
  name: string | null;
  role: string;
}

export interface DefenseGroupedStudent {
  student_id: string;
  student_name: string | null;
  student_major: string | null;
  student_class: string | null;
  defense_score: string | null;
  detail_map: Record<string, { score: string; comment: string | null } | null>;
}

export interface DefenseGroupedArrangement {
  arrangement_id: number;
  defense_time: string | null;
  location: string;
  group_no: number;
  committee: DefenseGroupedMember[];
  students: DefenseGroupedStudent[];
}

// ── 答辩 ──────────────────────────────────────────────

export interface DefenseMember {
  id: string;
  name: string;
}

export interface Defense {
  arrangement_id: number;
  defense_time: string;
  location: string;
  group_no: number;
  students: DefenseMember[];
  teachers: DefenseMember[];
}

// ── 统计 ──────────────────────────────────────────────

export interface Stats {
  total_students: number;
  inactive_students: number;
  total_topics: number;
  published_topics: number;
  approved_apps: number;
  students_without_topic: number;
  grade_distribution: Record<string, number>;
  total_teachers: number;
  total_defense_groups: number;
  topic_distribution: Record<string, number>;
  stage_distribution: Record<string, number>;
}

export interface StatsDetail {
  inactive_students: Student[];
  students_without_topic: Student[];
  pending_topics: Topic[];
  pending_applications: Application[];
  pending_proposals: Proposal[];
  recent_midterm: MidtermCheck[];
  unscored_students: Student[];
}

// ── 级联删除预览 ────────────────────────────────────────

export interface AffectedStudent {
  student_id: string;
  name: string;
  reasons: string[];
}

export interface TeacherCascadePreview {
  teacher: {
    teacher_id: string;
    name: string;
    title: string;
  };
  affected_students: AffectedStudent[];
  summary: {
    supervised_count: number;
    reviewed_thesis_count: number;
    topics_to_delete: number;
    proposals_to_delete: number;
    midterm_checks_to_delete: number;
    defense_groups: number;
    total_affected_students: number;
  };
}

// ── 毕业设计进度 ──────────────────────────────────────────

export interface StageInfo {
  done: boolean;
  label: string;
  status?: string | null;       // proposal
  conclusion?: string | null;   // midterm
  detail?: string | null;       // topic title
  grade?: string | null;        // score grade
  final_score?: string | null;  // score final_score
}

export interface StudentProgress {
  student_id: string;
  name: string;
  major: string;
  class_name: string;
  is_active: boolean;
  supervisor_name: string | null;
  stages: {
    activation: StageInfo;
    topic: StageInfo;
    proposal: StageInfo;
    midterm: StageInfo;
    thesis: StageInfo;
    defense: StageInfo;
    score: StageInfo;
  };
  completed: number;
  total: number;
}
