import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api, tokenStore } from "./api";

interface AuthState { username: string | null; loading: boolean; login: (u: string, p: string, remember: boolean) => Promise<void>; logout: () => Promise<void>; setUsername: (u: string) => void }
const Ctx = createContext<AuthState>(null as unknown as AuthState);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [username, setUsername] = useState<string | null>(null);
  const [loading, setLoading] = useState(!!tokenStore.get());

  useEffect(() => {
    if (!tokenStore.get()) return;
    api("/api/auth/me").then((r) => setUsername(r.username)).catch(() => tokenStore.clear()).finally(() => setLoading(false));
  }, []);
  useEffect(() => {
    const h = () => setUsername(null);
    window.addEventListener("hc:unauthorized", h);
    return () => window.removeEventListener("hc:unauthorized", h);
  }, []);

  const login = useCallback(async (u: string, p: string, remember: boolean) => {
    const r = await api("/api/auth/login", { method: "POST", body: { username: u, password: p, remember }, auth: false });
    tokenStore.set(r.access_token, remember);
    setUsername(r.username);
  }, []);
  const logout = useCallback(async () => {
    try { await api("/api/auth/logout", { method: "POST" }); } catch { /* token may already be invalid */ }
    tokenStore.clear(); setUsername(null);
  }, []);
  return <Ctx.Provider value={{ username, loading, login, logout, setUsername }}>{children}</Ctx.Provider>;
}
