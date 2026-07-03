// components/ChangePasswordDialog.tsx — 修改密码弹窗（学生/教师/管理员通用）
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { changePassword, ApiError } from "@/lib/api";
import { toast } from "sonner";

const schema = z.object({
  oldPwd: z.string().min(1, "请输入旧密码"),
  newPwd: z.string().min(8, "新密码至少8位")
    .regex(/[A-Z]/, "需包含大写字母")
    .regex(/[a-z]/, "需包含小写字母")
    .regex(/[0-9]/, "需包含数字"),
  confirm: z.string().min(1, "请确认新密码"),
}).refine(d => d.newPwd === d.confirm, {
  message: "两次输入的新密码不一致",
  path: ["confirm"],
});

type FormData = z.infer<typeof schema>;

interface Props { open: boolean; onClose: () => void; }

export default function ChangePasswordDialog({ open, onClose }: Props) {
  const [loading, setLoading] = useState(false);
  const { register, handleSubmit, reset, watch, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { oldPwd: "", newPwd: "", confirm: "" },
  });

  const newPassword = watch("newPwd") || "";

  // Simple strength meter
  const getStrength = (pw: string): { score: number; label: string; color: string } => {
    let score = 0;
    if (pw.length >= 8) score++;
    if (/[A-Z]/.test(pw)) score++;
    if (/[a-z]/.test(pw)) score++;
    if (/[0-9]/.test(pw)) score++;
    if (/[^A-Za-z0-9]/.test(pw)) score++;
    if (score <= 1) return { score, label: "弱", color: "bg-red-500" };
    if (score <= 2) return { score, label: "较弱", color: "bg-orange-500" };
    if (score <= 3) return { score, label: "中等", color: "bg-yellow-500" };
    if (score <= 4) return { score, label: "强", color: "bg-green-500" };
    return { score, label: "很强", color: "bg-green-600" };
  };

  const strength = newPassword ? getStrength(newPassword) : null;

  async function onSubmit(data: FormData) {
    setLoading(true);
    try {
      await changePassword(data.oldPwd, data.newPwd);
      toast.success("密码修改成功");
      reset();
      onClose();
    } catch (ex) {
      toast.error(ex instanceof ApiError ? ex.message : "修改失败，请稍后重试");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) { reset(); onClose(); } }}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>修改密码</DialogTitle>
          <DialogDescription>请输入旧密码并设置新密码（至少8位，含大小写字母和数字）</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-2">
          <div className="space-y-1">
            <Label htmlFor="oldpwd">旧密码</Label>
            <Input id="oldpwd" type="password" autoComplete="current-password" {...register("oldPwd")} />
            {errors.oldPwd && <p className="text-sm text-red-500">{errors.oldPwd.message}</p>}
          </div>
          <div className="space-y-1">
            <Label htmlFor="newpwd">新密码</Label>
            <Input id="newpwd" type="password" autoComplete="new-password" {...register("newPwd")} />
            {strength && (
              <div className="mt-1">
                <div className="flex gap-1">
                  {[1,2,3,4,5].map(i => (
                    <div key={i} className={`h-1 flex-1 rounded ${i <= strength.score ? strength.color : "bg-gray-200"}`} />
                  ))}
                </div>
                <p className="text-xs text-gray-500 mt-0.5">密码强度：{strength.label}</p>
              </div>
            )}
            {errors.newPwd && <p className="text-sm text-red-500">{errors.newPwd.message}</p>}
          </div>
          <div className="space-y-1">
            <Label htmlFor="confirm">确认新密码</Label>
            <Input id="confirm" type="password" autoComplete="new-password" {...register("confirm")} />
            {errors.confirm && <p className="text-sm text-red-500">{errors.confirm.message}</p>}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => { reset(); onClose(); }}>
              取消
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? "提交中..." : "确认修改"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
