// pages/teacher/ScoreEntry.tsx — 成绩录入（三 Tab）
//     答辩 Tab 按答辩安排分组展示，每位委员独立打分，系统自动取平均
//     每位委员只能修改自己的分数和评语
import { useState, useEffect } from "react";
import { useData } from "@/lib/hooks";
import { useAuth } from "@/lib/auth";
import { getScores, getDefenseGrouped, submitDefenseDetail, updateScore } from "@/lib/api";
import type { Score, DefenseGroupedArrangement, DefenseGroupedMember, DefenseGroupedStudent } from "@/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "sonner";

/* ──────────── 答辩安排分组卡片 ──────────── */

function DefenseArrangementCard({
  arrangement,
  currentTeacherId,
  onRefresh,
}: {
  arrangement: DefenseGroupedArrangement;
  currentTeacherId: string;
  onRefresh: () => void;
}) {
  const { committee, students, arrangement_id, location, defense_time, group_no } = arrangement;
  const [saving, setSaving] = useState<Record<string, boolean>>({});
  // scoreInputs[student_id][teacher_id] = string
  const [scoreInputs, setScoreInputs] = useState<Record<string, Record<string, string>>>({});
  // commentInputs[student_id][teacher_id] = string
  const [commentInputs, setCommentInputs] = useState<Record<string, Record<string, string>>>({});

  // 格式化时间显示
  const timeDisplay = defense_time
    ? new Date(defense_time).toLocaleString("zh-CN", {
        year: "numeric", month: "2-digit", day: "2-digit",
        hour: "2-digit", minute: "2-digit",
      })
    : "待定";

  async function saveForStudentTeacher(
    studentId: string,
    teacherId: string,
    currentDetailMap: Record<string, { score: string; comment: string | null } | null>
  ) {
    const key = `${studentId}_${teacherId}`;
    const v = parseFloat(scoreInputs[studentId]?.[teacherId] ?? "");
    if (isNaN(v) || v < 0 || v > 100) {
      toast.error("请输入 0–100 之间的分数");
      return;
    }
    setSaving((prev) => ({ ...prev, [key]: true }));
    try {
      await submitDefenseDetail(studentId, v, commentInputs[studentId]?.[teacherId] || "");
      toast.success("打分已保存");
      // 清空输入
      setScoreInputs((prev) => {
        const next = { ...prev };
        if (next[studentId]) {
          const inner = { ...next[studentId] };
          delete inner[teacherId];
          next[studentId] = inner;
        }
        return next;
      });
      setCommentInputs((prev) => {
        const next = { ...prev };
        if (next[studentId]) {
          const inner = { ...next[studentId] };
          delete inner[teacherId];
          next[studentId] = inner;
        }
        return next;
      });
      onRefresh();
    } catch (ex: unknown) {
      toast.error(ex instanceof Error ? ex.message : "保存失败");
    } finally {
      setSaving((prev) => ({ ...prev, [key]: false }));
    }
  }

  return (
    <Card className="border">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base">
            答辩组 {group_no} · {location}
          </CardTitle>
          <span className="text-sm text-gray-500 dark:text-muted-foreground">{timeDisplay}</span>
        </div>
        {/* 委员会成员 */}
        <div className="flex flex-wrap gap-1.5 pt-1">
          <span className="text-xs text-gray-400 dark:text-muted-foreground mr-1">评委：</span>
          {committee.map((m: DefenseGroupedMember) => (
            <span
              key={m.teacher_id}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300"
            >
              {m.name || m.teacher_id}
              <span className="text-[10px] opacity-60">{m.role}</span>
            </span>
          ))}
          <span className="text-xs text-gray-400 dark:text-muted-foreground ml-auto">
            {students.length} 名学生
          </span>
        </div>
      </CardHeader>

      <CardContent className="pt-0">
        <div className="divide-y divide-gray-100 dark:divide-gray-800">
          {students.map((s: DefenseGroupedStudent) => {
            const detailMap = s.detail_map ?? {};
            const scoredCount = Object.values(detailMap).filter((v) => v !== null).length;
            return (
              <div key={s.student_id} className="py-2 first:pt-0 last:pb-0">
                {/* 学生信息行 */}
                <div className="flex items-center justify-between mb-1.5">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium truncate">
                      {s.student_name || "-"}（{s.student_id}）
                    </p>
                    <p className="text-xs text-gray-400 dark:text-muted-foreground">
                      {s.student_major || "-"} | {s.student_class || "-"}
                    </p>
                  </div>
                  <div className="text-right shrink-0 ml-2">
                    <p className="text-sm font-bold text-blue-600 dark:text-blue-400">
                      {s.defense_score ?? "-"}
                    </p>
                    <p className="text-xs text-gray-400 dark:text-muted-foreground">
                      {scoredCount}/{committee.length} 人
                    </p>
                  </div>
                </div>

                {/* 每位委员的评分行 */}
                <div className="space-y-1.5">
                  {committee.map((m: DefenseGroupedMember) => {
                    const saved = detailMap[m.teacher_id];
                    const key = `${s.student_id}_${m.teacher_id}`;
                    const isSaving = saving[key];
                    const isMe = m.teacher_id === currentTeacherId;

                    // 其他委员已打分：只读展示
                    if (!isMe && saved) {
                      return (
                        <div key={m.teacher_id} className="flex items-center gap-1.5 ml-1">
                          <span className="text-xs text-gray-400 dark:text-muted-foreground w-16 shrink-0 truncate">
                            {m.name || m.teacher_id}
                          </span>
                          <span className="text-xs font-semibold text-green-600 dark:text-green-400 shrink-0">
                            {saved.score}
                          </span>
                          {saved.comment && (
                            <span className="text-xs text-gray-400 dark:text-muted-foreground truncate">
                              — {saved.comment}
                            </span>
                          )}
                        </div>
                      );
                    }

                    // 其他委员未打分：占位提示
                    if (!isMe && !saved) {
                      return (
                        <div key={m.teacher_id} className="flex items-center gap-1.5 ml-1">
                          <span className="text-xs text-gray-400 dark:text-muted-foreground w-16 shrink-0 truncate">
                            {m.name || m.teacher_id}
                          </span>
                          <span className="text-xs text-gray-300 dark:text-gray-600">未评</span>
                        </div>
                      );
                    }

                    // 当前教师：已打分则只读，未打分则可输入（提交后不可修改）
                    if (isMe && saved) {
                      return (
                        <div key={m.teacher_id} className="flex items-center gap-1.5 ml-1">
                          <span className="text-xs text-primary w-16 shrink-0 truncate font-medium">
                            {m.name || m.teacher_id}（我）
                          </span>
                          <span className="text-xs font-semibold text-green-600 dark:text-green-400 shrink-0">
                            {saved.score}
                          </span>
                          {saved.comment && (
                            <span className="text-xs text-gray-400 dark:text-muted-foreground truncate">
                              — {saved.comment}
                            </span>
                          )}
                        </div>
                      );
                    }

                    // 当前教师：未打分，可编辑
                    return (
                      <div
                        key={m.teacher_id}
                        className="flex items-center gap-1.5 ml-1"
                      >
                        <span className="text-xs text-primary w-16 shrink-0 truncate font-medium">
                          {m.name || m.teacher_id}（我）
                        </span>
                        <div className="flex items-center gap-1.5 flex-1 min-w-0">
                            <Input
                              type="number"
                              min={0}
                              max={100}
                              step={0.5}
                              placeholder="分数"
                              className="h-7 w-16 text-xs"
                              value={scoreInputs[s.student_id]?.[m.teacher_id] ?? ""}
                              onChange={(e) =>
                                setScoreInputs((prev) => ({
                                  ...prev,
                                  [s.student_id]: {
                                    ...(prev[s.student_id] || {}),
                                    [m.teacher_id]: e.target.value,
                                  },
                                }))
                              }
                            />
                            <Textarea
                              placeholder="评语"
                              className="h-7 flex-1 text-xs resize-none"
                              rows={1}
                              value={commentInputs[s.student_id]?.[m.teacher_id] ?? ""}
                              onChange={(e) =>
                                setCommentInputs((prev) => ({
                                  ...prev,
                                  [s.student_id]: {
                                    ...(prev[s.student_id] || {}),
                                    [m.teacher_id]: e.target.value,
                                  },
                                }))
                              }
                            />
                            <Button
                              size="sm"
                              className="h-7 text-xs px-2 shrink-0"
                              disabled={isSaving}
                              onClick={() =>
                                saveForStudentTeacher(s.student_id, m.teacher_id, detailMap)
                              }
                            >
                              {isSaving ? "..." : "打分"}
                            </Button>
                          </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

/* ──────────── 原成绩录入卡片（指导教师 / 评阅教师）──────────── */

function ScoreCard({
  label,
  field,
  scores,
  onRefresh,
}: {
  label: string;
  field: "supervisor_score" | "reviewer_score" | "defense_score";
  scores: Score[];
  onRefresh: () => void;
}) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");

  async function save(studentId: string) {
    const v = parseFloat(values[studentId]);
    if (isNaN(v) || v < 0 || v > 100) {
      setErr("请输入 0–100 之间的分数");
      return;
    }
    setErr("");
    setMsg("");
    try {
      await updateScore(studentId, { [field]: v });
      setMsg("成绩已保存");
      setValues({});
      onRefresh();
    } catch (ex: unknown) {
      setErr(ex instanceof Error ? ex.message : "保存失败");
    }
  }

  return (
    <div className="space-y-3">
      {msg && <Alert><AlertDescription>{msg}</AlertDescription></Alert>}
      {err && <Alert variant="destructive"><AlertDescription>{err}</AlertDescription></Alert>}

      <h3 className="text-lg font-semibold">{label}</h3>
      {scores.length === 0 ? (
        <p className="text-gray-400 dark:text-muted-foreground text-sm">暂无相关学生</p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {scores.map((s) => (
            <Card key={s.student_id} className="border">
              <CardContent className="pt-4 flex items-center justify-between">
                <div className="min-w-0 flex-1 mr-3">
                  <p className="font-medium truncate">
                    {s.student_name || "-"}（{s.student_id}）
                  </p>
                  <p className="text-sm text-gray-500 dark:text-muted-foreground">
                    {s.student_gender || "-"}&nbsp;|&nbsp;{s.student_major || "-"}&nbsp;|&nbsp;{s.student_class || "-"}
                  </p>
                  <p className="text-xs text-gray-400 dark:text-muted-foreground">电话：{s.student_phone || "-"}&nbsp;&nbsp;邮箱：{s.student_email || "-"}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <p className="text-xs text-gray-400 dark:text-muted-foreground">
                      当前：{s[field] != null ? s[field] : "-"}
                    </p>
                    {s.final_score != null && (
                      <p className="text-xs text-blue-500 font-medium">
                        最终：{s.final_score} / {s.grade}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    step={0.5}
                    placeholder="分数"
                    className="w-20"
                    value={values[s.student_id] ?? ""}
                    onChange={(e) =>
                      setValues((prev) => ({
                        ...prev,
                        [s.student_id]: e.target.value,
                      }))
                    }
                  />
                  <Button size="sm" onClick={() => save(s.student_id)}>
                    保存
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

/* ──────────── 答辩 Tab 主组件 ──────────── */

function DefenseTab({ currentTeacherId }: { currentTeacherId: string }) {
  const [arrangements, setArrangements] = useState<DefenseGroupedArrangement[] | null>(null);
  const [loading, setLoading] = useState(true);

  function load() {
    setLoading(true);
    getDefenseGrouped()
      .then(setArrangements)
      .catch((e) => {
        toast.error(e instanceof Error ? e.message : "加载答辩数据失败");
      })
      .finally(() => setLoading(false));
  }

  useEffect(() => { load(); }, []);

  if (loading) return <Spinner />;

  if (!arrangements || arrangements.length === 0) {
    return (
      <div className="space-y-3">
        <h3 className="text-lg font-semibold">答辩成绩（委员独立打分）</h3>
        <p className="text-gray-400 dark:text-muted-foreground text-sm">
          您暂未分配到任何答辩组
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <h3 className="text-lg font-semibold">答辩成绩（委员独立打分）</h3>
      <div className="space-y-4">
        {arrangements.map((a) => (
          <DefenseArrangementCard
            key={a.arrangement_id}
            arrangement={a}
            currentTeacherId={currentTeacherId}
            onRefresh={load}
          />
        ))}
      </div>
    </div>
  );
}

/* ──────────── 主页面 ──────────── */

export default function ScoreEntry() {
  const { user } = useAuth();
  const currentTeacherId = user?.uid || "";
  const {
    data: supervisorScores,
    loading: load1,
    refresh: r1,
  } = useData<Score[]>(() => getScores("supervisor"), []);
  const {
    data: reviewerScores,
    loading: load2,
    refresh: r2,
  } = useData<Score[]>(() => getScores("reviewer"), []);

  if (load1 || load2) return <Spinner />;

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold">成绩录入</h2>

      <Tabs defaultValue="supervisor">
        <TabsList className="mb-4">
          <TabsTrigger value="supervisor">
            指导教师评分
            {(supervisorScores?.length ?? 0) > 0 && (
              <span className="ml-1 text-xs bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 px-1.5 rounded-full">
                {supervisorScores!.length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="reviewer">
            评阅教师评分
            {(reviewerScores?.length ?? 0) > 0 && (
              <span className="ml-1 text-xs bg-amber-100 dark:bg-amber-900 text-amber-700 dark:text-amber-300 px-1.5 rounded-full">
                {reviewerScores!.length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="defense">
            答辩成绩（分组）
          </TabsTrigger>
        </TabsList>

        <TabsContent value="supervisor">
          <ScoreCard
            label="指导教师评分"
            field="supervisor_score"
            scores={supervisorScores ?? []}
            onRefresh={r1}
          />
        </TabsContent>
        <TabsContent value="reviewer">
          <ScoreCard
            label="评阅教师评分"
            field="reviewer_score"
            scores={reviewerScores ?? []}
            onRefresh={r2}
          />
        </TabsContent>
        <TabsContent value="defense">
          <DefenseTab currentTeacherId={currentTeacherId} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
