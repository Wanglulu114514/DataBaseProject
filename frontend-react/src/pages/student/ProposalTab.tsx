// pages/student/ProposalTab.tsx — 开题报告
// 流程锁：必须已有【已通过】的选题申请 + 截止日期窗口期检查
import { useState, useEffect } from "react";
import { useData } from "@/lib/hooks";
import { getProposals, uploadProposal, getApplications, checkDeadline } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Spinner } from "@/components/ui/spinner";

export default function ProposalTab() {
  const { data, loading, refresh }       = useData(getProposals, []);
  const { data: apps, loading: appLoading } = useData(getApplications, []);
  const [file, setFile] = useState<File | null>(null);
  const [msg, setMsg]   = useState("");
  const [err, setErr]   = useState("");

  const [deadlineInfo, setDeadlineInfo] = useState<{ in_window: boolean; msg: string } | null>(null);
  const [deadlineLoading, setDeadlineLoading] = useState(true);

  useEffect(() => {
    checkDeadline("proposal")
      .then((r) => setDeadlineInfo(r))
      .catch(() => setDeadlineInfo({ in_window: true, msg: "" }))
      .finally(() => setDeadlineLoading(false));
  }, []);

  if (loading || appLoading || deadlineLoading) return <Spinner />;

  // 检查是否有已通过的选题
  const hasApprovedTopic = apps?.some((a) => a.status === "已通过") ?? false;

  // 若无选题，显示流程锁提示
  if (!hasApprovedTopic) {
    return (
      <Alert>
        <AlertDescription>
          🔒 <strong>尚未完成选题</strong>：请先前往「课题选题」Tab 完成选题并等待教师确认后，再提交开题报告。
        </AlertDescription>
      </Alert>
    );
  }

  const existing = data?.[0];
  const submitted = existing && existing.status !== "退回";
  const canSubmit = deadlineInfo?.in_window !== false;

  async function doUpload() {
    if (!canSubmit) {
      setErr(deadlineInfo?.msg || "当前不在提交窗口内");
      return;
    }
    if (!file) { setErr("请选择文件"); return; }
    setMsg(""); setErr("");
    try {
      const r = await uploadProposal(file);
      setMsg(r.msg || "上传成功");
      refresh();
    } catch (ex: unknown) {
      setErr(ex instanceof Error ? ex.message : "上传失败");
    }
  }

  return (
    <div className="space-y-4">
      {msg && <Alert><AlertDescription>{msg}</AlertDescription></Alert>}
      {err && <Alert variant="destructive"><AlertDescription>{err}</AlertDescription></Alert>}

      {deadlineInfo && !deadlineInfo.in_window && !submitted && (
        <Alert variant="destructive">
          <AlertDescription>
            {deadlineInfo.msg || "当前不在开题报告提交窗口内，无法提交。"}
          </AlertDescription>
        </Alert>
      )}

      {submitted ? (
        <Card>
          <CardHeader><CardTitle>开题报告状态</CardTitle></CardHeader>
          <CardContent>
            <p><Badge>{existing.status}</Badge></p>
            {existing.comment && (
              <p className="mt-2 text-sm text-gray-600">批注：{existing.comment}</p>
            )}
            {existing.status === "退回" && (
              <p className="mt-1 text-xs text-gray-400">报告已退回，请重新上传修改后的版本。</p>
            )}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader><CardTitle>上传开题报告</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            {existing?.status === "退回" && (
              <Alert variant="destructive">
                <AlertDescription>报告已被退回，请修改后重新上传。批注：{existing.comment}</AlertDescription>
              </Alert>
            )}
            <input
              type="file" accept=".pdf,.doc,.docx"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              disabled={!canSubmit}
            />
            <Button onClick={doUpload} disabled={!canSubmit}>
              上传开题报告
            </Button>
            {deadlineInfo?.deadline && canSubmit && (
              <p className="text-xs text-muted-foreground">
                截止时间：{new Date(deadlineInfo.deadline.end_time).toLocaleString("zh-CN")}
              </p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
