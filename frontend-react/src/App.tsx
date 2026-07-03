// App.tsx — 路由入口
import { Component, type ReactNode } from "react";
import { AuthProvider, useAuth } from "@/lib/auth";
import LoginPage from "@/pages/LoginPage";
import StudentPage from "@/pages/student/StudentPage";
import TeacherPage from "@/pages/teacher/TeacherPage";
import AdminPage from "@/pages/admin/AdminPage";
import { Toaster } from "@/components/ui/sonner";
import { ThemeProvider } from "next-themes";
import { Button } from "@/components/ui/button";

// ── 全局错误边界 ──
class ErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean; error: Error | null }> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-8">
          <h1 className="text-2xl font-bold text-red-600">页面发生错误</h1>
          <p className="text-gray-600 text-center max-w-md">
            {this.state.error?.message || "未知错误"}
          </p>
          <Button onClick={() => { this.setState({ hasError: false, error: null }); window.location.reload(); }}>
            刷新页面
          </Button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
      <ErrorBoundary>
        <AuthProvider>
          <AppRouter />
          <Toaster richColors position="top-center" />
        </AuthProvider>
      </ErrorBoundary>
    </ThemeProvider>
  );
}

function AppRouter() {
  const { user } = useAuth();

  // 注意：不要根据 loading 卸载 LoginPage，
  // 否则登录过程中的错误信息会被 Reset 掉无法显示。
  // LoginPage 自己通过按钮文字"登录中..."管理自己的 loading 状态。
  if (!user) return <LoginPage />;

  switch (user.role) {
    case "student": return <StudentPage />;
    case "teacher": return <TeacherPage />;
    case "admin":   return <AdminPage />;
    default:        return <LoginPage />;
  }
}
