// pages/student/ThesisTab.tsx
// 流程锁：必须已有【通过】的开题报告 + 截止日期窗口期检查
import { useState, useEffect } from "react";
import { useData } from "@/lib/hooks";
import { getThesis, uploadThesis, getProposals, checkDeadline } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Spinner } from "@/components/ui/spinner";
import { Badge } from "@/components/ui/badge";

export default function ThesisTab() {
  const { data, loading, refresh }         = useData(getThesis, []);
  const { data: proposals, loading: propLoading } = useData(getProposals, []);
  const [file, setFile]       = useState<File | null>(null);
  const [repoUrl, setRepoUrl] = useState("");
  const [abstract, setAbstract] = useState("");
  const [msg, setMsg]         = useState("");
  const [err, setErr]         = useState("");

  const [deadlineInfo, setDeadlineInfo] = useState<{ in_window: boolean; msg: string; deadline: { end_time: string } | null } | null>(null);
  const [deadlineLoading, setDeadlineLoading] = useState(true);

  useEffect(() => {
    checkDeadline("thesis")
      .then((r) => setDeadlineInfo(r))
      .catch(() => setDeadlineInfo({ in_window: true, msg: "", deadline: null }))
      .finally(() => setDeadlineLoading(false));
  }, []);

  if (loading || propLoading || deadlineLoading) return <Spinner />;

  // 检查开题报告是否已通过
  const proposal        = proposals?.[0];
  const proposalPassed  = proposal?.status === "通过";

  if (!proposalPassed) {
    const hint = !proposal
      ? "尚未提交开题报告"
      : proposal.status === "待审核"
        ? "开题报告正在审核中，请等待审核通过后再提交论文"
        : "开题报告已被退回，请修改后重新提交并等待审核通过";
    return (
      <Alert>
        <AlertDescription>
          🔒 <strong>{hint}</strong>：开题报告审核通过后方可提交论文。
        </AlertDescription>
      </Alert>
    );
  }

  const existing = data?.[0];
  const canSubmit = deadlineInfo?.in_window !== false;

  async function doUpload() {
    if (!canSubmit) {
      setErr(deadlineInfo?.msg || "当前不在提交窗口内");
      return;
    }
    if (!file) { setErr("请选择论文文件"); return; }
    setMsg(""); setErr("");
    try {
      const r = await uploadThesis(file, repoUrl, abstract);
      setMsg(r.msg || "提交成功");
      refresh();
    } catch (ex: unknown) {
      setErr(ex instanceof Error ? ex.message : "提交失败");
    }
  }

  if (existing) {
    return (
      <Card>
        <CardHeader><CardTitle>论文提交状态</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          <p>课题：{existing.topic_title}</p>
          <p>提交时间：{existing.submit_time?.slice(0, 16)}</p>
          <p>评阅教师：<Badge variant="outline">{existing.reviewer_name || "待分配"}</Badge></p>
          {existing.abstract && <p className="text-sm text-gray-500 mt-2">摘要：{existing.abstract}</p>}
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {msg && <Alert><AlertDescription>{msg}</AlertDescription></Alert>}
      {err && <Alert variant="destructive"><AlertDescription>{err}</AlertDescription></Alert>}

      {deadlineInfo && !deadlineInfo.in_window && (
        <Alert variant="destructive">
          <AlertDescription>
            {deadlineInfo.msg || "当前不在论文提交窗口内，无法提交。"}
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader><CardTitle>提交论文</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>论文文件 *</Label>
            <input type="file" accept=".pdf,.doc,.docx,.zip,.rar"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              disabled={!canSubmit}
            />
          </div>
          <div className="space-y-2">
            <Label>代码仓库地址（选填）</Label>
            <Input value={repoUrl} onChange={(e) => setRepoUrl(e.target.value)} placeholder="https://github.com/..." disabled={!canSubmit} />
          </div>
          <div className="space-y-2">
            <Label>论文摘要（选填）</Label>
            <Textarea value={abstract} onChange={(e) => setAbstract(e.target.value)} rows={4} disabled={!canSubmit} />
          </div>
          <Button onClick={doUpload} disabled={!canSubmit}>提交论文</Button>
          {deadlineInfo?.deadline && canSubmit && (
            <p className="text-xs text-muted-foreground">
              截止时间：{new Date(deadlineInfo.deadline.end_time).toLocaleString("zh-CN")}
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
