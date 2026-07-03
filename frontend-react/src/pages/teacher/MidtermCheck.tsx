// pages/teacher/MidtermCheck.tsx — 中期检查
import { useState, useEffect, useMemo } from "react";
import { useData } from "@/lib/hooks";
import { getMidterm, createMidterm, searchMidtermStudents } from "@/lib/api";
import type { MidtermCheck as MC } from "@/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Spinner } from "@/components/ui/spinner";
import { Input } from "@/components/ui/input";

interface StudentSummary {
  student_id: string;
  name: string;
  major_name: string;
  class_name: string;
  has_record: boolean;
  conclusion: string | null;
}

export default function MidtermCheckPage() {
  const { data: records, loading, refresh } = useData<MC[]>(getMidterm, []);

  // 该教师的所有指导学生
  const [allStudents, setAllStudents] = useState<StudentSummary[]>([]);
  const [studentsLoading, setStudentsLoading] = useState(true);

  // 搜索过滤
  const [searchQ, setSearchQ] = useState("");

  // 当前选中的学生
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // 表单
  const [progress, setProgress] = useState("");
  const [problems, setProblems] = useState("");
  const [conclusion, setConclusion] = useState("通过");
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");

  // 加载该教师的所有指导学生，并与已有记录合并
  useEffect(() => {
    setStudentsLoading(true);
    searchMidtermStudents("")
      .then((list) => {
        const recordMap = new Map(
          (records ?? []).map((r) => [r.student_id, r.conclusion])
        );
        const summary: StudentSummary[] = list.map((s) => ({
          student_id: s.student_id,
          name: s.name,
          major_name: s.major,
          class_name: s.class_name,
          has_record: recordMap.has(s.student_id),
          conclusion: recordMap.get(s.student_id) ?? null,
        }));
        setAllStudents(summary);
      })
      .catch(() => setAllStudents([]))
      .finally(() => setStudentsLoading(false));
  }, [records]);

  // 过滤学生列表（客户端搜索）
  const filtered = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    if (!q) return allStudents;
    return allStudents.filter(
      (s) =>
        s.student_id.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q)
    );
  }, [allStudents, searchQ]);

  const selected = allStudents.find((s) => s.student_id === selectedId);

  async function doCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedId) { setErr("请先选择学生"); return; }
    setErr(""); setMsg("");
    try {
      const r = await createMidterm({
        student_id: selectedId,
        progress_desc: progress,
        problems,
        conclusion,
      });
      setMsg(r.msg || "记录已保存");
      setProgress(""); setProblems(""); setConclusion("通过");
      setSelectedId(null);
      refresh();
    } catch (ex: unknown) {
      setErr(ex instanceof Error ? ex.message : "创建失败");
    }
  }

  if (loading || studentsLoading) return <Spinner />;

  return (
    <div className="space-y-6">
      {msg && <Alert><AlertDescription>{msg}</AlertDescription></Alert>}
      {err && <Alert variant="destructive"><AlertDescription>{err}</AlertDescription></Alert>}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 左侧：学生列表 */}
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="text-base">选择学生</CardTitle>
            <Input
              placeholder="搜索学号 / 姓名…"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              className="mt-2"
            />
          </CardHeader>
          <CardContent className="max-h-96 overflow-y-auto">
            {filtered.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">无匹配学生</p>
            ) : (
              <div className="space-y-1">
                {filtered.map((s) => (
                  <button
                    key={s.student_id}
                    type="button"
                    onClick={() => {
                      setSelectedId(s.student_id);
                      setErr(""); setMsg("");
                    }}
                    className={`w-full text-left px-3 py-2 rounded-md border text-sm transition-colors ${
                      selectedId === s.student_id
                        ? "bg-blue-50 border-blue-300"
                        : "hover:bg-muted/50 border-transparent"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate">
                        <span className="font-medium">{s.student_id}</span>
                        <span className="mx-1">—</span>
                        <span>{s.name}</span>
                      </span>
                      {s.has_record ? (
                        <Badge variant="outline" className="text-xs shrink-0">{s.conclusion}</Badge>
                      ) : (
                        <span className="text-xs text-muted-foreground shrink-0">未填写</span>
                      )}
                    </div>
                    {(s.major_name || s.class_name) && (
                      <div className="text-xs text-muted-foreground mt-0.5 truncate">
                        {s.major_name} {s.class_name}
                      </div>
                    )}
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* 右侧：填写表单 */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">
              填写中期检查
              {selected && (
                <span className="text-sm font-normal text-muted-foreground ml-2">
                  {selected.student_id} — {selected.name}
                </span>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {!selectedId ? (
              <p className="text-sm text-muted-foreground py-8 text-center">请在左侧选择学生</p>
            ) : (
              <form onSubmit={doCreate} className="space-y-4">
                <div className="space-y-2">
                  <Label>完成情况</Label>
                  <Textarea
                    value={progress}
                    onChange={(e) => setProgress(e.target.value)}
                    rows={4}
                    placeholder="学生当前进度描述…"
                  />
                </div>
                <div className="space-y-2">
                  <Label>存在问题</Label>
                  <Textarea
                    value={problems}
                    onChange={(e) => setProblems(e.target.value)}
                    rows={3}
                    placeholder="存在的问题…"
                  />
                </div>
                <div className="space-y-2">
                  <Label>结论</Label>
                  <select
                    value={conclusion}
                    onChange={(e) => setConclusion(e.target.value)}
                    className="w-full rounded-md border px-3 py-2 text-sm"
                  >
                    {["通过", "需整改", "不通过"].map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div className="flex gap-2">
                  <Button type="submit">提交检查记录</Button>
                  {selected?.has_record && (
                    <Badge variant="outline" className="self-center">
                      该生已有「{selected.conclusion}」记录
                    </Badge>
                  )}
                </div>
              </form>
            )}
          </CardContent>
        </Card>
      </div>

      {/* 已有记录表格 */}
      <Card>
        <CardHeader><CardTitle>检查记录</CardTitle></CardHeader>
        <CardContent>
          {(records?.length ?? 0) === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">暂无记录</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>学号</TableHead>
                  <TableHead>姓名</TableHead>
                  <TableHead>时间</TableHead>
                  <TableHead>结论</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {records?.map((m) => (
                  <TableRow key={m.check_id}>
                    <TableCell className="font-mono text-xs">{m.student_id}</TableCell>
                    <TableCell className="font-medium">{m.student_name || "-"}</TableCell>
                    <TableCell>{m.check_time?.slice(0, 10)}</TableCell>
                    <TableCell><Badge>{m.conclusion}</Badge></TableCell>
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
