import { motion } from "framer-motion";
import { Eye, EyeOff, KeyRound, Lock, ShieldCheck, User } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { Field, Logo, Spinner } from "@/components/ui";
import { IMAGES } from "@/config/site";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export default function Login() {
  const { username, login } = useAuth();
  const nav = useNavigate(); const loc = useLocation() as any;
  const [u, setU] = useState(""); const [p, setP] = useState(""); const [show, setShow] = useState(false); const [remember, setRemember] = useState(false);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(""); const [ok, setOk] = useState("");
  const [mode, setMode] = useState<"login" | "recover">("login");
  const [rk, setRk] = useState(""); const [np, setNp] = useState("");
  if (username) return <Navigate to="/admin" replace />;

  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setErr(""); setOk("");
    try {
      if (mode === "login") { await login(u, p, remember); nav(loc.state?.from ?? "/admin", { replace: true }); }
      else { await api("/api/auth/recover", { method: "POST", auth: false, body: { username: u, recovery_key: rk, new_password: np } }); setOk("Password updated. You can now log in."); setMode("login"); setP(""); setRk(""); setNp(""); }
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }
  return (
    <div className="relative grid min-h-screen place-items-center overflow-hidden bg-navy-950 px-4 py-10">
      <img src={IMAGES.heroSmall} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover opacity-20" />
      <div className="grid-lines absolute inset-0" aria-hidden /><div className="absolute -left-32 top-0 h-96 w-96 rounded-full bg-accent-500/20 blur-3xl" aria-hidden />
      <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} className="relative w-full max-w-md">
        <div className="mb-6 flex justify-center"><Link to="/"><Logo light size="lg" /></Link></div>
        <form onSubmit={submit} className="rounded-3xl bg-white/95 p-7 shadow-lift backdrop-blur sm:p-9">
          <div className="mb-6 flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl bg-navy-900 text-accent-400"><ShieldCheck className="h-5 w-5" /></span>
            <div><h1 className="font-display text-3xl font-bold uppercase leading-none">{mode === "login" ? "Admin sign in" : "Reset password"}</h1><p className="text-xs text-concrete-500">Authorised staff only</p></div></div>
          <div className="space-y-4">
            <Field label="Username"><div className="relative"><User className="absolute left-3 top-3 h-4 w-4 text-concrete-400" /><input className="input pl-10" value={u} onChange={(e) => setU(e.target.value)} required autoComplete="username" autoFocus /></div></Field>
            {mode === "login" ? (
              <Field label="Password"><div className="relative"><Lock className="absolute left-3 top-3 h-4 w-4 text-concrete-400" />
                <input className="input px-10" type={show ? "text" : "password"} value={p} onChange={(e) => setP(e.target.value)} required autoComplete="current-password" />
                <button type="button" onClick={() => setShow(!show)} className="absolute right-3 top-2.5 text-concrete-500" aria-label={show ? "Hide password" : "Show password"}>{show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div></Field>
            ) : (<>
              <Field label="Recovery key" hint="The ADMIN_RECOVERY_KEY configured on the server."><div className="relative"><KeyRound className="absolute left-3 top-3 h-4 w-4 text-concrete-400" /><input className="input pl-10" type="password" value={rk} onChange={(e) => setRk(e.target.value)} required autoComplete="off" /></div></Field>
              <Field label="New password" hint="At least 10 characters with upper-case, lower-case and a digit."><input className="input" type={show ? "text" : "password"} value={np} onChange={(e) => setNp(e.target.value)} required minLength={10} autoComplete="new-password" /></Field></>)}
            {mode === "login" && <label className="flex items-center gap-2 text-sm text-concrete-700"><input type="checkbox" className="h-4 w-4 rounded accent-accent-500" checked={remember} onChange={(e) => setRemember(e.target.checked)} />Keep me signed in on this device (14 days)</label>}
            {err && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800 ring-1 ring-red-200">{err}</p>}
            {ok && <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800 ring-1 ring-emerald-200">{ok}</p>}
            <button className="btn-primary w-full py-3 text-base" disabled={busy}>{busy && <Spinner />}{mode === "login" ? "Sign in" : "Reset password"}</button>
            <button type="button" className="w-full text-center text-sm font-semibold text-navy-600 hover:underline" onClick={() => { setMode(mode === "login" ? "recover" : "login"); setErr(""); setOk(""); }}>{mode === "login" ? "Forgot password?" : "Back to sign in"}</button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
