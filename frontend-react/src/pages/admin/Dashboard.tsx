// pages/admin/Dashboard.tsx — 数据总览大屏
import { useState } from "react";
import { useData } from "@/lib/hooks";
import { getStats, getStatsDetail, getTeacherWorkload } from "@/lib/api";
import type { Stats, StatsDetail } from "@/types";
import type { TeacherWorkload } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import ExportButtons from "@/components/ExportButtons";
import {
  PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend,
} from "recharts";

const STAGE_LABELS: Record<string, string> = {
  topic:    "已选题",
  proposal: "开题通过",
  midterm:  "中期检查",
  thesis:   "论文提交",
  defense:  "答辩分组",
  scored:   "已出成绩",
};
const STAGE_ORDER = ["topic", "proposal", "midterm", "thesis", "defense", "scored"];

const PIE_COLORS = ["#22c55e", "#3b82f6", "#f59e0b", "#ef4444", "#6366f1", "#8b5cf6"];

const CARD_GRADIENTS = [
  "from-blue-500 to-blue-600",
  "from-emerald-500 to-emerald-600",
  "from-violet-500 to-violet-600",
  "from-amber-500 to-amber-600",
];

export default function Dashboard() {
  const stats = useData<Stats>(getStats, []);
  const detail = useData<StatsDetail>(getStatsDetail, []);
  const workload = useData<TeacherWorkload[]>(getTeacherWorkload, []);

  if (stats.loading) return <Spinner />;
  if (stats.error) return (
    <div className="p-4 text-red-600 bg-red-50 dark:bg-red-950 rounded-md">
      <p className="font-semibold">数据加载失败</p>
      <p className="text-sm mt-1">{stats.error}</p>
    </div>
  );

  const s = stats.data;
  const d = detail.data;

  // 课题分布饼图数据
  const topicPie = s?.topic_distribution
    ? Object.entries(s.topic_distribution).map(([k, v]) => ({ name: k, value: v }))
    : [];

  // 阶段分布柱状图数据
  const stageBar = s?.stage_distribution
    ? STAGE_ORDER.map((key) => ({ name: STAGE_LABELS[key] || key, 人数: s.stage_distribution[key] ?? 0 }))
    : [];

  return (
    <div className="space-y-6">
      {/* ── 顶部指标卡片 + 导出按钮 ── */}
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">数据总览</h2>
        <ExportButtons />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <BigCard label="学生总数" value={s?.total_students ?? 0} sub={`未激活 ${s?.inactive_students ?? 0}`} color={0} />
        <BigCard label="教师总数" value={s?.total_teachers ?? 0} sub={`答辩组 ${s?.total_defense_groups ?? 0}`} color={1} />
        <BigCard label="课题总数" value={s?.total_topics ?? 0} sub={`已发布 ${s?.published_topics ?? 0}`} color={2} />
        <BigCard label="已确认选题" value={s?.approved_apps ?? 0} sub={`未选题 ${s?.students_without_topic ?? 0}`} color={3} />
      </div>

      {/* ── 图表区 ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* 课题状态饼图 */}
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">课题状态分布</CardTitle></CardHeader>
          <CardContent>
            {topicPie.length > 0 ? (
              <div className="flex items-center gap-4">
                <ResponsiveContainer width="55%" height={220}>
                  <PieChart>
                    <Pie data={topicPie} cx="50%" cy="50%" innerRadius={45} outerRadius={80}
                      dataKey="value" stroke="none">
                      {topicPie.map((_, i) => (
                        <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
                <div className="space-y-2 text-sm">
                  {topicPie.map((item, i) => (
                    <div key={item.name} className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-sm inline-block" style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} />
                      <span className="text-gray-600 dark:text-gray-300">{item.name}</span>
                      <span className="font-semibold ml-auto">{item.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-gray-400 dark:text-muted-foreground text-sm py-6 text-center">暂无数据</p>
            )}
          </CardContent>
        </Card>

        {/* 阶段进度柱状图 */}
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">各阶段完成人数</CardTitle></CardHeader>
          <CardContent>
            {stageBar.length > 0 ? (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={stageBar} layout="vertical" margin={{ left: 10, right: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 12 }} />
                  <YAxis type="category" dataKey="name" width={72} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="人数" radius={[0, 4, 4, 0]} fill="#3b82f6" maxBarSize={28} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-gray-400 dark:text-muted-foreground text-sm py-6 text-center">暂无数据</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ── 成绩分布 ── */}
      {s?.grade_distribution && Object.keys(s.grade_distribution).length > 0 && (
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">成绩等级分布</CardTitle></CardHeader>
          <CardContent>
            <div className="flex gap-4 flex-wrap">
              {Object.entries(s.grade_distribution).map(([grade, count]) => (
                <div key={grade} className="text-center px-5 py-3 bg-gray-50 dark:bg-muted rounded-lg border min-w-[72px]">
                  <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">{count}</div>
                  <div className="text-xs text-gray-500 dark:text-muted-foreground mt-0.5">{grade}</div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── 教师工作量 TOP10 ── */}
      {!workload.loading && workload.data && workload.data.length > 0 && (
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">教师工作量排名</CardTitle></CardHeader>
          <CardContent>
            <div className="max-h-80 overflow-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12">#</TableHead>
                    <TableHead>教师</TableHead>
                    <TableHead>指导学生</TableHead>
                    <TableHead>课题</TableHead>
                    <TableHead>评阅</TableHead>
                    <TableHead>答辩组</TableHead>
                    <TableHead>总工作量</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {workload.data.slice(0, 10).map((w, i) => (
                    <TableRow key={w.teacher_id}>
                      <TableCell className="font-bold text-gray-400">{i + 1}</TableCell>
                      <TableCell>
                        <span className="font-medium">{w.name}</span>
                        <span className="text-xs text-gray-400 ml-1">{w.title || ""}</span>
                      </TableCell>
                      <TableCell>{w.supervised_students}</TableCell>
                      <TableCell>{w.topics}</TableCell>
                      <TableCell>{w.thesis_to_review}</TableCell>
                      <TableCell>{w.defense_groups}</TableCell>
                      <TableCell>
                        <Badge variant={w.total_workload > 5 ? "default" : "outline"}>
                          {w.total_workload}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── 钻取明细 ── */}
      {detail.loading ? <Spinner /> : (
        <div className="space-y-3">
          <DrillSection title="未激活学生" count={d?.inactive_students.length ?? 0}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>学号</TableHead><TableHead>姓名</TableHead><TableHead>专业</TableHead><TableHead>班级</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {d?.inactive_students.map((st) => (
                  <TableRow key={st.student_id}>
                    <TableCell>{st.student_id}</TableCell>
                    <TableCell><Badge variant="outline">{st.name}</Badge></TableCell>
                    <TableCell>{st.major}</TableCell>
                    <TableCell>{st.class_name}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </DrillSection>

          <DrillSection title="未选题学生" count={d?.students_without_topic.length ?? 0}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>学号</TableHead><TableHead>姓名</TableHead><TableHead>专业</TableHead><TableHead>激活</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {d?.students_without_topic.map((st) => (
                  <TableRow key={st.student_id}>
                    <TableCell>{st.student_id}</TableCell>
                    <TableCell>{st.name}</TableCell>
                    <TableCell>{st.major}</TableCell>
                    <TableCell>{st.is_active ? "✅" : "⚠️"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </DrillSection>

          <DrillSection title="待审核课题" count={d?.pending_topics.length ?? 0}>
            {d?.pending_topics.map((t) => (
              <p key={t.topic_id} className="text-sm">{t.title}（{t.type}）— {t.teacher_name}（名额：{t.quota}）</p>
            ))}
          </DrillSection>

          <DrillSection title="待确认选题申请" count={d?.pending_applications.length ?? 0}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>学号</TableHead><TableHead>学生</TableHead><TableHead>课题</TableHead><TableHead>时间</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {d?.pending_applications.map((a) => (
                  <TableRow key={a.app_id}>
                    <TableCell>{a.student_id}</TableCell>
                    <TableCell>{a.student_name}</TableCell>
                    <TableCell>{a.topic_title}</TableCell>
                    <TableCell>{a.apply_time?.slice(0, 16)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </DrillSection>

          <DrillSection title="待审核开题报告" count={d?.pending_proposals.length ?? 0}>
            {d?.pending_proposals.map((p) => (
              <p key={p.proposal_id} className="text-sm">
                {p.student_name}（{p.student_id}）— {p.submit_time?.slice(0, 16)}
              </p>
            ))}
          </DrillSection>

          <DrillSection title="未录入成绩学生" count={d?.unscored_students.length ?? 0}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>学号</TableHead><TableHead>姓名</TableHead><TableHead>指导教师</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {d?.unscored_students.map((st) => (
                  <TableRow key={st.student_id}>
                    <TableCell>{st.student_id}</TableCell>
                    <TableCell>{st.name}</TableCell>
                    <TableCell>{st.supervisor_name ?? "-"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </DrillSection>
        </div>
      )}
    </div>
  );
}

// ── 大号指标卡 ──
function BigCard({ label, value, sub, color }: { label: string; value: number; sub: string; color: number }) {
  return (
    <Card className="overflow-hidden border-0 shadow-md">
      <div className={`bg-gradient-to-br ${CARD_GRADIENTS[color]} px-5 py-4`}>
        <div className="text-white/80 text-sm">{label}</div>
        <div className="text-white text-3xl font-bold mt-1">{value}</div>
        <div className="text-white/70 text-xs mt-1">{sub}</div>
      </div>
    </Card>
  );
}

// ── 钻取折叠块 ──
function DrillSection({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  return (
    <Card>
      <CardHeader className="py-3 cursor-pointer" onClick={() => setOpen(!open)}>
        <CardTitle className="text-sm flex items-center justify-between">
          <span>{open ? "▼" : "▶"} {title}（{count}）</span>
        </CardTitle>
      </CardHeader>
      {open && (
        <CardContent className="space-y-2">
          {count > 10 && (
            <Input
              placeholder={`搜索${title.replace("未激活学生","学号/姓名").replace("未选题学生","学号/姓名").replace("待审核课题","课题名").replace("待确认选题申请","学号/姓名/课题").replace("待审核开题报告","学号/姓名").replace("未录入成绩学生","学号/姓名")}...`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="max-w-sm"
              onClick={(e) => e.stopPropagation()}
            />
          )}
          {count > 8 ? (
            <div className="max-h-64 overflow-auto rounded border">{children}</div>
          ) : (
            children
          )}
        </CardContent>
      )}
    </Card>
  );
}
