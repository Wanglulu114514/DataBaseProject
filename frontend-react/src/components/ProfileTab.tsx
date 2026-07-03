// components/ProfileTab.tsx — 个人资料编辑（学生/教师/管理员通用）
import { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/lib/auth";
import { getMyProfile, updateMyProfile, ApiError } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Spinner } from "@/components/ui/spinner";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";

function ReadOnlyRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-1">
      <Label className="text-muted-foreground text-xs">{label}</Label>
      <div className="h-9 px-3 py-2 rounded-md border bg-muted/50 text-sm text-muted-foreground flex items-center">
        {value}
      </div>
    </div>
  );
}

export default function ProfileTab() {
  const { user } = useAuth();
  const role = user?.role || "student";

  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");

  // form
  const [gender,      setGender]      = useState("");
  const [phone,       setPhone]       = useState("");
  const [email,       setEmail]       = useState("");
  // teacher
  const [title,       setTitle]       = useState("");
  const [department,  setDepartment]  = useState("");
  // admin
  const [adminName,   setAdminName]   = useState("");

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setErr("");
    try {
      const p = await getMyProfile();
      setProfile(p);
      if (role === "student") {
        setGender(p.gender || "");
        setPhone(p.phone || "");
        setEmail(p.email || "");
      } else if (role === "teacher") {
        setTitle(p.title || "");
        setDepartment(p.department || "");
        setPhone(p.phone || "");
        setEmail(p.email || "");
      } else if (role === "admin") {
        setAdminName(p.name || "");
      }
    } catch (ex) {
      setErr(ex instanceof ApiError ? ex.message : "加载个人信息失败");
    } finally {
      setLoading(false);
    }
  }, [role]);

  useEffect(() => { loadProfile(); }, [loadProfile]);

  async function save() {
    setErr(""); setOk(""); setSaving(true);
    try {
      let payload: Record<string, any> = {};
      if (role === "student") {
        payload = {
          gender,
          phone: phone || null,
          email: email || null,
        };
      } else if (role === "teacher") {
        payload = { title: title || null, department: department || null, phone: phone || null, email: email || null };
      } else if (role === "admin") {
        if (!adminName.trim()) { setErr("姓名不能为空"); setSaving(false); return; }
        payload = { name: adminName.trim() };
      }
      await updateMyProfile(payload);
      setOk("个人信息更新成功");
      await loadProfile();
    } catch (ex) {
      setErr(ex instanceof ApiError ? ex.message : "保存失败");
    } finally { setSaving(false); }
  }

  if (loading) return <div className="flex justify-center py-16"><Spinner /></div>;

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-3">
            个人资料
            <Badge variant="secondary" className="text-xs">
              {role === "student" ? "学生" : role === "teacher" ? "教师" : "管理员"}
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {err && <Alert variant="destructive"><AlertDescription>{err}</AlertDescription></Alert>}
          {ok && <Alert><AlertDescription className="text-green-700">{ok}</AlertDescription></Alert>}

          {/* ── 学生 ── */}
          {role === "student" && profile && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <ReadOnlyRow label="学号" value={profile.student_id ?? "—"} />
                <ReadOnlyRow label="姓名" value={profile.name ?? "—"} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <ReadOnlyRow label="账号状态" value={profile.is_active ? "正常" : "已停用"} />
                <ReadOnlyRow label="指导教师" value={profile.supervisor_name || "暂未分配"} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <ReadOnlyRow label="专业" value={profile.major_name || "—"} />
                <ReadOnlyRow label="班级" value={profile.class_name || "—"} />
              </div>
              <Separator />
              {/* 性别 */}
              <div className="space-y-1">
                <Label>性别</Label>
                <Select value={gender} onValueChange={setGender}>
                  <SelectTrigger><SelectValue placeholder="请选择性别" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="男">男</SelectItem>
                    <SelectItem value="女">女</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {/* 电话 */}
              <div className="space-y-1">
                <Label>联系电话</Label>
                <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="请输入联系电话" maxLength={11} />
              </div>
              {/* 邮箱 */}
              <div className="space-y-1">
                <Label>电子邮箱</Label>
                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="请输入电子邮箱" maxLength={100} />
              </div>
            </div>
          )}

          {/* ── 教师 ── */}
          {role === "teacher" && profile && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <ReadOnlyRow label="工号" value={profile.teacher_id ?? "—"} />
                <ReadOnlyRow label="姓名" value={profile.name ?? "—"} />
              </div>
              <ReadOnlyRow label="账号状态" value={profile.is_active ? "正常" : "已停用"} />
              <Separator />
              <div className="space-y-1"><Label>职称</Label><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="教授 / 副教授 / 讲师" maxLength={50} /></div>
              <div className="space-y-1"><Label>院系</Label><Input value={department} onChange={(e) => setDepartment(e.target.value)} placeholder="请输入所在院系" maxLength={100} /></div>
              <div className="space-y-1"><Label>联系电话</Label><Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="请输入联系电话" maxLength={11} /></div>
              <div className="space-y-1"><Label>电子邮箱</Label><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="请输入电子邮箱" maxLength={100} /></div>
            </div>
          )}

          {/* ── 管理员 ── */}
          {role === "admin" && profile && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <ReadOnlyRow label="编号" value={String(profile.admin_id ?? "—")} />
                <ReadOnlyRow label="账号" value={profile.account ?? "—"} />
              </div>
              <ReadOnlyRow label="身份" value={profile.is_super ? "超级管理员" : "普通管理员"} />
              <Separator />
              <div className="space-y-1"><Label>姓名</Label><Input value={adminName} onChange={(e) => setAdminName(e.target.value)} placeholder="请输入姓名" maxLength={50} /></div>
            </div>
          )}

          <div className="flex justify-end pt-2">
            <Button onClick={save} disabled={saving}>{saving ? "保存中..." : "保存修改"}</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
