// pages/admin/TopicReview.tsx — 课题审核
import { useData } from "@/lib/hooks";
import { getTopics, updateTopic } from "@/lib/api";
import type { Topic } from "@/types";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useState } from "react";

export default function TopicReview() {
  const { data, loading, refresh } = useData<Topic[]>(() => getTopics("待审核"), []);
  const [err, setErr] = useState("");
  const [confirmTarget, setConfirmTarget] = useState<{ topicId: number; status: string; title: string } | null>(null);

  if (loading) return <Spinner />;

  async function executeReview() {
    if (!confirmTarget) return;
    setErr("");
    try {
      await updateTopic(confirmTarget.topicId, { status: confirmTarget.status } as Partial<Topic>);
      toast.success(confirmTarget.status === "已发布" ? "课题已发布" : "课题已拒绝");
      setConfirmTarget(null);
      refresh();
    } catch (ex: unknown) {
      const msg = ex instanceof Error ? ex.message : "操作失败";
      toast.error(msg);
      setConfirmTarget(null);
    }
  }

  return (
    <div className="space-y-4">
      {err && <Alert variant="destructive"><AlertDescription>{err}</AlertDescription></Alert>}
      <h2 className="text-lg font-semibold">课题审核</h2>
      {(data?.length ?? 0) === 0 ? (
        <p className="text-gray-400 dark:text-muted-foreground">暂无待审核课题</p>
      ) : (
        data?.map((t) => (
          <Card key={t.topic_id}>
            <CardContent className="pt-4">
              <div className="flex items-start justify-between">
                <div>
                  <Badge className="mb-1">{t.type}</Badge>
                  <h4 className="font-semibold">{t.title}</h4>
                  <p className="text-sm text-gray-500 dark:text-muted-foreground mt-1">{t.description}</p>
                  <p className="text-xs text-gray-400 dark:text-muted-foreground mt-2">教师：{t.teacher_name} | 名额：{t.quota}</p>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => setConfirmTarget({ topicId: t.topic_id, status: "已发布", title: t.title })}>发布</Button>
                  <Button size="sm" variant="destructive" onClick={() => setConfirmTarget({ topicId: t.topic_id, status: "已完结", title: t.title })}>拒绝</Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))
      )}

      {/* 审核确认弹窗 */}
      <AlertDialog open={confirmTarget !== null} onOpenChange={() => setConfirmTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确认{confirmTarget?.status === "已发布" ? "发布" : "拒绝"}课题</AlertDialogTitle>
            <AlertDialogDescription>
              确定要{confirmTarget?.status === "已发布" ? "发布" : "拒绝"}课题「{confirmTarget?.title}」吗？
              {confirmTarget?.status === "已完结" && " 拒绝后该课题将被标记为已完结，教师无法继续使用。"}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction onClick={executeReview}>确认{confirmTarget?.status === "已发布" ? "发布" : "拒绝"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
