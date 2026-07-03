// pages/admin/DeadlineManagement.tsx — 截止日期管理（管理员端）
import { useState, useEffect, useCallback } from "react";
import {
  getDeadlines, createDeadline, updateDeadline, deleteDeadline,
  type DeadlineItem,
} from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
  DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "sonner";

const PHASE_LABELS: Record<string, string> = {
  topic_selection: "课题选题",
  proposal: "开题报告",
  midterm: "中期检查",
  thesis: "论文提交",
  defense: "答辩",
};

const PHASES = Object.entries(PHASE_LABELS);

function fmtTime(s: string | null | undefined): string {
  if (!s) return "-";
  const d = new Date(s);
  if (isNaN(d.getTime())) return s;
  return d.toLocaleString("zh-CN", {
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit",
  });
}

function statusOf(d: DeadlineItem): { label: string; variant: "default" | "outline" | "destructive" | "secondary" } {
  const now = new Date();
  const start = new Date(d.start_time);
  const end = new Date(d.end_time);
  if (now < start) return { label: "未开始", variant: "outline" };
  if (now > end) return { label: "已截止", variant: "destructive" };
  return { label: "进行中", variant: "default" };
}

function toLocalInput(s: string | null | undefined): string {
  if (!s) return "";
  const d = new Date(s);
  if (isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function DeadlineManagement() {
  const [list, setList] = useState<DeadlineItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<DeadlineItem | null>(null);
  const [form, setForm] = useState({
    phase: "proposal",
    academic_year: "",
    start_time: "",
    end_time: "",
  });
  const [saving, setSaving] = useState(false);
  const [formErr, setFormErr] = useState("");

  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getDeadlines();
      setList(data);
    } catch (ex: unknown) {
      setError(ex instanceof Error ? ex.message : "加载失败");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  function openCreate() {
    setEditing(null);
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const yearStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T08:00`;
    const end = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
    const endStr = `${end.getFullYear()}-${pad(end.getMonth() + 1)}-${pad(end.getDate())}T23:59`;
    setForm({
      phase: "proposal",
      academic_year: `${now.getFullYear()}-${now.getFullYear() + 1}`,
      start_time: yearStr,
      end_time: endStr,
    });
    setFormErr("");
    setDialogOpen(true);
  }

  function openEdit(d: DeadlineItem) {
    setEditing(d);
    setForm({
      phase: d.phase,
      academic_year: d.academic_year,
      start_time: toLocalInput(d.start_time),
      end_time: toLocalInput(d.end_time),
    });
    setFormErr("");
    setDialogOpen(true);
  }

  async function doSave() {
    if (!form.phase || !form.academic_year || !form.start_time || !form.end_time) {
      setFormErr("请填写完整信息");
      return;
    }
    const payload = {
      phase: form.phase,
      academic_year: form.academic_year,
      start_time: new Date(form.start_time).toISOString(),
      end_time: new Date(form.end_time).toISOString(),
    };
    if (new Date(payload.start_time) >= new Date(payload.end_time)) {
      setFormErr("开始时间必须早于截止时间");
      return;
    }
    setSaving(true);
    setFormErr("");
    try {
      if (editing) {
        await updateDeadline(editing.deadline_id, payload);
        toast.success("截止日期已更新");
      } else {
        await createDeadline(payload);
        toast.success("截止日期已创建");
      }
      setDialogOpen(false);
      await load();
    } catch (ex: unknown) {
      setFormErr(ex instanceof Error ? ex.message : "保存失败");
    } finally {
      setSaving(false);
    }
  }

  async function doDelete() {
    if (deleteId === null) return;
    setDeleting(true);
    try {
      await deleteDeadline(deleteId);
      toast.success("已删除");
      setDeleteId(null);
      await load();
    } catch (ex: unknown) {
      toast.error(ex instanceof Error ? ex.message : "删除失败");
    } finally {
      setDeleting(false);
    }
  }

  if (loading) return <Spinner />;

  return (
    <div className="space-y-4 h-full flex flex-col">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          为各阶段设置起止时间。窗口期外，学生将无法提交对应材料。
        </p>
        <Button onClick={openCreate}>新增截止日期</Button>
      </div>

      {error && (
        <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>
      )}

      <Card className="flex-1 flex flex-col min-h-0">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">截止日期管理</CardTitle>
        </CardHeader>
        <CardContent className="flex-1 min-h-0 overflow-auto p-0">
          <Table>
            <TableHeader className="sticky top-0 bg-white dark:bg-card z-10">
              <TableRow>
                <TableHead className="w-20">编号</TableHead>
                <TableHead className="w-28">阶段</TableHead>
                <TableHead className="w-28">学年</TableHead>
                <TableHead className="w-40">开始时间</TableHead>
                <TableHead className="w-40">截止时间</TableHead>
                <TableHead className="w-20">状态</TableHead>
                <TableHead className="w-24">操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                    暂无截止日期记录，点击右上角"新增"创建
                  </TableCell>
                </TableRow>
              )}
              {list.map((d) => {
                const st = statusOf(d);
                return (
                  <TableRow key={d.deadline_id}>
                    <TableCell className="font-mono text-xs">#{d.deadline_id}</TableCell>
                    <TableCell>
                      <Badge variant="secondary">{PHASE_LABELS[d.phase] || d.phase}</Badge>
                    </TableCell>
                    <TableCell className="font-mono text-xs">{d.academic_year}</TableCell>
                    <TableCell className="text-xs">{fmtTime(d.start_time)}</TableCell>
                    <TableCell className="text-xs">{fmtTime(d.end_time)}</TableCell>
                    <TableCell>
                      <Badge variant={st.variant}>{st.label}</Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button size="sm" variant="outline" onClick={() => openEdit(d)}>编辑</Button>
                        <Button size="sm" variant="destructive" onClick={() => setDeleteId(d.deadline_id)}>删除</Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* 新增/编辑弹窗 */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? "编辑截止日期" : "新增截止日期"}</DialogTitle>
            <DialogDescription>
              设置阶段的时间窗口。窗口期外学生端将拦截提交。
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>阶段</Label>
              <Select
                value={form.phase}
                onValueChange={(v) => setForm({ ...form, phase: v })}
                disabled={!!editing}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PHASES.map(([key, label]) => (
                    <SelectItem key={key} value={key}>{label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>学年</Label>
              <Input
                value={form.academic_year}
                onChange={(e) => setForm({ ...form, academic_year: e.target.value })}
                placeholder="如 2025-2026"
              />
            </div>
            <div className="space-y-2">
              <Label>开始时间</Label>
              <Input
                type="datetime-local"
                value={form.start_time}
                onChange={(e) => setForm({ ...form, start_time: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>截止时间</Label>
              <Input
                type="datetime-local"
                value={form.end_time}
                onChange={(e) => setForm({ ...form, end_time: e.target.value })}
              />
            </div>
            {formErr && (
              <Alert variant="destructive"><AlertDescription>{formErr}</AlertDescription></Alert>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>取消</Button>
            <Button onClick={doSave} disabled={saving}>
              {saving ? "保存中..." : "保存"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 删除确认 */}
      <AlertDialog open={deleteId !== null} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确认删除</AlertDialogTitle>
            <AlertDialogDescription>
              删除后，该阶段将不再有截止日期限制，学生可自由提交。此操作不可撤销。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              onClick={doDelete}
              disabled={deleting}
              className="bg-red-600 hover:bg-red-700"
            >
              {deleting ? "删除中..." : "确认删除"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
