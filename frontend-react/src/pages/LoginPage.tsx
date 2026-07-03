// pages/LoginPage.tsx — 登录 & 激活
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTheme } from "next-themes";
import { useAuth } from "@/lib/auth";
import { activateApi, ApiError } from "@/lib/api";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Sun, Moon } from "lucide-react";

export default function LoginPage() {
  const { theme, setTheme } = useTheme();

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 p-4">
      {/* 暗色模式切换按钮 */}
      <button
        onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
        className="fixed top-4 right-4 z-50 p-2.5 rounded-full bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm border border-gray-200 dark:border-gray-700 shadow-sm hover:shadow-md transition-all"
        title={theme === "dark" ? "切换亮色模式" : "切换暗色模式"}
      >
        {theme === "dark" ? (
          <Sun className="h-5 w-5 text-amber-500" />
        ) : (
          <Moon className="h-5 w-5 text-gray-600" />
        )}
      </button>

      <div className="w-full max-w-md">
        <h1 className="text-2xl font-bold text-center mb-6 text-gray-800 dark:text-gray-100">
          毕业设计管理系统
        </h1>
        <Tabs defaultValue="login">
          <TabsList className="w-full">
            <TabsTrigger value="login" className="flex-1">登录</TabsTrigger>
            <TabsTrigger value="activate" className="flex-1">账号激活</TabsTrigger>
          </TabsList>
          <TabsContent value="login"><LoginForm /></TabsContent>
          <TabsContent value="activate"><ActivateForm /></TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

const loginSchema = z.object({
  role: z.enum(["student", "teacher", "admin"]),
  account: z.string().min(1, "请输入账号"),
  password: z.string().min(1, "请输入密码"),
});

type LoginFormData = z.infer<typeof loginSchema>;

function LoginForm() {
  const { login, loading } = useAuth();
  const [apiErr, setApiErr] = useState("");

  const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: { role: "student", account: "", password: "" },
  });
  const currentRole = watch("role");

  const roles = [
    { k: "student" as const, label: "学生" },
    { k: "teacher" as const, label: "教师" },
    { k: "admin" as const, label: "管理员" },
  ];

  async function onSubmit(data: LoginFormData) {
    setApiErr("");
    try {
      await login(data.role, data.account, data.password);
    } catch (ex: unknown) {
      if (ex instanceof ApiError) {
        if (ex.message && ex.message !== String(ex.status)) {
          setApiErr(ex.message);
        } else {
          setApiErr("学号/账号不存在或密码错误");
        }
      } else {
        setApiErr("登录失败，请检查网络连接");
      }
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>登录</CardTitle>
        <CardDescription>选择身份并输入账号密码</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="flex gap-2">
            {roles.map((r) => (
              <Button
                key={r.k} type="button"
                variant={currentRole === r.k ? "default" : "outline"}
                className="flex-1" size="sm"
                onClick={() => setValue("role", r.k)}
              >
                {r.label}
              </Button>
            ))}
          </div>
          <div className="space-y-2">
            <Label>{currentRole === "student" ? "学号" : currentRole === "teacher" ? "教师编号" : "管理员账号"}</Label>
            <Input {...register("account")} placeholder="请输入账号" />
            {errors.account && <p className="text-sm text-red-500">{errors.account.message}</p>}
          </div>
          <div className="space-y-2">
            <Label>密码</Label>
            <Input type="password" {...register("password")} placeholder="请输入密码" />
            {errors.password && <p className="text-sm text-red-500">{errors.password.message}</p>}
          </div>
          {apiErr && <Alert variant="destructive"><AlertDescription>{apiErr}</AlertDescription></Alert>}
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "登录中..." : "登 录"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

const activateSchema = z.object({
  studentId: z.string().min(1, "学号必填"),
  activationCode: z.string().min(8, "激活校验码为8位").max(8),
  name: z.string().optional(),
  email: z.string().email("邮箱格式不正确").optional().or(z.literal("")),
  phone: z.string().optional(),
  password: z.string().min(8, "密码至少8位"),
  password2: z.string().min(1, "请确认密码"),
}).refine(d => d.password === d.password2, {
  message: "两次密码不一致",
  path: ["password2"],
});

type ActivateFormData = z.infer<typeof activateSchema>;

function ActivateForm() {
  const { login } = useAuth();
  const [msg, setMsg] = useState("");
  const [apiErr, setApiErr] = useState("");
  const [activating, setActivating] = useState(false);

  const { register, handleSubmit, setValue, formState: { errors } } = useForm<ActivateFormData>({
    resolver: zodResolver(activateSchema),
    defaultValues: { studentId: "", activationCode: "", name: "", email: "", phone: "", password: "", password2: "" },
  });

  async function onSubmit(data: ActivateFormData) {
    setMsg(""); setApiErr(""); setActivating(true);
    try {
      const r = await activateApi(
        data.studentId, data.activationCode, data.password,
        data.name || undefined, data.email || undefined, data.phone || undefined
      );
      // 激活成功后自动登录
      setMsg(r.msg || "激活成功，正在自动登录...");
      await login("student", data.studentId, data.password);
      // login 成功后 auth context 会自动触发路由跳转到学生主页
    } catch (ex: unknown) {
      setApiErr(ex instanceof Error ? ex.message : "激活失败");
      setActivating(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>学生账号激活</CardTitle>
        <CardDescription>请向管理员获取激活校验码，填写后完成账号激活</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label>学号 *</Label>
            <Input {...register("studentId")} placeholder="202401001004" />
            {errors.studentId && <p className="text-sm text-red-500">{errors.studentId.message}</p>}
          </div>
          <div className="space-y-2">
            <Label>激活校验码 *</Label>
            <Input
              {...register("activationCode")}
              onChange={(e) => setValue("activationCode", e.target.value.toUpperCase())}
              placeholder="由管理员提供，如 ABCD1234"
              maxLength={8}
              className="font-mono tracking-widest"
            />
            {errors.activationCode && <p className="text-sm text-red-500">{errors.activationCode.message}</p>}
          </div>
          <div className="space-y-2">
            <Label>姓名（核验，可选）</Label>
            <Input {...register("name")} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>邮箱（可选）</Label>
              <Input {...register("email")} />
              {errors.email && <p className="text-sm text-red-500">{errors.email.message}</p>}
            </div>
            <div className="space-y-2">
              <Label>手机号（可选）</Label>
              <Input {...register("phone")} />
            </div>
          </div>
          <div className="space-y-2">
            <Label>设置密码 *</Label>
            <Input type="password" {...register("password")} placeholder="至少8位" />
            {errors.password && <p className="text-sm text-red-500">{errors.password.message}</p>}
          </div>
          <div className="space-y-2">
            <Label>确认密码 *</Label>
            <Input type="password" {...register("password2")} />
            {errors.password2 && <p className="text-sm text-red-500">{errors.password2.message}</p>}
          </div>
          {apiErr && <Alert variant="destructive"><AlertDescription>{apiErr}</AlertDescription></Alert>}
          {msg && <Alert><AlertDescription>{msg}</AlertDescription></Alert>}
          <Button type="submit" className="w-full" disabled={activating}>
            {activating ? "正在激活..." : "激 活 账 号"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
