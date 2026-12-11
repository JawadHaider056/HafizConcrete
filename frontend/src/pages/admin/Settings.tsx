import { Eye, EyeOff, Save } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Card, Field, PageHeader, Skeleton, Spinner } from "@/components/ui";
import { api, tokenStore } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { fmtDateTime } from "@/lib/format";
import { useToast } from "@/lib/toast";
import { useApi } from "@/lib/useApi";

export default function Settings() {
  const toast = useToast(); const { username, setUsername } = useAuth(); const { data, reload } = useApi<Record<string, string>>("/api/admin/settings"); const { data: inq, reload: rInq } = useApi<any[]>("/api/admin/inquiries");
  const [f, setF] = useState<Record<string, string>>({}); const [busy, setBusy] = useState(false);
  useEffect(() => { if (data) setF(data); }, [data]); const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  async function save(e: FormEvent) {
    e.preventDefault(); setBusy(true);
    try { await api("/api/admin/settings", { method: "PUT", body: { factory_phone: f.factory_phone, factory_address: f.factory_address, whatsapp_number: f.whatsapp_number, contact_email: f.contact_email, maps_embed_url: f.maps_embed_url, currency: f.currency, low_stock_default: Number(f.low_stock_default), critical_stock_default: Number(f.critical_stock_default) } }); toast.ok("Settings saved"); reload(); }
    catch (err: any) { toast.err(err.message); } finally { setBusy(false); }
  }
  const [cp, setCp] = useState(""); const [nu, setNu] = useState(""); const [np, setNp] = useState(""); const [show, setShow] = useState(false); const [b2, setB2] = useState(false);
  async function creds(e: FormEvent) {
    e.preventDefault(); setB2(true);
    try { const r = await api("/api/auth/credentials", { method: "POST", body: { current_password: cp, new_username: nu || undefined, new_password: np || undefined } }); tokenStore.set(r.access_token, !!localStorage.getItem("hc_token")); setUsername(r.username); setCp(""); setNu(""); setNp(""); toast.ok("Login details updated"); }
    catch (err: any) { toast.err(err.message); } finally { setB2(false); }
  }
  async function read(id: number) { await api(`/api/admin/inquiries/${id}/read`, { method: "POST" }); rInq(); }
  if (!data) return <Skeleton className="h-96" />;
  return (<><PageHeader title="Settings" subtitle="Contact details, stock alerts and admin login" />
    <div className="grid gap-6 xl:grid-cols-2">
      <Card className="p-6"><h2 className="font-display text-2xl font-semibold uppercase">Factory & website</h2><p className="mb-4 text-xs text-concrete-500">Shown on the public Contact page and footer. Leave blank to hide.</p>
        <form onSubmit={save} className="space-y-4">
          <Field label="Phone number"><input className="input" value={f.factory_phone ?? ""} onChange={set("factory_phone")} /></Field>
          <Field label="WhatsApp number" hint="International format, e.g. 923001234567. Enables the WhatsApp buttons."><input className="input" value={f.whatsapp_number ?? ""} onChange={set("whatsapp_number")} /></Field>
          <Field label="Email"><input className="input" type="email" value={f.contact_email ?? ""} onChange={set("contact_email")} /></Field>
          <Field label="Factory address"><textarea className="input" value={f.factory_address ?? ""} onChange={set("factory_address")} /></Field>
          <Field label="Google Maps embed URL" hint="Google Maps → Share → Embed a map → copy the link inside src (it starts with https://www.google.com/maps/embed)."><input className="input" value={f.maps_embed_url ?? ""} onChange={set("maps_embed_url")} /></Field>
          <div className="grid gap-4 sm:grid-cols-3"><Field label="Currency"><input className="input" value={f.currency ?? ""} maxLength={8} onChange={set("currency")} /></Field>
            <Field label="Default low stock ≤"><input className="input" type="number" min={0} value={f.low_stock_default ?? ""} onChange={set("low_stock_default")} /></Field><Field label="Default critical ≤"><input className="input" type="number" min={0} value={f.critical_stock_default ?? ""} onChange={set("critical_stock_default")} /></Field></div>
          <button className="btn-primary" disabled={busy}>{busy ? <Spinner /> : <Save className="h-4 w-4" />}Save settings</button></form></Card>
      <div className="space-y-6">
        <Card className="p-6"><h2 className="font-display text-2xl font-semibold uppercase">Admin login</h2><p className="mb-4 text-xs text-concrete-500">Signed in as <b>{username}</b>. Changing details signs out other sessions.</p>
          <form onSubmit={creds} className="space-y-4"><Field label="Current password"><input className="input" type={show ? "text" : "password"} value={cp} onChange={(e) => setCp(e.target.value)} required autoComplete="current-password" /></Field>
            <Field label="New username (optional)"><input className="input" value={nu} onChange={(e) => setNu(e.target.value)} minLength={3} pattern="[A-Za-z0-9_.\-]+" autoComplete="username" /></Field>
            <Field label="New password (optional)" hint="10+ characters with upper-case, lower-case and a digit."><div className="relative"><input className="input pr-10" type={show ? "text" : "password"} value={np} onChange={(e) => setNp(e.target.value)} minLength={10} autoComplete="new-password" /><button type="button" className="absolute right-3 top-2.5 text-concrete-500" onClick={() => setShow(!show)} aria-label="Toggle visibility">{show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div></Field>
            <button className="btn-dark" disabled={b2 || (!nu && !np)}>{b2 && <Spinner />}Update login details</button></form></Card>
        <Card className="p-6"><h2 className="font-display text-2xl font-semibold uppercase">Website messages</h2>
          {!inq?.length ? <p className="mt-3 text-sm text-concrete-500">No messages yet.</p> : <ul className="mt-3 max-h-80 divide-y overflow-auto">{inq.map((m) => <li key={m.id} className="py-3 text-sm"><div className="flex items-center justify-between gap-2"><b>{m.name}{!m.is_read && <span className="ml-2 rounded-full bg-accent-500 px-2 py-0.5 text-[10px] font-bold text-navy-950">NEW</span>}</b><span className="text-xs text-concrete-500">{fmtDateTime(m.created_at)}</span></div>
            <p className="mt-1 whitespace-pre-wrap text-concrete-700">{m.message}</p><p className="mt-1 text-xs text-concrete-500">{[m.phone, m.email].filter(Boolean).join(" · ")}</p>{!m.is_read && <button className="btn-ghost btn-sm mt-2" onClick={() => read(m.id)}>Mark as read</button>}</li>)}</ul>}</Card>
        <Card className="p-6"><h2 className="font-display text-2xl font-semibold uppercase">Your data</h2><p className="mt-2 text-sm text-concrete-600">Exports and backups are in <Link className="font-semibold underline" to="/admin/reports">Reports & Analytics</Link> (full Excel/JSON export). Automated encrypted backups are configured on the server; see <code className="rounded bg-concrete-100 px-1">docs/BACKUP_AND_RECOVERY.md</code>.</p></Card>
      </div></div></>);
}
