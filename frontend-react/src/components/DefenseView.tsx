// components/DefenseView.tsx — 答辩安排查看（学生/教师共用）
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useData } from "@/lib/hooks";
import { getDefense } from "@/lib/api";
import type { Defense } from "@/types";

function formatTime(iso: string) {
  try { return new Date(iso).toLocaleString("zh-CN"); }
  catch { return iso; }
}

export default function DefenseView() {
  const { data, loading, error } = useData<Defense[]>(getDefense, []);

  if (loading) return <Spinner />;
  if (error) return <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>;

  const list = data ?? [];

  if (list.length === 0) {
    return (
      <div className="py-12 text-center text-gray-400">
        <p className="text-lg">暂无答辩安排</p>
        <p className="text-sm mt-1">答辩安排由管理员统一创建</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {list.map((d) => (
        <Card key={d.arrangement_id}>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">
                <Badge variant="outline" className="mr-2">第 {d.group_no} 组</Badge>
                {formatTime(d.defense_time)}
              </CardTitle>
            </div>
            <p className="text-sm text-gray-500">📍 {d.location}</p>
          </CardHeader>
          <CardContent>
            <div className="grid md:grid-cols-2 gap-4">
              {/* 答辩学生 */}
              <div>
                <p className="text-sm font-medium text-gray-600 mb-2">
                  答辩学生（{d.students?.length ?? 0} 人）
                </p>
                {d.students?.length ? (
                  <div className="flex flex-wrap gap-1.5">
                    {d.students.map((s) => (
                      <Badge key={s.id} variant="secondary" className="text-xs">
                        {s.name} ({s.id})
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-gray-400">暂无</p>
                )}
              </div>
              {/* 答辩委员 */}
              <div>
                <p className="text-sm font-medium text-gray-600 mb-2">
                  答辩委员（{d.teachers?.length ?? 0} 人）
                </p>
                {d.teachers?.length ? (
                  <div className="flex flex-wrap gap-1.5">
                    {d.teachers.map((t) => (
                      <Badge key={t.id} variant="outline" className="text-xs">
                        {t.name} ({t.id})
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-gray-400">暂无</p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
