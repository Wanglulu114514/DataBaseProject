// pages/admin/MajorClassManager.tsx — 管理员管理专业和班级
import { useEffect, useState, useCallback } from "react";
import {
  getMajors, getClasses,
  createMajor, updateMajor, deleteMajor,
  createClass, updateClass, deleteClass,
  ApiError,
} from "@/lib/api";
import type { Major, ClassInfo } from "@/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "sonner";
import { Trash2, Pencil, Plus } from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

// ── 专业表单 ──────────────────────────────────────

function MajorForm({
  open, onClose, onSaved, editMajor,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  editMajor: Major | null;
}) {
  const [name, setName] = useState("");
  const [dept, setDept] = useState("");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (open && editMajor) {
      setName(editMajor.major_name);
      setDept(editMajor.department || "");
    } else if (open) {
      setName("");
      setDept("");
    }
    setErr("");
  }, [open, editMajor]);

  async function save() {
    if (!name.trim()) { setErr("专业名称不能为空"); return; }
    setErr(""); setSaving(true);
    try {
      if (editMajor) {
        await updateMajor(editMajor.major_id, { major_name: name.trim(), department: dept.trim() });
      } else {
        await createMajor({ major_name: name.trim(), department: dept.trim() });
      }
      onSaved();
      onClose();
    } catch (ex) {
      setErr(ex instanceof ApiError ? ex.message : "保存失败");
    } finally { setSaving(false); }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editMajor ? "编辑专业" : "新增专业"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          {err && <Alert variant="destructive"><AlertDescription>{err}</AlertDescription></Alert>}
          <div className="space-y-1">
            <Label>专业名称 <span className="text-destructive">*</span></Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="如：计算机科学与技术" maxLength={100} />
          </div>
          <div className="space-y-1">
            <Label>所属院系</Label>
            <Input value={dept} onChange={(e) => setDept(e.target.value)} placeholder="如：计算机学院" maxLength={100} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>取消</Button>
          <Button onClick={save} disabled={saving}>{saving ? "保存中..." : "保存"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── 班级表单 ──────────────────────────────────────

function ClassForm({
  open, onClose, onSaved, editClass, majors,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  editClass: ClassInfo | null;
  majors: Major[];
}) {
  const [name, setName] = useState("");
  const [majorId, setMajorId] = useState("");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (open && editClass) {
      setName(editClass.class_name);
      setMajorId(String(editClass.major_id));
    } else if (open) {
      setName("");
      setMajorId("");
    }
    setErr("");
  }, [open, editClass]);

  async function save() {
    if (!name.trim()) { setErr("班级名称不能为空"); return; }
    if (!majorId) { setErr("请选择所属专业"); return; }
    setErr(""); setSaving(true);
    try {
      if (editClass) {
        await updateClass(editClass.class_id, { class_name: name.trim(), major_id: Number(majorId) });
      } else {
        await createClass({ class_name: name.trim(), major_id: Number(majorId) });
      }
      onSaved();
      onClose();
    } catch (ex) {
      setErr(ex instanceof ApiError ? ex.message : "保存失败");
    } finally { setSaving(false); }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editClass ? "编辑班级" : "新增班级"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          {err && <Alert variant="destructive"><AlertDescription>{err}</AlertDescription></Alert>}
          <div className="space-y-1">
            <Label>所属专业 <span className="text-destructive">*</span></Label>
            <Select value={majorId} onValueChange={setMajorId}>
              <SelectTrigger className="w-full"><SelectValue placeholder="请选择专业" /></SelectTrigger>
              <SelectContent className="min-w-[200px]">
                {majors.map((m) => (
                  <SelectItem key={m.major_id} value={String(m.major_id)}>{m.major_name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>班级名称 <span className="text-destructive">*</span></Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="如：2024级1班" maxLength={50} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>取消</Button>
          <Button onClick={save} disabled={saving}>{saving ? "保存中..." : "保存"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── 主页面 ──────────────────────────────────────

export default function MajorClassManager() {
  const [majors, setMajors] = useState<Major[]>([]);
  const [classes, setClasses] = useState<ClassInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");

  // 专业弹窗
  const [majorDialogOpen, setMajorDialogOpen] = useState(false);
  const [editMajor, setEditMajor] = useState<Major | null>(null);

  // 班级弹窗
  const [classDialogOpen, setClassDialogOpen] = useState(false);
  const [editClass, setEditClass] = useState<ClassInfo | null>(null);

  // 删除确认
  const [deleteConfirm, setDeleteConfirm] = useState<{ type: "major" | "class"; id: number; name: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setErr("");
    try {
      const [ml, cl] = await Promise.all([getMajors(), getClasses()]);
      setMajors(ml);
      setClasses(cl);
    } catch (ex) {
      toast.error(ex instanceof ApiError ? ex.message : "加载失败");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function handleDeleteMajor(m: Major) {
    setDeleteConfirm({ type: "major", id: m.major_id, name: m.major_name });
  }

  async function handleDeleteClass(c: ClassInfo) {
    setDeleteConfirm({ type: "class", id: c.class_id, name: c.class_name });
  }

  if (loading) return <div className="flex justify-center py-16"><Spinner /></div>;

  async function executeDelete() {
    if (!deleteConfirm) return;
    try {
      if (deleteConfirm.type === "major") {
        const res = await deleteMajor(deleteConfirm.id);
        toast.success(res.msg + `（影响 ${res.affected_students} 名学生，${res.affected_classes} 个班级）`);
      } else {
        const res = await deleteClass(deleteConfirm.id);
        toast.success(res.msg + `（影响 ${res.affected_students} 名学生）`);
      }
      setDeleteConfirm(null);
      await load();
    } catch (ex) {
      toast.error(ex instanceof ApiError ? ex.message : "删除失败");
      setDeleteConfirm(null);
    }
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">

      {/* ── 专业管理 ── */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>专业列表</CardTitle>
          <Button size="sm" onClick={() => { setEditMajor(null); setMajorDialogOpen(true); }}>
            <Plus className="w-4 h-4 mr-1" />新增专业
          </Button>
        </CardHeader>
        <CardContent>
          {majors.length === 0 ? (
            <p className="text-muted-foreground text-sm text-center py-8">暂无专业，点击"新增专业"添加</p>
          ) : (
            <div className="space-y-2">
              {majors.map((m) => {
                const count = classes.filter((c) => c.major_id === m.major_id).length;
                return (
                  <div key={m.major_id} className="flex items-center justify-between rounded-lg border p-3">
                    <div>
                      <span className="font-medium">{m.major_name}</span>
                      {m.department && <span className="text-muted-foreground ml-2 text-sm">{m.department}</span>}
                      <span className="text-muted-foreground ml-2 text-xs">（{count} 个班级）</span>
                    </div>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" title="编辑"
                        onClick={() => { setEditMajor(m); setMajorDialogOpen(true); }}>
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <Button variant="ghost" size="icon" title="删除"
                        onClick={() => handleDeleteMajor(m)}>
                        <Trash2 className="w-4 h-4 text-destructive" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── 班级管理 ── */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>班级列表</CardTitle>
          <Button size="sm" onClick={() => { setEditClass(null); setClassDialogOpen(true); }}>
            <Plus className="w-4 h-4 mr-1" />新增班级
          </Button>
        </CardHeader>
        <CardContent>
          {classes.length === 0 ? (
            <p className="text-muted-foreground text-sm text-center py-8">暂无班级，点击"新增班级"添加</p>
          ) : (
            <div className="space-y-2">
              {classes.map((c) => (
                <div key={c.class_id} className="flex items-center justify-between rounded-lg border p-3">
                  <div>
                    <span className="font-medium">{c.class_name}</span>
                    <span className="text-muted-foreground ml-2 text-sm">
                      {c.major_name || `专业 #${c.major_id}`}
                    </span>
                  </div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" title="编辑"
                      onClick={() => { setEditClass(c); setClassDialogOpen(true); }}>
                      <Pencil className="w-4 h-4" />
                    </Button>
                    <Button variant="ghost" size="icon" title="删除"
                      onClick={() => handleDeleteClass(c)}>
                      <Trash2 className="w-4 h-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 弹窗 */}
      <MajorForm
        open={majorDialogOpen}
        onClose={() => setMajorDialogOpen(false)}
        onSaved={load}
        editMajor={editMajor}
      />
      <ClassForm
        open={classDialogOpen}
        onClose={() => setClassDialogOpen(false)}
        onSaved={load}
        editClass={editClass}
        majors={majors}
      />

      {/* 删除确认弹窗 */}
      <AlertDialog open={deleteConfirm !== null} onOpenChange={() => setDeleteConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确认删除</AlertDialogTitle>
            <AlertDialogDescription>
              确定要删除{deleteConfirm?.type === "major" ? "专业" : "班级"}「{deleteConfirm?.name}」吗？
              {deleteConfirm?.type === "major" && " 该专业下的所有班级也将被删除，相关学生的专业/班级信息将被清空。"}
              此操作不可恢复。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction onClick={executeDelete}>确认删除</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
