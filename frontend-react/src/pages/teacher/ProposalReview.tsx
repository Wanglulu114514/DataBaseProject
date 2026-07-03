// pages/teacher/ProposalReview.tsx — 开题审核
import { useState } from "react";
import { useData } from "@/lib/hooks";
import { getProposals, reviewProposal, downloadProposal } from "@/lib/api";
import type { Proposal } from "@/types";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Spinner } from "@/components/ui/spinner";
import { Download } from "lucide-react";

export default function ProposalReview() {
  const { data, loading, refresh } = useData<Proposal[]>(getProposals, []);
  const [comments, setComments]   = useState<Record<number, string>>({});
  const [err, setErr]             = useState("");
  const [dlErr, setDlErr]         = useState<Record<number, string>>({});

  if (loading) return <Spinner />;

  const pending = data?.filter((p) => p.status === "待审核") ?? [];

  async function review(proposalId: number, status: string) {
    setErr("");
    try {
      await reviewProposal(proposalId, status, comments[proposalId] ?? "");
      refresh();
    } catch (ex: unknown) {
      setErr(ex instanceof Error ? ex.message : "操作失败");
    }
  }

  async function download(p: Proposal) {
    setDlErr((prev) => ({ ...prev, [p.proposal_id]: "" }));
    try {
      // 用学生姓名或 ID 作为下载文件名
      const ext = p.file_path?.split(".").pop() ?? "pdf";
      await downloadProposal(
        p.proposal_id,
        `开题报告_${p.student_name ?? p.student_id}.${ext}`
      );
    } catch (ex: unknown) {
      setDlErr((prev) => ({
        ...prev,
        [p.proposal_id]: ex instanceof Error ? ex.message : "下载失败",
      }));
    }
  }

  return (
    <div className="space-y-4">
      {err && <Alert variant="destructive"><AlertDescription>{err}</AlertDescription></Alert>}
      <h2 className="text-lg font-semibold">待审核开题报告</h2>
      {pending.length === 0 ? (
        <p className="text-gray-400">暂无待审核</p>
      ) : (
        pending.map((p) => (
          <Card key={p.proposal_id}>
            <CardContent className="pt-4 space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-semibold">{p.student_name ?? p.student_id}</p>
                  <p className="text-xs text-gray-400">提交时间：{p.submit_time?.slice(0, 10)}</p>
                  {p.file_path && (
                    <p className="text-xs text-gray-400">文件：{p.file_path.split("/").pop()}</p>
                  )}
                </div>
                {/* 下载按钮 */}
                {p.file_path && (
                  <Button
                    size="sm" variant="outline"
                    onClick={() => download(p)}
                    className="flex items-center gap-1 shrink-0"
                  >
                    <Download className="h-4 w-4" />
                    下载报告
                  </Button>
                )}
              </div>
              {dlErr[p.proposal_id] && (
                <Alert variant="destructive">
                  <AlertDescription>{dlErr[p.proposal_id]}</AlertDescription>
                </Alert>
              )}
              <Textarea
                placeholder="批注（可选）" rows={2}
                value={comments[p.proposal_id] ?? ""}
                onChange={(e) => setComments((prev) => ({ ...prev, [p.proposal_id]: e.target.value }))}
              />
              <div className="flex gap-2">
                <Button size="sm" onClick={() => review(p.proposal_id, "通过")}>通过</Button>
                <Button size="sm" variant="outline" onClick={() => review(p.proposal_id, "退回")}>退回</Button>
              </div>
            </CardContent>
          </Card>
        ))
      )}

      {/* 全部记录 */}
      <h3 className="text-md font-semibold mt-6">全部开题报告</h3>
      <div className="grid gap-3 md:grid-cols-2">
        {data?.map((p) => (
          <Card key={p.proposal_id} className="border">
            <CardContent className="pt-4 space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">{p.student_name ?? p.student_id}</p>
                  <p className="text-sm text-gray-500">{p.submit_time?.slice(0, 16)}</p>
                  <Badge
                    variant={
                      p.status === "通过" ? "default"
                      : p.status === "退回" ? "destructive"
                      : "outline"
                    }
                  >
                    {p.status}
                  </Badge>
                </div>
                {p.file_path && (
                  <Button
                    size="sm" variant="ghost"
                    onClick={() => download(p)}
                    className="flex items-center gap-1 text-xs"
                  >
                    <Download className="h-3 w-3" />
                    下载
                  </Button>
                )}
              </div>
              {p.comment && <p className="text-xs text-gray-500">批注：{p.comment}</p>}
              {dlErr[p.proposal_id] && (
                <p className="text-xs text-red-500">{dlErr[p.proposal_id]}</p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
