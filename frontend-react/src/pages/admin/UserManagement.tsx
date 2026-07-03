// pages/admin/UserManagement.tsx — 用户管理（学生/教师/管理员）
import { useState, useMemo, useEffect, useCallback } from "react";
import { useData } from "@/lib/hooks";
import {
  getStudents, getTeachers, getAdmins,
  createStudent, deleteStudent, toggleStudent,
  createTeacher, deleteTeacher, toggleTeacher,
  previewTeacherDeletion,
  createAdmin, deleteAdmin, deleteMyAdminAccount,
  resetActivationCode,
  toggleAdminSuper,
  getStudentsPaginated, getTeachersPaginated,
  importStudents, importTeachers,
} from "@/lib/api";
import type { Student, Teacher, Admin, TeacherCascadePreview } from "@/types";
import { useAuth } from "@/lib/auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "sonner";
import { Upload } from "lucide-react";
import ImportDialog from "@/components/ImportDialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

// ── 卡片内嵌 Alert ─────────────────────────────────────────────
// 每个操作小卡片自己维护 err/msg，Alert 直接渲染在卡片里
// 不再冒泡到页面顶部

export default function UserManagement() {
  return (
    <Tabs defaultValue="student">
      <TabsList>
        <TabsTrigger value="student">学生管理</TabsTrigger>
        <TabsTrigger value="teacher">教师管理</TabsTrigger>
        <TabsTrigger value="admin">管理员管理</TabsTrigger>
      </TabsList>
      <TabsContent value="student"><StudentMgmt /></TabsContent>
      <TabsContent value="teacher"><TeacherMgmt /></TabsContent>
      <TabsContent value="admin"><AdminMgmt /></TabsContent>
    </Tabs>
  );
}

/* ── 学生管理 ──────────────────────────── */

function StudentMgmt() {
  const { user } = useAuth();
  const isSuper = user?.is_super === true;
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [data, setData] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [showImport, setShowImport] = useState(false);
  const PER_PAGE = 20;

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getStudentsPaginated(filter, page, PER_PAGE, search);
      setData(res.data);
      setTotal(res.total);
    } catch (ex) {
      toast.error("加载学生列表失败");
    } finally {
      setLoading(false);
    }
  }, [filter, page, search]);

  useEffect(() => { refresh(); }, [refresh]);

  // Reset to page 1 when filter or search changes
  useEffect(() => { setPage(1); }, [filter, search]);

  if (loading) return <Spinner />;

  return (
    <div className="space-y-4">
      {/* 搜索行 */}
      <div className="flex gap-3 items-center">
        <Input
          placeholder="搜索学号 / 姓名…"
          value={search}
          onChange={(e) => { setSearch(e.target.value); }}
          className="max-w-sm"
        />
        <div className="flex gap-2 items-center">
          <Label>筛选：</Label>
          <select value={filter} onChange={(e) => setFilter(e.target.value)}
            className="rounded-md border px-3 py-1.5 text-sm">
            <option value="all">全部</option>
            <option value="active">已激活</option>
            <option value="inactive">未激活</option>
          </select>
        </div>
        <span className="text-sm text-muted-foreground">
          共 {total} 条
        </span>
        <div className="flex-1" />
        <Button variant="outline" size="sm" onClick={() => setShowImport(true)}>
          <Upload className="w-4 h-4 mr-1" /> 批量导入
        </Button>
      </div>

      {/* 导入对话框 */}
      <Dialog open={showImport} onOpenChange={setShowImport}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>批量导入学生</DialogTitle></DialogHeader>
          <ImportDialog
            type="student"
            onImport={importStudents}
            onDone={() => { setShowImport(false); refresh(); }}
          />
        </DialogContent>
      </Dialog>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>学号</TableHead><TableHead>姓名</TableHead><TableHead>激活</TableHead><TableHead>状态</TableHead>
            <TableHead>专业</TableHead><TableHead>班级</TableHead><TableHead>邮箱</TableHead><TableHead>指导教师</TableHead>
            <TableHead>校验码</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.length === 0 ? (
            <TableRow>
              <TableCell colSpan={9} className="text-center text-muted-foreground py-6">
                没有匹配的学生
              </TableCell>
            </TableRow>
          ) : (
            data.map((st) => (
              <TableRow key={st.student_id} className={!st.is_active ? "text-muted-foreground" : ""}>
                <TableCell>{st.student_id}</TableCell>
                <TableCell>{st.name}</TableCell>
                <TableCell>{st.activated ? <Badge variant="default">已激活</Badge> : <Badge variant="outline">未激活</Badge>}</TableCell>
                <TableCell>
                  {st.is_active
                    ? <Badge variant="default" className="bg-green-600">正常</Badge>
                    : <Badge variant="destructive">已停用</Badge>}
                </TableCell>
                <TableCell>{st.major_name || "-"}</TableCell>
                <TableCell>{st.class_name}</TableCell>
                <TableCell>{st.email ?? "-"}</TableCell>
                <TableCell>{st.supervisor_name ?? "-"}</TableCell>
                <TableCell>
                  {st.activated ? (
                    <span className="text-xs text-muted-foreground">已激活</span>
                  ) : (
                    <ResetCodeBtn studentId={st.student_id} />
                  )}
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>

      {/* 分页 */}
      {total > PER_PAGE && (
        <div className="flex items-center justify-between pt-2">
          <span className="text-sm text-gray-500 dark:text-muted-foreground">共 {total} 条</span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>上一页</Button>
            <span className="text-sm py-1 px-2">第 {page}/{Math.ceil(total / PER_PAGE)} 页</span>
            <Button variant="outline" size="sm" disabled={page * PER_PAGE >= total} onClick={() => setPage(p => p + 1)}>下一页</Button>
          </div>
        </div>
      )}

      <AddStudentForm onDone={() => refresh()} />

      {/* 停用/启用 — 所有管理员可用 */}
      <ToggleCard<Student>
        title={isSuper ? "停用 / 启用学生" : "停用 / 启用学生"}
        items={data.filter(s => s.is_active !== undefined)}
        labelFn={(s) => `${s.student_id} — ${s.name} ${s.is_active ? "（正常）" : "（已停用）"}`}
        valueFn={(s) => s.student_id}
        activeFn={(s) => s.is_active}
        onToggle={(id) => toggleStudent(id)}
        onDone={() => refresh()}
      />

      {/* 物理删除 — 仅超管 */}
      {isSuper && (
        <DeleteCard<Student>
          title="物理删除学生（不可恢复）" items={data}
          labelFn={(s) => `${s.student_id} — ${s.name}`}
          valueFn={(s) => s.student_id}
          onDelete={(id) => deleteStudent(id)}
          onDone={() => refresh()}
        />
      )}
    </div>
  );
}

function AddStudentForm({ onDone }: { onDone: () => void }) {
  const [studentId, setStudentId] = useState("");
  const [name, setName] = useState("");
  const [gender, setGender] = useState("");
  const [majorId, setMajorId] = useState("");
  const [classId, setClassId] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  // 创建成功后显示的校验码（明文，仅展示一次）
  const [newCode, setNewCode] = useState<string | null>(null);
  const [newName, setNewName] = useState<string>("");

  // 专业/班级下拉数据
  const [majors, setMajors] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  useEffect(() => {
    import("@/lib/api").then(m => { m.getMajors().then(setMajors).catch(()=>{}); m.getClasses().then(setClasses).catch(()=>{}); });
  }, []);

  const filteredClasses = majorId ? classes.filter((c: any) => c.major_id === Number(majorId)) : classes;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(""); setMsg(""); setNewCode(null);
    if (!studentId || !name) { setErr("学号和姓名必填"); return; }
    if (studentId.length > 12) { setErr("学号最长12位"); return; }
    if (name.length > 50) { setErr("姓名最长50字"); return; }
    if (gender && !["男", "女"].includes(gender)) { setErr("性别仅限男/女"); return; }
    try {
      const r = await createStudent({ student_id: studentId, name, gender, major_id: majorId ? Number(majorId) : null, class_id: classId ? Number(classId) : null, phone, email } as Partial<Student>);
      setNewCode(r.activation_code);
      setNewName(name);
      setStudentId(""); setName(""); setGender(""); setMajorId(""); setClassId(""); setPhone(""); setEmail("");
      toast.success("学生创建成功");
      onDone();
    } catch (ex: unknown) { toast.error(ex instanceof Error ? ex.message : "创建失败"); }
  }

  return (
    <Card>
      <CardHeader><CardTitle className="text-sm">添加学生</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        {/* 校验码提示框（创建成功后才显示） */}
        {newCode && (
          <Alert className="border-amber-400 bg-amber-50 dark:bg-amber-950 dark:border-amber-700">
            <AlertDescription className="space-y-1">
              <p className="font-medium text-amber-800 dark:text-amber-200">
                ✅ 学生「{newName}」已创建，请将以下激活校验码交给学生：
              </p>
              <p className="font-mono text-2xl tracking-widest text-amber-900 dark:text-amber-100 font-bold">{newCode}</p>
              <p className="text-xs text-amber-700 dark:text-amber-300">⚠️ 此校验码仅显示一次，请记录后转交学生。若遗失可在表格中点击「生成码」重新生成。</p>
            </AlertDescription>
          </Alert>
        )}
        <form onSubmit={submit} className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Input placeholder="学号 *" value={studentId} onChange={(e) => setStudentId(e.target.value.slice(0, 12))} maxLength={12} />
          <Input placeholder="姓名 *" value={name} onChange={(e) => setName(e.target.value)} maxLength={50} />
          <select value={gender} onChange={(e) => setGender(e.target.value)}
            className="rounded-md border px-3 py-1.5 text-sm">
            <option value="">性别</option>
            <option value="男">男</option>
            <option value="女">女</option>
          </select>
          <select value={majorId} onChange={(e) => { setMajorId(e.target.value); setClassId(""); }}
            className="rounded-md border px-3 py-1.5 text-sm min-w-[160px]">
            <option value="">专业</option>
            {majors.map((m: any) => <option key={m.major_id} value={m.major_id}>{m.major_name}</option>)}
          </select>
          <select value={classId} onChange={(e) => setClassId(e.target.value)} disabled={!majorId}
            className="rounded-md border px-3 py-1.5 text-sm min-w-[140px]">
            <option value="">班级</option>
            {filteredClasses.map((c: any) => <option key={c.class_id} value={c.class_id}>{c.class_name}</option>)}
          </select>
          <Input placeholder="手机号" value={phone} onChange={(e) => setPhone(e.target.value)} />
          <Input placeholder="邮箱" value={email} onChange={(e) => setEmail(e.target.value)} />
          <Button type="submit" size="sm">添加</Button>
        </form>
      </CardContent>
    </Card>
  );
}

/* ── 重置校验码按钮（嵌入表格行内） ──────── */

function ResetCodeBtn({ studentId }: { studentId: string }) {
  const [loading, setLoading] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  const [err, setErr] = useState("");

  async function doReset() {
    setLoading(true); setErr(""); setCode(null);
    try {
      const r = await resetActivationCode(studentId);
      setCode(r.activation_code);
    } catch (ex: unknown) {
      setErr(ex instanceof Error ? ex.message : "生成失败");
    } finally {
      setLoading(false);
    }
  }

  if (code) {
    return (
      <div className="space-y-1">
        <p className="font-mono text-sm font-bold tracking-widest text-amber-700 dark:text-amber-300">{code}</p>
        <p className="text-xs text-muted-foreground">请立即记录</p>
      </div>
    );
  }

  return (
    <div className="space-y-1">
      {err && <p className="text-xs text-destructive">{err}</p>}
      <Button
        size="sm" variant="default"
        className="text-xs h-7 px-2"
        onClick={doReset} disabled={loading}
      >
        {loading ? "…" : "生成码"}
      </Button>
    </div>
  );
}

/* ── 教师管理 ──────────────────────────── */

function TeacherMgmt() {
  const { user } = useAuth();
  const isSuper = user?.is_super === true;
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [data, setData] = useState<Teacher[]>([]);
  const [loading, setLoading] = useState(true);
  const [showImport, setShowImport] = useState(false);
  const PER_PAGE = 20;

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getTeachersPaginated(page, PER_PAGE, search);
      setData(res.data);
      setTotal(res.total);
    } catch (ex) {
      toast.error("加载教师列表失败");
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => { refresh(); }, [refresh]);

  // Reset to page 1 when search changes
  useEffect(() => { setPage(1); }, [search]);

  if (loading) return <Spinner />;

  return (
    <div className="space-y-4">
      {/* 搜索行 */}
      <div className="flex gap-3 items-center">
        <Input
          placeholder="搜索工号 / 姓名…"
          value={search}
          onChange={(e) => { setSearch(e.target.value); }}
          className="max-w-sm"
        />
        <span className="text-sm text-muted-foreground">
          共 {total} 条
        </span>
        <div className="flex-1" />
        <Button variant="outline" size="sm" onClick={() => setShowImport(true)}>
          <Upload className="w-4 h-4 mr-1" /> 批量导入
        </Button>
      </div>

      {/* 导入对话框 */}
      <Dialog open={showImport} onOpenChange={setShowImport}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>批量导入教师</DialogTitle></DialogHeader>
          <ImportDialog
            type="teacher"
            onImport={importTeachers}
            onDone={() => { setShowImport(false); refresh(); }}
          />
        </DialogContent>
      </Dialog>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>工号</TableHead><TableHead>姓名</TableHead><TableHead>职称</TableHead>
            <TableHead>院系</TableHead><TableHead>邮箱</TableHead><TableHead>状态</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.length === 0 ? (
            <TableRow>
              <TableCell colSpan={6} className="text-center text-muted-foreground py-6">
                没有匹配的教师
              </TableCell>
            </TableRow>
          ) : (
            data.map((t) => (
              <TableRow key={t.teacher_id} className={!t.is_active ? "text-muted-foreground" : ""}>
                <TableCell>{t.teacher_id}</TableCell>
                <TableCell>{t.name}</TableCell>
                <TableCell>{t.title ?? "-"}</TableCell>
                <TableCell>{t.department ?? "-"}</TableCell>
                <TableCell>{t.email ?? "-"}</TableCell>
                <TableCell>
                  {t.is_active
                    ? <Badge variant="default" className="bg-green-600">正常</Badge>
                    : <Badge variant="destructive">已停用</Badge>}
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>

      {/* 分页 */}
      {total > PER_PAGE && (
        <div className="flex items-center justify-between pt-2">
          <span className="text-sm text-gray-500 dark:text-muted-foreground">共 {total} 条</span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>上一页</Button>
            <span className="text-sm py-1 px-2">第 {page}/{Math.ceil(total / PER_PAGE)} 页</span>
            <Button variant="outline" size="sm" disabled={page * PER_PAGE >= total} onClick={() => setPage(p => p + 1)}>下一页</Button>
          </div>
        </div>
      )}

      <AddTeacherForm onDone={() => refresh()} />

      {/* 停用/启用 — 所有管理员可用 */}
      <ToggleCard<Teacher>
        title="停用 / 启用教师"
        items={data.filter(t => t.is_active !== undefined)}
        labelFn={(t) => `${t.teacher_id} — ${t.name} ${t.is_active ? "（正常）" : "（已停用）"}`}
        valueFn={(t) => t.teacher_id}
        activeFn={(t) => t.is_active}
        onToggle={(id) => toggleTeacher(id)}
        onDone={() => refresh()}
      />

      {/* 物理删除 — 仅超管，带级联预览 */}
      {isSuper && (
        <TeacherDeleteCard data={data} onDone={() => refresh()} />
      )}
    </div>
  );
}

function AddTeacherForm({ onDone }: { onDone: () => void }) {
  const [tid, setTid] = useState(""); const [name, setName] = useState("");
  const [title, setTitle] = useState(""); const [dept, setDept] = useState("");
  const [phone, setPhone] = useState(""); const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(""); setMsg("");
    if (!tid || !name || !password) { setErr("工号、姓名、密码必填"); return; }
    try {
      const r = await createTeacher({ teacher_id: tid, name, title, department: dept, phone, email, password });
      toast.success(r.msg || "创建成功");
      setTid(""); setName(""); setTitle(""); setDept(""); setPhone(""); setEmail(""); setPassword("");
      onDone();
    } catch (ex: unknown) { toast.error(ex instanceof Error ? ex.message : "创建失败"); }
  }

  return (
    <Card>
      <CardHeader><CardTitle className="text-sm">添加教师</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <form onSubmit={submit} className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Input placeholder="工号 *" value={tid} onChange={(e) => setTid(e.target.value)} />
          <Input placeholder="姓名 *" value={name} onChange={(e) => setName(e.target.value)} />
          <Input placeholder="职称" value={title} onChange={(e) => setTitle(e.target.value)} />
          <Input placeholder="院系" value={dept} onChange={(e) => setDept(e.target.value)} />
          <Input placeholder="手机号" value={phone} onChange={(e) => setPhone(e.target.value)} />
          <Input placeholder="邮箱" value={email} onChange={(e) => setEmail(e.target.value)} />
          <Input type="password" placeholder="密码 *" value={password} onChange={(e) => setPassword(e.target.value)} />
          <Button type="submit" size="sm">添加</Button>
        </form>
      </CardContent>
    </Card>
  );
}

/* ── 管理员管理 ─────────────────────────── */

function AdminMgmt() {
  const { user } = useAuth();
  const isSuper = user?.is_super === true;
  const { data, loading, refresh } = useData<Admin[]>(getAdmins, []);
  const [search, setSearch] = useState("");
  const [toggling, setToggling] = useState<number | null>(null);

  const handleToggle = async (admin: Admin) => {
    const action = admin.role === "super_admin" ? "取消" : "授予";
    if (!confirm(`确定要${action}管理员 #${admin.admin_id}（${admin.name}）的超管权限吗？`)) return;
    setToggling(admin.admin_id);
    try {
      const r = await toggleAdminSuper(admin.admin_id);
      toast.success(r.msg);
      refresh();
    } catch (ex: any) {
      toast.error(ex?.message || "操作失败");
    } finally {
      setToggling(null);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return data ?? [];
    return (data ?? []).filter((a) =>
      a.name.toLowerCase().includes(q) ||
      a.account.toLowerCase().includes(q) ||
      String(a.admin_id).includes(q)
    );
  }, [data, search]);

  if (loading) return <Spinner />;

  return (
    <div className="space-y-4">
      {/* 搜索行 */}
      <div className="flex gap-3 items-center">
        <Input
          placeholder="搜索编号 / 姓名 / 账号…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-sm"
        />
        {search && (
          <span className="text-sm text-muted-foreground">
            {filtered.length} / {data?.length ?? 0} 人
          </span>
        )}
      </div>
      {/* 非系统管理员提示 */}
      {!isSuper && (
        <Alert>
          <AlertDescription>
            仅系统管理员（#1）可增删管理员账号，您可查看管理员列表。
          </AlertDescription>
        </Alert>
      )}

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>编号</TableHead><TableHead>姓名</TableHead><TableHead>账号</TableHead><TableHead>角色</TableHead>
            {isSuper && <TableHead>操作</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {filtered.length === 0 ? (
            <TableRow>
              <TableCell colSpan={isSuper ? 5 : 4} className="text-center text-muted-foreground py-6">
                没有匹配的管理员
              </TableCell>
            </TableRow>
          ) : (
            filtered.map((a) => (
              <TableRow key={a.admin_id}>
                <TableCell>#{a.admin_id}</TableCell>
                <TableCell>{a.name}</TableCell>
                <TableCell>{a.account}</TableCell>
                <TableCell>
                  {a.role === "super_admin"
                    ? <Badge className="bg-amber-500 hover:bg-amber-600">超级管理员</Badge>
                    : <Badge variant="outline">普通管理员</Badge>}
                </TableCell>
                {isSuper && (
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={a.admin_id === 1 || toggling === a.admin_id}
                      onClick={() => handleToggle(a)}
                      className="text-xs"
                    >
                      {toggling === a.admin_id ? (
                        "处理中..."
                      ) : a.role === "super_admin" ? (
                        <span className="text-amber-600 dark:text-amber-400">取消超管</span>
                      ) : (
                        "升级为超管"
                      )}
                    </Button>
                  </TableCell>
                )}
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>

      {/* 仅系统管理员可见的增删操作 */}
      {isSuper && (
        <>
          <AddAdminForm onDone={() => refresh()} />
          <DeleteCard<Admin>
            title="删除管理员" items={filtered.filter((a) => !a.is_super)}
            labelFn={(a) => `#${a.admin_id} — ${a.name} (${a.account})`}
            valueFn={(a) => a.admin_id.toString()}
            onDelete={(id) => deleteAdmin(Number(id))}
            onDone={() => refresh()}
          />
        </>
      )}

      {/* 自注销 — 超管不可注销，普通管理员可验证密码后注销自己 */}
      {isSuper ? (
        <Card>
          <CardHeader><CardTitle className="text-sm">注销账户</CardTitle></CardHeader>
          <CardContent>
            <Alert>
              <AlertDescription>
                系统管理员（#1）不可注销，必须至少保留一个管理员。
              </AlertDescription>
            </Alert>
          </CardContent>
        </Card>
      ) : (
        <SelfDeleteCard onDone={() => { window.location.href = "/"; }} />
      )}
    </div>
  );
}

function AddAdminForm({ onDone }: { onDone: () => void }) {
  const [name, setName] = useState(""); const [account, setAccount] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(""); setMsg("");
    if (!name || !account || !password) { setErr("所有字段必填"); return; }
    try {
      const r = await createAdmin({ name, account, password });
      toast.success(r.msg || "创建成功");
      setName(""); setAccount(""); setPassword("");
      onDone();
    } catch (ex: unknown) { toast.error(ex instanceof Error ? ex.message : "创建失败"); }
  }

  return (
    <Card>
      <CardHeader><CardTitle className="text-sm">添加管理员</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <form onSubmit={submit} className="grid grid-cols-3 gap-3">
          <Input placeholder="姓名 *" value={name} onChange={(e) => setName(e.target.value)} />
          <Input placeholder="账号 *" value={account} onChange={(e) => setAccount(e.target.value)} />
          <Input type="password" placeholder="密码 *" value={password} onChange={(e) => setPassword(e.target.value)} />
          <Button type="submit" size="sm">添加</Button>
        </form>
      </CardContent>
    </Card>
  );
}

/* ── 自注销卡片（普通管理员自删自己账户）──── */

function SelfDeleteCard({ onDone }: { onDone: () => void }) {
  const { logout } = useAuth();
  const [pwd, setPwd] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  async function doDelete() {
    setErr("");
    if (!pwd) { setErr("请输入密码"); return; }
    setLoading(true);
    try {
      await deleteMyAdminAccount(pwd);
      logout();   // 清除 sessionStorage token
      onDone();   // 跳回登录页
    } catch (ex: unknown) {
      toast.error(ex instanceof Error ? ex.message : "注销失败");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="border-red-200">
      <CardHeader>
        <CardTitle className="text-sm text-red-600 dark:text-red-400">注销账户</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">
          注销后将立即退出登录，账户数据永久删除，<strong>此操作不可恢复</strong>。
        </p>

        {!confirm ? (
          <Button
            variant="destructive" size="sm"
            onClick={() => setConfirm(true)}
          >
            我要注销此账户
          </Button>
        ) : (
          <div className="space-y-3">
            <p className="text-sm font-medium text-red-600 dark:text-red-400">请输入当前账户密码以确认注销：</p>
            <div className="flex gap-2 items-center">
              <Input
                type="password"
                placeholder="当前密码"
                value={pwd}
                onChange={(e) => setPwd(e.target.value)}
                className="max-w-xs"
              />
              <Button
                variant="destructive" size="sm"
                onClick={doDelete}
                disabled={loading}
              >
                {loading ? "注销中…" : "确认注销"}
              </Button>
              <Button
                variant="outline" size="sm"
                onClick={() => { setConfirm(false); setPwd(""); setErr(""); }}
              >
                取消
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}


/* ── 通用停用/启用卡片 ───────────────────── */

function ToggleCard<T>({ title, items, labelFn, valueFn, activeFn, onToggle, onDone }: {
  title: string; items: T[];
  labelFn: (t: T) => string; valueFn: (t: T) => string;
  activeFn: (t: T) => boolean;
  onToggle: (id: string) => Promise<{ msg: string }>;
  onDone: () => void;
}) {
  const [sel, setSel] = useState("");
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const selected = items.find(t => valueFn(t) === sel);
  const isActive = selected ? activeFn(selected) : false;

  async function doToggle() {
    if (!sel) return;
    setErr(""); setMsg("");
    try {
      const r = await onToggle(sel);
      toast.success(r.msg || "操作成功");
      setSel("");
      onDone();
    } catch (ex: unknown) { toast.error(ex instanceof Error ? ex.message : "操作失败"); }
  }

  return (
    <Card>
      <CardHeader><CardTitle className="text-sm">{title}</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-center gap-3">
          <select value={sel} onChange={(e) => setSel(e.target.value)}
            className="flex-1 rounded-md border px-3 py-1.5 text-sm">
            <option value="">选择...</option>
            {items.map((t, i) => (
              <option key={i} value={valueFn(t)}>{labelFn(t)}</option>
            ))}
          </select>
          <Button size="sm" variant={isActive ? "destructive" : "default"}
            onClick={doToggle} disabled={!sel}>
            {isActive ? "停用" : "启用"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

/* ── 超管删除教师（带级联预览） ─────────── */

function TeacherDeleteCard({ data, onDone }: { data: Teacher[]; onDone: () => void }) {
  const [sel, setSel] = useState("");
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [preview, setPreview] = useState<TeacherCascadePreview | null>(null);
  const [loading, setLoading] = useState(false);

  async function doPreview() {
    if (!sel) return;
    setErr(""); setMsg(""); setPreview(null);
    setLoading(true);
    try {
      const p = await previewTeacherDeletion(sel);
      setPreview(p);
    } catch (ex: unknown) {
      toast.error(ex instanceof Error ? ex.message : "预览失败");
    } finally {
      setLoading(false);
    }
  }

  async function doDelete() {
    if (!sel) return;
    setErr(""); setMsg("");
    setLoading(true);
    try {
      const r = await deleteTeacher(sel);
      toast.success(r.msg || "删除成功");
      setSel(""); setPreview(null);
      onDone();
    } catch (ex: unknown) {
      toast.error(ex instanceof Error ? ex.message : "删除失败");
    } finally {
      setLoading(false);
    }
  }

  const s = preview?.summary;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm">物理删除教师（不可恢复 — 需确认级联影响）</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">

        {/* 选择教师 */}
        <div className="flex items-center gap-3">
          <select value={sel} onChange={(e) => { setSel(e.target.value); setPreview(null); setErr(""); setMsg(""); }}
            className="flex-1 rounded-md border px-3 py-1.5 text-sm">
            <option value="">选择教师…</option>
            {data.map((t) => (
              <option key={t.teacher_id} value={t.teacher_id}>
                {t.teacher_id} — {t.name} ({t.title ?? "无职称"})
              </option>
            ))}
          </select>
          <Button size="sm" variant="secondary" onClick={doPreview} disabled={!sel || loading}>
            {loading ? "查询中…" : "查询级联影响"}
          </Button>
        </div>

        {/* 预览结果 */}
        {preview && (
          <div className="space-y-4 rounded-lg border bg-muted/20 p-4">
            {/* 摘要 */}
            <div className="grid grid-cols-3 gap-2 text-sm">
              <SummaryBadge label="指导关系解除" value={s?.supervised_count ?? 0} />
              <SummaryBadge label="评阅关系解除" value={s?.reviewed_thesis_count ?? 0} />
              <SummaryBadge label="课题将被删除" value={s?.topics_to_delete ?? 0} />
              <SummaryBadge label="开题报告删除" value={s?.proposals_to_delete ?? 0} />
              <SummaryBadge label="中期检查删除" value={s?.midterm_checks_to_delete ?? 0} />
              <SummaryBadge label="答辩组退组" value={s?.defense_groups ?? 0} />
            </div>

            {/* 受影响学生列表 */}
            {preview.affected_students.length > 0 ? (
              <div>
                <p className="text-sm font-medium mb-2 text-destructive">
                  共 {preview.affected_students.length} 名学生将受影响：
                </p>
                <div className="max-h-64 overflow-y-auto rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-24">学号</TableHead>
                        <TableHead className="w-20">姓名</TableHead>
                        <TableHead>影响说明</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {preview.affected_students.map((st) => (
                        <TableRow key={st.student_id}>
                          <TableCell className="text-xs font-mono">{st.student_id}</TableCell>
                          <TableCell className="text-sm">{st.name}</TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {st.reasons.map((r, i) => (
                              <div key={i} className="leading-relaxed">{i + 1}. {r}</div>
                            ))}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            ) : (
              <div className="text-sm text-muted-foreground">
                该教师暂无关联的学生数据，可以直接删除。
              </div>
            )}

            {/* 确认删除按钮 */}
            <div className="flex items-center gap-3 pt-2 border-t">
              <p className="text-sm text-muted-foreground flex-1">
                请仔细确认以上影响后，决定是否继续删除。
              </p>
              <Button size="sm" variant="destructive" onClick={doDelete} disabled={loading}>
                {loading ? "删除中…" : "确认删除"}
              </Button>
              <Button size="sm" variant="outline" onClick={() => setPreview(null)}>
                取消
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function SummaryBadge({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md bg-background border px-3 py-1.5 flex items-center justify-between gap-2">
      <span className="text-xs text-muted-foreground">{label}</span>
      <Badge variant={value > 0 ? "destructive" : "outline"} className="text-xs">
        {value}
      </Badge>
    </div>
  );
}


/* ── 通用删除卡片 ───────────────────────── */

function DeleteCard<T>({ title, items, labelFn, valueFn, onDelete, onDone }: {
  title: string; items: T[];
  labelFn: (t: T) => string; valueFn: (t: T) => string;
  onDelete: (id: string) => Promise<{ msg: string }>;
  onDone: () => void;
}) {
  const [sel, setSel] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  async function executeDelete() {
    if (!deleteTarget) return;
    try {
      const r = await onDelete(deleteTarget);
      toast.success(r.msg || "删除成功");
      setSel("");
      setDeleteTarget(null);
      onDone();
    } catch (ex: unknown) { toast.error(ex instanceof Error ? ex.message : "删除失败"); }
  }

  return (
    <Card>
      <CardHeader><CardTitle className="text-sm">{title}</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-center gap-3">
          <select value={sel} onChange={(e) => setSel(e.target.value)}
            className="flex-1 rounded-md border px-3 py-1.5 text-sm">
            <option value="">选择...</option>
            {items.map((t, i) => (
              <option key={i} value={valueFn(t)}>{labelFn(t)}</option>
            ))}
          </select>
          <Button size="sm" variant="destructive" onClick={() => setDeleteTarget(sel)} disabled={!sel}>删除</Button>
        </div>

        <AlertDialog open={deleteTarget !== null} onOpenChange={() => setDeleteTarget(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>确认删除</AlertDialogTitle>
              <AlertDialogDescription>
                确定要删除所选的条目吗？此操作不可恢复。
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>取消</AlertDialogCancel>
              <AlertDialogAction onClick={executeDelete}>确认删除</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardContent>
    </Card>
  );
}
