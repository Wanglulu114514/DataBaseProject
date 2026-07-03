// pages/student/TopicSelection.tsx — 课题选题（优化搜索栏 + 教师/课题名快速查找 + 截止日期检查）
import { useData } from "@/lib/hooks";
import { getTopics, getApplications, applyTopic, checkDeadline } from "@/lib/api";
import type { Topic, Application } from "@/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { useState, useEffect, useMemo } from "react";

export default function TopicSelection() {
  const topics = useData<Topic[]>(() => getTopics("已发布"), []);
  const apps = useData<Application[]>(getApplications, []);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const [deadlineInfo, setDeadlineInfo] = useState<{ in_window: boolean; msg: string; deadline: { end_time: string } | null } | null>(null);
  const [deadlineLoading, setDeadlineLoading] = useState(true);

  useEffect(() => {
    checkDeadline("topic_selection")
      .then((r) => setDeadlineInfo(r))
      .catch(() => setDeadlineInfo({ in_window: true, msg: "", deadline: null }))
      .finally(() => setDeadlineLoading(false));
  }, []);

  // 搜索 & 类型筛选
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("全部");

  // ⚠️ useMemo 必须在条件返回之前，否则违反 React Hooks 规则
  const allTypes = useMemo(
    () => ["全部", ...Array.from(new Set((topics.data ?? []).map((t) => t.type)))],
    [topics.data],
  );

  const filtered = useMemo(() => {
    const raw = topics.data ?? [];
    const q = search.trim().toLowerCase();
    return raw.filter((t) => {
      if (typeFilter !== "全部" && t.type !== typeFilter) return false;
      if (!q) return true;
      // 支持按课题名、简介、指导教师名搜索
      return (
        t.title.toLowerCase().includes(q) ||
        (t.description ?? "").toLowerCase().includes(q) ||
        (t.teacher_name ?? "").toLowerCase().includes(q)
      );
    });
  }, [topics.data, search, typeFilter]);

  const loading = topics.loading || apps.loading || deadlineLoading;
  if (loading) return <Spinner />;

  const canApply = deadlineInfo?.in_window !== false;

  async function doApply(topicId: number) {
    if (!canApply) {
      setErr(deadlineInfo?.msg || "当前不在选题窗口内");
      return;
    }
    setMsg(""); setErr("");
    try {
      const r = await applyTopic(topicId);
      setMsg(r.msg || "申请已提交");
      apps.refresh();
    } catch (ex: unknown) {
      setErr(ex instanceof Error ? ex.message : "申请失败");
    }
  }

  // 存在未拒绝的申请（待确认 / 已通过）→ 不可再次申请
  const activeApp = apps.data?.find((a) => a.status !== "已拒绝");
  const blocked = !!activeApp;
  const blockReason =
    activeApp?.status === "已通过"
      ? "您已通过选题，不可重复申请"
      : activeApp?.status === "待确认"
        ? "您有待确认的申请，请等待教师审核"
        : undefined;

  return (
    <div className="space-y-6">
      {msg && <Alert><AlertDescription>{msg}</AlertDescription></Alert>}
      {err && <Alert variant="destructive"><AlertDescription>{err}</AlertDescription></Alert>}

      {deadlineInfo && !deadlineInfo.in_window && (
        <Alert variant="destructive">
          <AlertDescription>
            {deadlineInfo.msg || "当前不在课题选题窗口内，无法申请。"}
          </AlertDescription>
        </Alert>
      )}

      {/* 当前选题状态 */}
      {activeApp && (
        <Card className={activeApp.status === "已通过" ? "border-green-300 bg-green-50 dark:bg-green-950 dark:border-green-700" : "border-yellow-300 bg-yellow-50 dark:bg-yellow-950 dark:border-yellow-700"}>
          <CardHeader>
            <CardTitle className={activeApp.status === "已通过" ? "text-green-700 dark:text-green-300" : "text-yellow-700 dark:text-yellow-300"}>
              {activeApp.status === "已通过" ? "✅ 当前选题" : "⏳ 选题审核中"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-lg font-semibold">{activeApp.topic_title}</p>
            <p className="text-sm text-gray-500 dark:text-muted-foreground">状态：{activeApp.status}</p>
            {blockReason && <p className="text-sm text-gray-400 dark:text-muted-foreground mt-1">{blockReason}</p>}
          </CardContent>
        </Card>
      )}

      {/* 搜索 & 筛选栏 */}
      <Card>
        <CardHeader>
          <CardTitle>可申请课题</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {/* 搜索框 —— 更醒目，支持实时搜索 */}
          <div className="flex flex-col sm:flex-row gap-3">
            <Input
              placeholder="🔍 输入课题名称 / 指导教师姓名 / 关键词…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="flex-1 text-base"
            />
            <Button variant="outline" size="sm" onClick={() => { setSearch(""); setTypeFilter("全部"); }}>
              重置筛选
            </Button>
          </div>

          {/* 类型筛选行 */}
          <div className="flex flex-wrap gap-3 items-center">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="rounded-md border px-3 py-1.5 text-sm min-w-[120px]"
            >
              {allTypes.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>

            <span className="text-sm text-muted-foreground ml-auto">
              {search || typeFilter !== "全部"
                ? `找到 ${filtered.length} 个课题`
                : `共 ${filtered.length} 个课题`}
            </span>
          </div>

          {deadlineInfo?.deadline && deadlineInfo.in_window && (
            <p className="text-xs text-muted-foreground">
              选题截止时间：{new Date(deadlineInfo.deadline.end_time).toLocaleString("zh-CN")}
            </p>
          )}

          {/* 课题卡片列表 */}
          {filtered.length === 0 ? (
            <p className="text-gray-400 dark:text-muted-foreground py-8 text-center">
              {search || typeFilter !== "全部" ? "没有符合条件的课题" : "暂无已发布的课题"}
            </p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {filtered.map((t) => (
                <Card key={t.topic_id} className="border hover:border-blue-300 transition-colors">
                  <CardContent className="pt-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <Badge className="shrink-0">{t.type}</Badge>
                          {t.teacher_department && (
                            <Badge variant="outline" className="shrink-0 text-xs">{t.teacher_department}</Badge>
                          )}
                        </div>
                        <h4 className="font-semibold text-base truncate">{t.title}</h4>
                        <p className="text-sm text-gray-500 dark:text-muted-foreground mt-1 line-clamp-2">{t.description}</p>
                        <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-gray-400 dark:text-muted-foreground mt-2">
                          <span>指导教师：{t.teacher_name}</span>
                          <span>名额：{t.quota}</span>
                          {t.teacher_department && <span>院系：{t.teacher_department}</span>}
                        </div>
                      </div>
                    </div>
                    <Button
                      size="sm" className="mt-3 w-full"
                      disabled={blocked || !canApply}
                      onClick={() => doApply(t.topic_id)}
                    >
                      {blocked ? (activeApp?.status === "待确认" ? "审核中" : "已选题") : "申请此课题"}
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 申请记录 */}
      <Card>
        <CardHeader><CardTitle>我的申请记录</CardTitle></CardHeader>
        <CardContent>
          {(apps.data?.length ?? 0) === 0 ? (
            <p className="text-gray-400 dark:text-muted-foreground">暂无申请记录</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="text-left px-2 py-2">课题</th>
                  <th className="text-left px-2 py-2">指导教师</th>
                  <th className="text-left px-2 py-2">申请时间</th>
                  <th className="text-left px-2 py-2">状态</th>
                  <th className="text-left px-2 py-2">原因</th>
                </tr>
              </thead>
              <tbody>
                {apps.data?.map((a) => (
                  <tr key={a.app_id} className="border-b">
                    <td className="px-2 py-2">{a.topic_title}</td>
                    <td className="px-2 py-2 text-gray-500 dark:text-muted-foreground">{a.teacher_name || "-"}</td>
                    <td className="px-2 py-2">{a.apply_time?.slice(0, 10)}</td>
                    <td className="px-2 py-2">
                      <Badge variant={a.status === "已通过" ? "default" : a.status === "已拒绝" ? "destructive" : "outline"}>
                        {a.status}
                      </Badge>
                    </td>
                    <td className="px-2 py-2">{a.reason || "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
