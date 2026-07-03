// pages/teacher/ThesisReview.tsx — 教师端论文评阅
import { useData } from "@/lib/hooks";
import { getThesis, downloadThesis } from "@/lib/api";
import type { Thesis } from "@/types";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Spinner } from "@/components/ui/spinner";
import { Download } from "lucide-react";
import { useState } from "react";

export default function ThesisReview() {
  const { data, loading, refresh } = useData<Thesis[]>(getThesis, []);
  const [err, setErr] = useState("");
  const [downloading, setDownloading] = useState<number | null>(null);

  if (loading) return <Spinner />;

  async function handleDownload(t: Thesis) {
    setErr("");
    setDownloading(t.thesis_id);
    try {
      await downloadThesis(t.thesis_id, `论文_${t.student_name ?? t.student_id}.pdf`);
    } catch (ex: unknown) {
      setErr(ex instanceof Error ? ex.message : "下载失败");
    } finally {
      setDownloading(null);
    }
  }

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold">论文评阅</h2>
      {err && <Alert variant="destructive"><AlertDescription>{err}</AlertDescription></Alert>}

      {(data?.length ?? 0) === 0 ? (
        <p className="text-gray-400">暂无需要评阅的论文</p>
      ) : (
        <div className="grid gap-3">
          {data?.map((t) => (
            <Card key={t.thesis_id} className="border">
              <CardContent className="pt-4">
                <div className="flex items-start justify-between">
                  <div className="space-y-1 min-w-0 flex-1">
                    <p className="font-semibold">
                      {t.student_name ?? t.student_id}
                      <span className="text-gray-400 font-normal text-sm ml-2">
                        {t.student_id}
                      </span>
                    </p>
                    <p className="text-sm text-gray-600">
                      课题：{t.topic_title ?? "未关联"}
                    </p>
                    {t.abstract && (
                      <p className="text-xs text-gray-400 line-clamp-2 mt-1">
                        摘要：{t.abstract}
                      </p>
                    )}
                    <div className="flex gap-4 text-xs text-gray-400 mt-2">
                      <span>提交时间：{t.submit_time?.slice(0, 10) ?? "-"}</span>
                      {t.reviewer_name && <span>评阅教师：{t.reviewer_name}</span>}
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="shrink-0 ml-4"
                    onClick={() => handleDownload(t)}
                    disabled={downloading === t.thesis_id}
                  >
                    <Download className="w-4 h-4 mr-1" />
                    {downloading === t.thesis_id ? "下载中..." : "下载论文"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Button variant="ghost" size="sm" onClick={refresh} className="text-gray-400">
        刷新列表
      </Button>
    </div>
  );
}
