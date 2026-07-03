// pages/admin/ProgressPage.tsx — 学生毕业设计进度总览
import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { useData } from "@/lib/hooks";
import { getProgress } from "@/lib/api";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell,
} from "recharts";
import type { StudentProgress, StageInfo } from "@/types";

// ── 里程碑判定：根据 stages 算出当前最远到达的步骤 ──────────

interface Milestone {
  step: string;   // 步骤名（如"中期检查"）
  status: string;  // 状态（如"通过"）
  variant: "done" | "warn" | "fail" | "none"; // 绿/黄/红/灰
  order: number;   // 排序用
}

function resolveMilestone(p: StudentProgress): Milestone {
  const s = p.stages;

  // ── 0. 未激活 ──
  if (!s.activation.done) {
    return { step: "账号激活", status: "未激活", variant: "none", order: 0 };
  }

  // ── 1. 选题 ──
  if (!s.topic.done) {
    if (s.topic.label === "待确认") {
      return { step: "选题", status: "待确认", variant: "warn", order: 1 };
    }
    return { step: "选题", status: "未选题", variant: "none", order: 1 };
  }

  // ── 2. 开题报告 ──
  if (!s.proposal.done) {
    if (s.proposal.label === "已退回") {
      return { step: "开题报告", status: "已退回", variant: "fail", order: 2 };
    }
    if (s.proposal.label === "待审核") {
      return { step: "开题报告", status: "待审核", variant: "warn", order: 2 };
    }
    return { step: "开题报告", status: "未提交", variant: "none", order: 2 };
  }

  // ── 3. 中期检查 ──
  if (!s.midterm.done) {
    if (s.midterm.label === "不通过") {
      return { step: "中期检查", status: "不通过", variant: "fail", order: 3 };
    }
    return { step: "中期检查", status: "未完成", variant: "none", order: 3 };
  }

  // 中期 done=true 有两种情况：通过 和 需整改
  if (s.midterm.conclusion === "需整改") {
    return { step: "中期检查", status: "需整改", variant: "warn", order: 3 };
  }

  // ── 4. 论文提交 ──
  if (!s.thesis.done) {
    return { step: "论文提交", status: "未提交", variant: "none", order: 4 };
  }

  // ── 5. 答辩安排 ──
  if (!s.defense.done) {
    return { step: "答辩安排", status: "未安排", variant: "none", order: 5 };
  }

  // ── 6. 成绩 ──
  if (!s.score.done) {
    if (s.score.label === "评分中") {
      return { step: "成绩", status: "评分中", variant: "warn", order: 6 };
    }
    return { step: "成绩", status: "未录入", variant: "none", order: 6 };
  }

  // 成绩已出，显示等级
  return { step: "成绩", status: s.score.grade || s.score.label, variant: "done", order: 7 };
}

// ── 里程碑颜色与 Badge 映射 ─────────────────────────────────

const STATUS_VARIANT_MAP: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  done:  "default",      // 绿底 — 已完成/通过
  warn:  "outline",      // 黄框 — 待确认/需整改/评分中
  fail:  "destructive",  // 红底 — 退回/不通过
  none:  "secondary",    // 灰底 — 未开始
};

// 颜色映射：variant → 柱状图颜色
const BAR_COLORS: Record<string, string> = {
  done: "#22c55e",  // green-500
  warn: "#f59e0b",  // amber-500
  fail: "#ef4444",  // red-500
  none: "#94a3b8",  // slate-400
};

const STAGE_ORDER = ["账号激活", "选题", "开题报告", "中期检查", "论文提交", "答辩安排", "成绩"];

// 汇总统计：按阶段-状态分组计数 → 转为堆叠柱状图数据结构
type ChartRow = { stage: string } & Record<string, number>;
type BinEntry = { step: string; status: string; variant: string; count: number };

function summaryBins(list: StudentProgress[]): BinEntry[] {
  const map = new Map<string, BinEntry>();
  for (const p of list) {
    const m = resolveMilestone(p);
    const key = `${m.step}|${m.status}`;
    if (map.has(key)) {
      map.get(key)!.count++;
    } else {
      map.set(key, { step: m.step, status: m.status, variant: m.variant, count: 1 });
    }
  }
  return Array.from(map.values()).sort((a, b) => {
    const oa = STAGE_ORDER.indexOf(a.step);
    const ob = STAGE_ORDER.indexOf(b.step);
    return (oa === -1 ? 99 : oa) - (ob === -1 ? 99 : ob);
  });
}

function buildChartData(bins: BinEntry[]): {
  rows: ChartRow[];
  statuses: string[];
  statusColor: Record<string, string>;
} {
  // 按 stage 聚合
  const stageMap = new Map<string, Record<string, number>>();
  const statusColor: Record<string, string> = {};
  for (const b of bins) {
    if (!stageMap.has(b.step)) stageMap.set(b.step, {});
    stageMap.get(b.step)![b.status] = b.count;
    statusColor[b.status] = BAR_COLORS[b.variant] || BAR_COLORS.none;
  }
  const allStatuses = Array.from(new Set(bins.map((b) => b.status)));
  // 按 variant 排序：done → warn → fail → none
  const variantWeight: Record<string, number> = { done: 0, warn: 1, fail: 2, none: 3 };
  allStatuses.sort((a, b) => {
    const va = bins.find((x) => x.status === a)?.variant || "none";
    const vb = bins.find((x) => x.status === b)?.variant || "none";
    return (variantWeight[va] ?? 4) - (variantWeight[vb] ?? 4);
  });

  const rows: ChartRow[] = STAGE_ORDER.filter((s) => stageMap.has(s)).map((stage) => {
    const row: ChartRow = { stage } as ChartRow;
    for (const st of allStatuses) {
      row[st] = stageMap.get(stage)?.[st] || 0;
    }
    return row;
  });

  return { rows, statuses: allStatuses, statusColor };
}

// ── 组件 ──────────────────────────────────────────────────

export default function ProgressPage() {
  const { data: list, loading, error } = useData(getProgress, []);
  const [filter, setFilter] = useState("");
  const [majorFilter, setMajorFilter] = useState("全部");

  // 专业列表
  const majors = useMemo(() => {
    if (!list) return [];
    const s = new Set(list.map((p) => p.major).filter(Boolean));
    return Array.from(s).sort();
  }, [list]);

  // 筛选
  const filtered = useMemo(() => {
    if (!list) return [];
    let rows = list;
    if (majorFilter !== "全部") {
      rows = rows.filter((p) => p.major === majorFilter);
    }
    if (filter.trim()) {
      const q = filter.trim().toLowerCase();
      rows = rows.filter(
        (p) =>
          p.student_id.toLowerCase().includes(q) ||
          p.name.toLowerCase().includes(q) ||
          (p.class_name && p.class_name.toLowerCase().includes(q))
      );
    }
    return rows;
  }, [list, filter, majorFilter]);

  // 汇总 + 图表数据
  const bins = useMemo(() => (list ? summaryBins(list) : []), [list]);
  const chart = useMemo(() => buildChartData(bins), [bins]);

  // 柱状图 Tooltip
  if (loading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="h-12 bg-gray-100 dark:bg-muted rounded animate-pulse" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <Card className="border-red-200">
        <CardContent className="py-8 text-center text-red-600">
          <p>加载失败：{error}</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">

      {/* ── 柱状图：各阶段/状态人数分布 ── */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-lg">各阶段状态分布</CardTitle>
        </CardHeader>
        <CardContent>
          {chart.rows.length === 0 ? (
            <div className="py-8 text-center text-gray-400 dark:text-muted-foreground">暂无数据</div>
          ) : (
            <ResponsiveContainer width="100%" height={320}>
              <BarChart data={chart.rows} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="stage" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip
                  contentStyle={{ borderRadius: 8, border: "1px solid #e5e7eb", fontSize: 13 }}
                  formatter={(value: number, name: string) => [`${value} 人`, name]}
                  labelFormatter={(label: string) => `阶段：${label}`}
                />
                {chart.statuses.map((status) => (
                  <Bar key={status} dataKey={status} stackId="a"
                    fill={chart.statusColor[status]} radius={status === chart.statuses[chart.statuses.length - 1] ? [4, 4, 0, 0] : [0, 0, 0, 0]}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          )}
          {/* 图例 */}
          <div className="flex flex-wrap justify-center gap-3 mt-2">
            {chart.statuses.map((status) => (
              <span key={status} className="inline-flex items-center gap-1.5 text-xs text-gray-600 dark:text-gray-300">
                <span className="w-3 h-3 rounded-sm" style={{ background: chart.statusColor[status] }} />
                {status}
              </span>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* ── 过滤栏 ── */}
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
        <Input
          placeholder="搜索学号 / 姓名 / 班级..."
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="sm:max-w-xs"
        />
        {majors.length > 1 && (
          <Select value={majorFilter} onValueChange={setMajorFilter}>
            <SelectTrigger className="min-w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="全部">全部专业</SelectItem>
              {majors.map((m) => (
                <SelectItem key={m} value={m}>
                  {m}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <span className="text-sm text-gray-400 dark:text-muted-foreground">
          {filtered.length} / {list?.length || 0} 名学生
        </span>
      </div>

      {/* ── 主表格 ── */}
      <Card className="flex flex-col min-h-0">
        <CardHeader className="pb-2 flex flex-row items-center justify-between shrink-0">
          <CardTitle className="text-lg">毕业设计进度总览</CardTitle>
        </CardHeader>
        <CardContent className="flex-1 min-h-0 overflow-auto p-0">
          {filtered.length === 0 ? (
            <div className="py-16 text-center text-gray-400 dark:text-muted-foreground">
              {list && list.length > 0 ? "无匹配学生" : "暂无数据"}
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-white dark:bg-card z-10">
                <tr className="border-b bg-gray-50 dark:bg-muted">
                  <th className="text-left px-4 py-3 font-medium w-36">学号</th>
                  <th className="text-left px-3 py-3 font-medium w-24">姓名</th>
                  <th className="text-left px-3 py-3 font-medium hidden sm:table-cell w-24">专业</th>
                  <th className="text-left px-3 py-3 font-medium hidden md:table-cell w-20">班级</th>
                  <th className="text-left px-3 py-3 font-medium">当前阶段</th>
                  <th className="text-left px-3 py-3 font-medium min-w-[140px]">状态</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => {
                  const m = resolveMilestone(p);
                  return (
                    <tr
                      key={p.student_id}
                      className="border-b hover:bg-gray-50 dark:hover:bg-muted transition-colors"
                    >
                      <td className="px-4 py-3 font-mono text-xs text-gray-500 dark:text-muted-foreground">
                        {p.student_id}
                      </td>
                      <td className="px-3 py-3 font-medium">{p.name}</td>
                      <td className="px-3 py-3 text-gray-500 dark:text-muted-foreground hidden sm:table-cell">
                        {p.major || "-"}
                      </td>
                      <td className="px-3 py-3 text-gray-500 dark:text-muted-foreground hidden md:table-cell">
                        {p.class_name || "-"}
                      </td>
                      <td className="px-3 py-3 font-medium text-gray-700 dark:text-foreground">
                        {m.step}
                      </td>
                      <td className="px-3 py-3">
                        <Badge variant={STATUS_VARIANT_MAP[m.variant] as any}>
                          {m.status}
                        </Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
