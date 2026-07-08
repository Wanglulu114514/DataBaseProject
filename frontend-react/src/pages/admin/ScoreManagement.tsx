// pages/admin/ScoreManagement.tsx — 成绩管理（含答辩委员明细）
import { useState, useEffect } from "react";
import { useData } from "@/lib/hooks";
import { getScores, getThesis, getTeachers, updateScore, assignThesisReviewer, autoAssignReviewers, getDefenseDetails } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { Score, Thesis, Teacher, DefenseScoreInfo } from "@/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Spinner } from "@/components/ui/spinner";
import { Badge } from "@/components/ui/badge";

export default function ScoreManagement() {
  const { user } = useAuth();
  const isSuper = user?.is_super === true;
  const scores = useData<Score[]>(getScores, []);
  const theses = useData<Thesis[]>(getThesis, []);
  const teachers = useData<Teacher[]>(getTeachers, []);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [scoreVals, setScoreVals] = useState<Record<string, { sv: string; rv: string }>>({});
  const [search, setSearch] = useState("");
  const [autoAssigning, setAutoAssigning] = useState(false);
  const [autoAssignResults, setAutoAssignResults] = useState<{
    assigned: { thesis_id: number; student_id: string; student_name: string; reviewer_id: string; reviewer_name: string; reviewer_review_count: number }[];
    errors: string[];
  } | null>(null);

  if (scores.loading || theses.loading || teachers.loading) return <Spinner />;

  const teacherMap: Record<string, string> = {};
  teachers.data?.forEach((t) => { teacherMap[t.teacher_id] = t.name; });

  async function assignReviewer(thesisId: number, reviewerId: string) {
    setErr(""); setMsg("");
    try {
      const r = await assignThesisReviewer(thesisId, reviewerId);
      setMsg(r.msg || "评阅教师已分配");
      theses.refresh();
      setAutoAssignResults(null);
    } catch (ex: unknown) { setErr(ex instanceof Error ? ex.message : "分配失败"); }
  }

  async function handleAutoAssign() {
    setErr(""); setMsg("");
    setAutoAssigning(true);
    try {
      const r = await autoAssignReviewers();
      setAutoAssignResults(r);
      if (r.assigned.length > 0) {
        setMsg(r.msg || `成功分配 ${r.assigned.length} 篇论文的评阅教师`);
        theses.refresh();
      } else {
        setMsg(r.msg || "无待分配论文");
      }
    } catch (ex: unknown) {
      setErr(ex instanceof Error ? ex.message : "一键分配失败");
    } finally {
      setAutoAssigning(false);
    }
  }

  async function saveScore(studentId: string) {
    const v = scoreVals[studentId];
    if (!v) return;
    const data: Partial<Score> = {};
    if (v.sv) data.supervisor_score = parseFloat(v.sv);
    if (v.rv) data.reviewer_score = parseFloat(v.rv);
    setErr(""); setMsg("");
    try {
      const r = await updateScore(studentId, data);
      setMsg(`已保存，最终成绩：${r.final_score ?? "-"}${r.grade ? ` (${r.grade})` : ""}`);
      scores.refresh();
    } catch (ex: unknown) { setErr(ex instanceof Error ? ex.message : "保存失败"); }
  }

  const unassignedTheses = theses.data?.filter((t) => !t.reviewer_id) ?? [];

  return (
    <div className="space-y-6">
      {msg && <Alert><AlertDescription>{msg}</AlertDescription></Alert>}
      {err && <Alert variant="destructive"><AlertDescription>{err}</AlertDescription></Alert>}

      {/* 分配评阅教师 */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>分配评阅教师</CardTitle>
            <Button
              size="sm"
              onClick={handleAutoAssign}
              disabled={autoAssigning || unassignedTheses.length === 0}
              title={unassignedTheses.length === 0 ? "所有论文已分配评阅教师" : "自动为未分配的论文分配评阅教师（排除导师，优先分配给评阅论文数少的教师）"}
            >
              {autoAssigning ? (
                <><Spinner className="h-4 w-4 mr-2" />分配中...</>
              ) : (
                "一键分配"
              )}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {unassignedTheses.length === 0 ? (
            <p className="text-gray-400">所有论文已分配评阅教师</p>
          ) : (
            <div className="space-y-2">
              <p className="text-sm text-gray-500 mb-3">共 {unassignedTheses.length} 篇论文待分配评阅教师（可一键分配或手动选择）：</p>
              {unassignedTheses.map((t) => (
                <div key={t.thesis_id} className="flex items-center gap-3 py-2 border-b last:border-b-0">
                  <span className="flex-1 text-sm">
                    学生 <strong>{t.student_name || t.student_id}</strong>（{t.student_id}）
                  </span>
                  <select
                    id={`rv_${t.thesis_id}`}
                    className="rounded-md border px-3 py-1.5 text-sm"
                    onChange={(e) => { if (e.target.value) assignReviewer(t.thesis_id, e.target.value); }}
                    defaultValue=""
                  >
                    <option value="">手动选择...</option>
                    {teachers.data?.map((te) => (
                      <option key={te.teacher_id} value={te.teacher_id}>{te.teacher_id} {te.name}</option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          )}

          {/* 一键分配结果 */}
          {autoAssignResults && autoAssignResults.assigned.length > 0 && (
            <div className="mt-4 p-4 bg-green-50 dark:bg-green-950 border border-green-200 dark:border-green-800 rounded-lg">
              <p className="font-medium text-green-800 dark:text-green-200 mb-2">分配成功（{autoAssignResults.assigned.length} 篇）：</p>
              <div className="space-y-1 max-h-48 overflow-y-auto text-sm">
                {autoAssignResults.assigned.map((a) => (
                  <div key={a.thesis_id} className="text-green-700 dark:text-green-300">
                    <span className="font-medium">{a.student_name}（{a.student_id}）</span>
                    {a.student_department ? <span className="text-gray-500 dark:text-muted-foreground"> [{a.student_department}]</span> : null}
                    <span> → </span>
                    <span className="font-medium">{a.reviewer_name}</span>
                    {a.reviewer_department ? <span className="text-gray-500 dark:text-muted-foreground"> [{a.reviewer_department}]</span> : null}
                    <span className="text-gray-400 dark:text-muted-foreground">（已评阅 {a.reviewer_review_count} 篇）</span>
                    {/* 标记是否同学院 */}
                    {a.student_department && a.reviewer_department && a.student_department === a.reviewer_department
                      ? <span className="ml-1 text-xs bg-green-200 dark:bg-green-800 text-green-800 dark:text-green-200 px-1 rounded">同学院</span>
                      : <span className="ml-1 text-xs bg-yellow-200 dark:bg-yellow-800 text-yellow-800 dark:text-yellow-200 px-1 rounded">跨学院</span>
                    }
                  </div>
                ))}
              </div>
            </div>
          )}
          {autoAssignResults && autoAssignResults.errors.length > 0 && (
            <div className="mt-4 p-4 bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 rounded-lg">
              <p className="font-medium text-red-800 dark:text-red-200 mb-2">分配失败：</p>
              {autoAssignResults.errors.map((e, i) => (
                <p key={i} className="text-sm text-red-700 dark:text-red-300">{e}</p>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 成绩录入 */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>成绩录入</CardTitle>
            <Input
              placeholder="搜索学号或姓名..."
              className="w-64"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </CardHeader>
        <CardContent>
          {!isSuper && (
            <Alert variant="destructive" className="mb-4">
              <AlertDescription>仅超级管理员可修改成绩，您当前无编辑权限</AlertDescription>
            </Alert>
          )}
          {(() => {
            const filtered = scores.data?.filter((s) => {
              if (!search.trim()) return true;
              const kw = search.trim().toLowerCase();
              return (s.student_id?.toLowerCase().includes(kw)) ||
                     (s.student_name?.toLowerCase().includes(kw));
            }) ?? [];
            if (filtered.length === 0) {
              return <p className="text-gray-400 text-center py-4">{search ? "无匹配结果" : "暂无成绩数据"}</p>;
            }
            return filtered.map((s) => (
            <Card key={s.student_id} className="border mb-3">
              <CardContent className="pt-3">
                <div className="flex items-center justify-between">
                  <p className="font-semibold">
                    {s.student_name || s.student_id}（{s.student_id}）— 最终：{s.final_score ?? "-"} {s.grade ? `/ ${s.grade}` : ""}
                  </p>
                  <DefenseDetailToggle studentId={s.student_id} score={s} />
                </div>
                <div className="flex items-center gap-3 mt-2 flex-wrap">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-muted-foreground w-16">指导教师</span>
                    <Input type="number" min={0} max={100} step={0.5}
                      className="w-24" size={1}
                      disabled={!isSuper}
                      value={isSuper ? (scoreVals[s.student_id]?.sv ?? s.supervisor_score?.toString() ?? "") : (s.supervisor_score?.toString() ?? "")}
                      onChange={(e) => setScoreVals((p) => ({
                        ...p, [s.student_id]: { ...p[s.student_id], sv: e.target.value }
                      }))} />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-muted-foreground w-16">评阅教师</span>
                    <Input type="number" min={0} max={100} step={0.5}
                      className="w-24" size={1}
                      disabled={!isSuper}
                      value={isSuper ? (scoreVals[s.student_id]?.rv ?? s.reviewer_score?.toString() ?? "") : (s.reviewer_score?.toString() ?? "")}
                      onChange={(e) => setScoreVals((p) => ({
                        ...p, [s.student_id]: { ...p[s.student_id], rv: e.target.value }
                      }))} />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-muted-foreground w-16">答辩成绩</span>
                    <span className="inline-flex items-center px-3 py-1.5 rounded-md border bg-muted/50 text-sm font-mono min-w-[6rem]">
                      {s.defense_score ?? "-"}
                    </span>
                  </div>
                  {isSuper && (
                    <Button size="sm" onClick={() => saveScore(s.student_id)}>保存</Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ));
          })()}
        </CardContent>
      </Card>
    </div>
  );
}

/** 答辩评分明细折叠面板（管理员端查看） */
function DefenseDetailToggle({ studentId, score }: { studentId: string; score: Score }) {
  const [open, setOpen] = useState(false);
  const [info, setInfo] = useState<DefenseScoreInfo | null>(null);
  const [loaded, setLoaded] = useState(false);

  function toggle() {
    if (!loaded) {
      getDefenseDetails(studentId).then((data) => { setInfo(data); setLoaded(true); });
    }
    setOpen(!open);
  }

  return (
    <div className="shrink-0">
      <Button variant="outline" size="sm" onClick={toggle}>
        {open ? "收起" : "答辩明细"}
      </Button>
      {open && info && info.committee && info.committee.length > 0 && (
        <div className="mt-2 p-3 border rounded bg-muted/20 dark:bg-muted/10 text-sm space-y-1">
          <p className="font-medium mb-1">答辩委员评分（平均：{info.average ?? "-"} | {info.details?.length ?? 0}/{info.committee.length} 人已评）</p>
          {info.committee.map((m: { teacher_id: string; name: string | null; role: string }) => {
            const d = info.details?.find((x: { teacher_id: string }) => x.teacher_id === m.teacher_id);
            return (
              <div key={m.teacher_id} className="flex justify-between">
                <span>{m.name} <span className="text-xs text-gray-400">({m.role})</span></span>
                <span className={d ? "font-semibold text-green-600" : "text-gray-300"}>{d ? d.score : "未评分"}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
