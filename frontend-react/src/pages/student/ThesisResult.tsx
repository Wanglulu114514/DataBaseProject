// pages/student/ThesisResult.tsx — 学生查看论文成果
import { useData } from "@/lib/hooks";
import { getThesis, downloadThesis } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default function ThesisResult() {
  const { data, loading } = useData(getThesis, []);
  if (loading) return <Spinner />;

  const t = data?.[0];

  if (!t) {
    return (
      <Alert>
        <AlertDescription>
          尚未提交论文。请在「论文提交」页面上传论文，审核通过后可在此查看。
        </AlertDescription>
      </Alert>
    );
  }

  async function doDownload() {
    try {
      const name = t!.file_path ? t!.file_path.replace(/^.*[\\/]/, "") : undefined;
      await downloadThesis(t!.thesis_id, name);
    } catch {
      // 下载失败静默处理
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>论文成果</span>
            <Button size="sm" onClick={doDownload}>下载论文</Button>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Info label="课题" value={t.topic_title} />
            <Info label="提交时间" value={t.submit_time?.slice(0, 16)} />
            <Info label="评阅教师">
              <Badge variant="secondary">{t.reviewer_name || "待分配"}</Badge>
            </Info>
            <Info label="代码仓库">
              {t.repo_url ? (
                <a href={t.repo_url} target="_blank" rel="noreferrer"
                  className="text-blue-600 underline text-sm break-all">
                  {t.repo_url}
                </a>
              ) : (
                <span className="text-gray-400 dark:text-muted-foreground text-sm">未填写</span>
              )}
            </Info>
          </div>
          {t.abstract && (
            <div>
              <p className="text-sm font-medium text-gray-600 dark:text-gray-300 mb-1">摘要</p>
              <p className="text-sm text-gray-700 dark:text-gray-200 leading-relaxed whitespace-pre-wrap">{t.abstract}</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Info({ label, value, children }: { label: string; value?: string; children?: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs text-gray-400 dark:text-muted-foreground mb-0.5">{label}</p>
      {children ?? <p className="text-sm text-gray-800 dark:text-gray-200">{value ?? "-"}</p>}
    </div>
  );
}
