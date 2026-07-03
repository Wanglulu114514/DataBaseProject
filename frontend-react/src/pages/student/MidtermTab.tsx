// pages/student/MidtermTab.tsx
import { useData } from "@/lib/hooks";
import { getMidterm } from "@/lib/api";
import type { MidtermCheck } from "@/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";

export default function MidtermTab() {
  const { data, loading } = useData<MidtermCheck[]>(getMidterm, []);
  if (loading) return <Spinner />;

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold">中期检查记录</h2>
      {(data?.length ?? 0) === 0 ? (
        <p className="text-gray-400">暂无记录</p>
      ) : (
        data?.map((m, i) => (
          <Card key={i}>
            <CardHeader>
              <CardTitle className="text-base">{m.check_time?.slice(0, 10)} — {m.conclusion}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm"><strong>完成情况：</strong>{m.progress_desc || "-"}</p>
              <p className="text-sm mt-1"><strong>存在问题：</strong>{m.problems || "-"}</p>
              <p className="text-xs text-gray-400 mt-2">检查教师：{m.teacher_name}</p>
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
}
