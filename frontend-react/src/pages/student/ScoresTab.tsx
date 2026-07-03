// pages/student/ScoresTab.tsx — 成绩查看 + 申诉 + 答辩委员明细
import { useState, useEffect } from "react";
import { useData } from "@/lib/hooks";
import { getScores, getDefenseDetails, getAppeals, createAppeal, type Score, type AppealItem, type DefenseScoreInfo, ApiError } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "sonner";

export default function ScoresTab() {
  const { data: scores, loading } = useData<Score[]>(getScores, []);
  const [appeals, setAppeals] = useState<AppealItem[]>([]);
  const [appealsLoading, setAppealsLoading] = useState(false);
  const [defenseInfo, setDefenseInfo] = useState<DefenseScoreInfo | null>(null);
  const [defenseLoading, setDefenseLoading] = useState(false);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const score = scores?.[0];

  useEffect(() => {
    if (score) {
      setAppealsLoading(true);
      getAppeals().then(setAppeals).finally(() => setAppealsLoading(false));
      setDefenseLoading(true);
      getDefenseDetails(score.student_id)
        .then(setDefenseInfo)
        .catch(() => {})
        .finally(() => setDefenseLoading(false));
    }
  }, [score?.score_id]);

  if (loading) return <Spinner />;

  const scoreAppeals = appeals.filter(a => a.score_id === score?.score_id);
  const hasPending = scoreAppeals.some(a => a.status === "待处理");

  async function submitAppeal() {
    if (!reason.trim()) { toast.error("请输入申诉理由"); return; }
    if (!score) return;
    setSubmitting(true);
    try {
      await createAppeal(score.score_id, reason.trim());
      toast.success("申诉已提交，请等待管理员处理");
      setReason("");
      const updated = await getAppeals();
      setAppeals(updated);
    } catch (ex) {
      toast.error(ex instanceof ApiError ? ex.message : "提交失败");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold">成绩查看</h2>
      {!score ? (
        <p className="text-gray-400 dark:text-muted-foreground">暂无成绩</p>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-4">
            <MetricCard label="指导教师成绩" value={score.supervisor_score} />
            <MetricCard label="评阅教师成绩" value={score.reviewer_score} />
            <MetricCard label="答辩成绩" value={score.defense_score} />
            <MetricCard label="最终成绩" value={score.final_score} extra={score.grade} />
          </div>

          {/* 答辩委员打分明细 */}
          {defenseInfo && defenseInfo.committee && defenseInfo.committee.length > 0 && (
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm text-gray-500 dark:text-muted-foreground">答辩委员评分明细（平均：{defenseInfo.average ?? "-"}）</CardTitle></CardHeader>
              <CardContent>
                <div className="space-y-1">
                  {defenseInfo.committee.map((m) => {
                    const detail = defenseInfo.details?.find((d: { teacher_id: string }) => d.teacher_id === m.teacher_id);
                    return (
                      <div key={m.teacher_id} className="flex items-center justify-between py-1 border-b last:border-b-0 text-sm">
                        <span>
                          <span className="font-medium">{m.name}</span>
                          <span className="text-xs text-gray-400 dark:text-muted-foreground ml-1">（{m.role}）</span>
                        </span>
                        <span className={detail ? "font-semibold text-green-600 dark:text-green-400" : "text-gray-300 dark:text-muted-foreground"}>
                          {detail ? detail.score : "未评分"}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}

          {/* 评语展示 */}
          {(score.supervisor_comment || score.reviewer_comment || score.defense_comment) && (
            <div className="grid gap-4 md:grid-cols-3">
              {score.supervisor_comment && (
                <Card>
                  <CardHeader className="pb-2"><CardTitle className="text-sm text-gray-500 dark:text-muted-foreground">指导教师评语</CardTitle></CardHeader>
                  <CardContent><p className="text-sm">{score.supervisor_comment}</p></CardContent>
                </Card>
              )}
              {score.reviewer_comment && (
                <Card>
                  <CardHeader className="pb-2"><CardTitle className="text-sm text-gray-500 dark:text-muted-foreground">评阅教师评语</CardTitle></CardHeader>
                  <CardContent><p className="text-sm">{score.reviewer_comment}</p></CardContent>
                </Card>
              )}
              {score.defense_comment && (
                <Card>
                  <CardHeader className="pb-2"><CardTitle className="text-sm text-gray-500 dark:text-muted-foreground">答辩评语</CardTitle></CardHeader>
                  <CardContent><p className="text-sm">{score.defense_comment}</p></CardContent>
                </Card>
              )}
            </div>
          )}

          {/* 成绩申诉 */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">成绩申诉</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {appealsLoading ? (
                <Spinner />
              ) : hasPending ? (
                <p className="text-sm text-yellow-600 dark:text-yellow-400">您已有待处理的申诉，请等待管理员回复。</p>
              ) : (
                <div className="space-y-3">
                  <Textarea
                    placeholder="如对成绩有异议，请在此说明申诉理由..."
                    value={reason}
                    onChange={e => setReason(e.target.value)}
                    rows={3}
                  />
                  <Button onClick={submitAppeal} disabled={submitting || !reason.trim()}>
                    {submitting ? "提交中..." : "提交申诉"}
                  </Button>
                </div>
              )}

              {scoreAppeals.length > 0 && (
                <div className="mt-3 space-y-2">
                  <p className="text-sm font-medium">申诉记录</p>
                  {scoreAppeals.map(a => (
                    <div key={a.appeal_id} className="text-sm border rounded p-2 space-y-1">
                      <p><span className="text-gray-500 dark:text-muted-foreground">理由：</span>{a.reason}</p>
                      <p>
                        <span className="text-gray-500 dark:text-muted-foreground">状态：</span>
                        <span className={
                          a.status === "已受理" ? "text-green-600 font-medium" :
                          a.status === "已驳回" ? "text-red-600 font-medium" :
                          "text-yellow-600 font-medium"
                        }>{a.status}</span>
                      </p>
                      {a.response && <p><span className="text-gray-500 dark:text-muted-foreground">管理员回复：</span>{a.response}</p>}
                      <p className="text-xs text-gray-400 dark:text-muted-foreground">
                        {new Date(a.created_at).toLocaleString("zh-CN")}
                        {a.resolved_at && ` → 处理于 ${new Date(a.resolved_at).toLocaleString("zh-CN")}`}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

function MetricCard({ label, value, extra }: { label: string; value: number | string | null; extra?: string | null }) {
  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="text-sm text-gray-500 dark:text-muted-foreground">{label}</CardTitle></CardHeader>
      <CardContent>
        <p className="text-2xl font-bold">{value ?? "-"}</p>
        {extra && <p className="text-sm text-green-600 mt-1">{extra}</p>}
      </CardContent>
    </Card>
  );
}
