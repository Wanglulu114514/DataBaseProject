// lib/auth.tsx — 认证上下文
// 使用 sessionStorage 而非 localStorage，Tab 级别隔离，多用户同时登录互不干扰
import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from "react";
import { loginApi, checkMe, setToken as saveToken, getToken } from "@/lib/api";
import type { Role, User } from "@/types";

interface AuthState {
  user: User | null;
  loading: boolean;
  login: (role: string, account: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthCtx = createContext<AuthState>(null!);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => {
    const t = getToken();
    if (!t) return null;
    // 从 sessionStorage 恢复用户信息（仅当前 Tab）
    const saved = sessionStorage.getItem("user");
    return saved ? JSON.parse(saved) : null;
  });
  const [loading, setLoading] = useState(false);

  // 页面刷新 / 从 sessionStorage 恢复用户后，立刻校验账号是否仍存在
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    checkMe().catch(() => {
      if (cancelled) return;
      saveToken(null);
      sessionStorage.removeItem("user");
      setUser(null);
    });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const login = useCallback(async (role: string, account: string, password: string) => {
    setLoading(true);
    try {
      const data = await loginApi(role, account, password);
      // 后端字段：access_token（兼容 token 作为备用）
      const tokenValue = data.access_token ?? data.token ?? "";
      // 后端字段：id（兼容 uid 作为备用）
      const uidValue = data.id ?? data.uid ?? "";
      saveToken(tokenValue);
      const u: User = {
        token: tokenValue,
        role: data.role as Role,
        uid: uidValue,
        name: data.name,
        // 后端 is_super=true 表示系统管理员（admin_id=1）
        is_super: data.role === "admin" && data.is_super === true,
      };
      sessionStorage.setItem("user", JSON.stringify(u));
      setUser(u);
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(() => {
    saveToken(null);
    sessionStorage.removeItem("user");
    setUser(null);
  }, []);

  return (
    <AuthCtx.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthCtx.Provider>
  );
}

export function useAuth() {
  return useContext(AuthCtx);
}
