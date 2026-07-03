// components/layout/RoleLayout.tsx — 角色布局（顶部导航 + Tab）
import { type ReactNode, useState } from "react";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import ChangePasswordDialog from "@/components/ChangePasswordDialog";
import NotificationBell from "@/components/NotificationBell";
import { useTheme } from "next-themes";
import { Sun, Moon, HelpCircle } from "lucide-react";

type Tab = { key: string; label: string };

const roleColors: Record<string, string> = {
  student: "from-blue-600 to-blue-800",
  teacher: "from-emerald-600 to-emerald-800",
  admin:   "from-purple-700 to-purple-900",
};

interface Props {
  tabs: Tab[];
  active: string;
  onTab: (k: string) => void;
  children: ReactNode;
  onShowGuide?: () => void;
}

export default function RoleLayout({ tabs, active, onTab, children, onShowGuide }: Props) {
  const { user, logout } = useAuth();
  const gradient = roleColors[user?.role || "student"];
  const [pwdOpen, setPwdOpen] = useState(false);
  const { theme, setTheme } = useTheme();

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* 顶部 */}
      <header className={`bg-gradient-to-r ${gradient} text-white px-6 py-4 shadow-md`}>
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold">毕业设计管理系统</h1>
            <p className="text-sm opacity-80">
              {user?.name}（{user?.uid}）
            </p>
          </div>
          <div className="flex items-center gap-2">
            {onShowGuide && (
              <Button variant="outline" size="sm"
                className="bg-white text-gray-800 hover:bg-gray-100 dark:bg-gray-800 dark:text-gray-100 dark:hover:bg-gray-700"
                onClick={onShowGuide}
                title="重新查看使用指南"
              >
                <HelpCircle className="h-4 w-4 mr-1" />
                使用指南
              </Button>
            )}
            <Button variant="outline" size="sm"
              className="bg-white text-gray-800 hover:bg-gray-100 dark:bg-gray-800 dark:text-gray-100 dark:hover:bg-gray-700"
              onClick={() => setPwdOpen(true)}
            >
              修改密码
            </Button>
            <Button
              variant="outline" size="sm"
              className="bg-white text-gray-800 hover:bg-gray-100 dark:bg-gray-800 dark:text-gray-100 dark:hover:bg-gray-700"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              title={theme === "dark" ? "切换亮色模式" : "切换暗色模式"}
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
            <NotificationBell />
            <Button
              variant="secondary" size="sm"
              onClick={logout}
            >
              退出登录
            </Button>
          </div>
        </div>

        {/* Tab 导航 */}
        <div className="max-w-7xl mx-auto mt-3">
          <Tabs value={active} onValueChange={onTab}>
            <TabsList className="bg-white/20 dark:bg-white/10">
              {tabs.map((t) => (
                <TabsTrigger
                  key={t.key}
                  value={t.key}
                  className="text-white/80 data-[state=active]:bg-white data-[state=active]:text-gray-800 dark:text-white/60 dark:data-[state=active]:bg-white dark:data-[state=active]:text-gray-900"
                >
                  {t.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>
      </header>

      {/* 内容 */}
      <main className="max-w-7xl mx-auto p-6">
        {children}
      </main>

      {/* 修改密码弹窗 */}
      <ChangePasswordDialog open={pwdOpen} onClose={() => setPwdOpen(false)} />
    </div>
  );
}
