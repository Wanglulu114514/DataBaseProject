// pages/teacher/ApplicationReview.tsx — 选题审核
import { useState } from "react";
import { useData } from "@/lib/hooks";
import { getApplications, reviewApplication } from "@/lib/api";
import type { Application } from "@/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Spinner } from "@/components/ui/spinner";

export default function ApplicationReview() {
  const { data, loading, refresh } = useData<Application[]>(getApplications, []);
  const [err, setErr] = useState("");
  const [reasons, setReasons] = useState<Record<number, string>>({});

  if (loading) return <Spinner />;

  const pending = data?.filter((a) => a.status === "待确认") ?? [];
  const done = data?.filter((a) => a.status !== "待确认") ?? [];

  async function review(appId: number, status: string, reason = "") {
    setErr("");
    try {
      await reviewApplication(appId, status, reason);
      refresh();
    } catch (ex: unknown) {
      setErr(ex instanceof Error ? ex.message : "操作失败");
    }
  }

  return (
    <div className="space-y-6">
      {err && <Alert variant="destructive"><AlertDescription>{err}</AlertDescription></Alert>}

      <Card>
        <CardHeader><CardTitle>待审核申请 ({pending.length})</CardTitle></CardHeader>
        <CardContent>
          {pending.length === 0 ? (
            <p className="text-gray-400">暂无待审核申请</p>
          ) : (
            <div className="space-y-3">
              {pending.map((a) => (
                <Card key={a.app_id} className="border">
                  <CardContent className="pt-4">
                    <div className="mb-2">
                      <p className="font-semibold">{a.student_name}（{a.student_id}）</p>
                      <p className="text-sm text-gray-500">
                        {a.student_gender || "-"}&nbsp;|&nbsp;{a.student_major || "-"}&nbsp;|&nbsp;{a.student_class || "-"}
                      </p>
                      <p className="text-xs text-gray-400">电话：{a.student_phone || "-"}&nbsp;&nbsp;邮箱：{a.student_email || "-"}</p>
                      <p className="mt-1 text-sm">申请课题：<strong>{a.topic_title}</strong></p>
                      <p className="text-xs text-gray-400">{a.apply_time?.slice(0, 16)}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Input className="w-40" size={1} placeholder="拒绝原因（可选）"
                        value={reasons[a.app_id] ?? ""}
                        onChange={(e) => setReasons((p) => ({ ...p, [a.app_id]: e.target.value }))} />
                      <Button size="sm" onClick={() => review(a.app_id, "已通过")}>通过</Button>
                      <Button size="sm" variant="destructive"
                        onClick={() => review(a.app_id, "已拒绝", reasons[a.app_id] ?? "")}>拒绝</Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>已处理申请</CardTitle></CardHeader>
        <CardContent>
          {done.length === 0 ? (
            <p className="text-gray-400">暂无</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>学号</TableHead>
                  <TableHead>姓名</TableHead>
                  <TableHead>专业</TableHead>
                  <TableHead>课题</TableHead>
                  <TableHead>状态</TableHead>
                  <TableHead>原因</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {done.map((a) => (
                  <TableRow key={a.app_id}>
                    <TableCell>{a.student_id}</TableCell>
                    <TableCell>{a.student_name}</TableCell>
                    <TableCell>{a.student_major || "-"}</TableCell>
                    <TableCell>{a.topic_title}</TableCell>
                    <TableCell>
                      <Badge variant={a.status === "已通过" ? "default" : "destructive"}>{a.status}</Badge>
                    </TableCell>
                    <TableCell>{a.reason || "-"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
