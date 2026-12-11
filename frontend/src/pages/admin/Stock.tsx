import { MinusCircle, PlusCircle, Search } from "lucide-react";
import { Fragment, useEffect, useState, type FormEvent } from "react";
import { OrdersPanel } from "@/components/OrdersPanel";
import { Badge, Card, Confirm, Empty, ErrorBox, Field, LevelBadge, Modal, PageHeader, Pagination, Spinner, Tabs, TableSkeleton } from "@/components/ui";
import { IMAGES } from "@/config/site";
import { api } from "@/lib/api";
import { fmtDateTime, fmtNum } from "@/lib/format";
import { useToast } from "@/lib/toast";
import type { Category, Page, StockItem, Txn } from "@/lib/types";
import { useApi, useDebounced } from "@/lib/useApi";

function StockModal({ mode, category, items, preset, onClose, onDone }: { mode: "add" | "remove" | null; category: Category; items: StockItem[]; preset?: number; onClose: () => void; onDone: () => void }) {
  const toast = useToast(); const [pid, setPid] = useState<string>(""); const [qty, setQty] = useState("1"); const [notes, setNotes] = useState(""); const [reason, setReason] = useState(""); const [busy, setBusy] = useState(false); const [ask, setAsk] = useState(false);
  useEffect(() => { if (mode) { setPid(preset ? String(preset) : ""); setQty("1"); setNotes(""); setReason(""); setAsk(false); } }, [mode, preset]);
  const sel = items.find((i) => String(i.id) === pid); const groups = [...new Set(items.map((i) => i.group))];
  const n = Number(qty); const bad = !pid || !Number.isInteger(n) || n < 1 || (mode === "remove" && (reason.trim().length < 3 || (sel && n > sel.available)));
  async function go(e?: FormEvent) {
    e?.preventDefault(); if (mode === "remove" && !ask) { setAsk(true); return; } setBusy(true);
    try { const r = await api(`/api/admin/stock/${mode}`, { method: "POST", body: { product_id: Number(pid), quantity: n, notes: notes || undefined, reason: mode === "remove" ? reason : undefined } });
      toast.ok(`${mode === "add" ? "Added" : "Removed"} ${n} × ${sel?.size} (${r.transaction})`); onDone(); onClose();
    } catch (err: any) { toast.err(err.message); setAsk(false); } finally { setBusy(false); }
  }
  return (<>
    <Modal open={!!mode && !ask} onClose={onClose} title={mode === "add" ? `Add ${category}s to stock` : `Remove ${category}s from stock`} footer={<><button className="btn-ghost" onClick={onClose}>Cancel</button><button form="stock-form" className={mode === "add" ? "btn-primary" : "btn-danger"} disabled={bad || busy}>{mode === "add" ? "Add to stock" : "Review removal"}</button></>}>
      <form id="stock-form" onSubmit={go} className="space-y-4">
        <Field label="Size"><select className="input" value={pid} onChange={(e) => setPid(e.target.value)} required autoFocus><option value="">Select size</option>
          {groups.map((g) => <Fragment key={g ?? "x"}>{g ? <optgroup label={g}>{items.filter((i) => i.group === g).map((i) => <option key={i.id} value={i.id}>{i.size} — avail. {i.available}</option>)}</optgroup> : items.filter((i) => !i.group).map((i) => <option key={i.id} value={i.id}>{i.size} — avail. {i.available}</option>)}</Fragment>)}</select></Field>
        {sel && <p className="rounded-xl bg-concrete-50 p-3 text-xs text-concrete-600">Physical <b>{sel.physical}</b> · Reserved <b>{sel.reserved}</b> · Available <b>{sel.available}</b></p>}
        <Field label="Quantity" error={mode === "remove" && sel && n > sel.available ? `Only ${sel.available} available to remove.` : undefined}><input className="input" type="number" min={1} step={1} inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value)} required /></Field>
        {mode === "remove" && <Field label="Reason for removal (required)"><input className="input" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} placeholder="e.g. Damaged, sold on counter" /></Field>}
        <Field label="Notes (optional)"><textarea className="input" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} /></Field>
      </form></Modal>
    <Confirm open={ask} onClose={() => setAsk(false)} onConfirm={() => go()} busy={busy} danger confirmLabel="Remove stock" title="Confirm stock removal" message={<>Remove <b>{n}</b> × <b>{sel?.size}</b> from stock?<br />Reason: {reason}<br />This is recorded permanently in the inventory history.</>} />
  </>);
}

function StockTable({ category, onChange }: { category: Category; onChange: () => void }) {
  const [search, setSearch] = useState(""); const [level, setLevel] = useState(""); const q = useDebounced(search);
  const { data, loading, error, reload } = useApi<{ items: StockItem[]; totals: any }>(`/api/admin/stock/${category}`, { search: q, level });
  const { data: all, reload: reloadAll } = useApi<{ items: StockItem[] }>(`/api/admin/stock/${category}`);
  const [mode, setMode] = useState<"add" | "remove" | null>(null); const [preset, setPreset] = useState<number | undefined>();
  const done = () => { reload(); reloadAll(); onChange(); };
  const rows = data?.items ?? []; const groups = [...new Set(rows.map((r) => r.group))];
  return (<Card>
    <div className="flex flex-wrap items-center gap-3 border-b border-concrete-200 p-4">
      <div className="relative min-w-52 flex-1"><Search className="absolute left-3 top-3 h-4 w-4 text-concrete-400" /><input className="input pl-9" placeholder="Search size" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search size" /></div>
      <select className="input w-auto" value={level} onChange={(e) => setLevel(e.target.value)} aria-label="Stock level"><option value="">All levels</option><option value="healthy">Healthy</option><option value="low">Low</option><option value="critical">Critical</option></select>
      <button className="btn-primary" onClick={() => { setPreset(undefined); setMode("add"); }}><PlusCircle className="h-4 w-4" />Add {category}s</button>
      <button className="btn-ghost" onClick={() => { setPreset(undefined); setMode("remove"); }}><MinusCircle className="h-4 w-4" />Remove</button></div>
    {error && <ErrorBox message={error} retry={reload} />}
    {loading && !data ? <TableSkeleton rows={8} /> : rows.length === 0 ? <Empty title="No sizes match" /> : (
      <div className="overflow-x-auto"><table className="w-full"><thead className="bg-concrete-50"><tr><th className="th">Size</th><th className="th text-right">Available qty</th><th className="th text-right">Reserved</th><th className="th text-right">Balance</th><th className="th">Status</th><th className="th">Last updated</th><th className="th text-right">Actions</th></tr></thead>
        <tbody>{groups.map((g) => <Fragment key={g ?? "x"}>
          {g && <tr className="bg-navy-900 text-white"><td colSpan={7} className="px-4 py-2 font-display text-lg font-semibold uppercase tracking-wider">{g}</td></tr>}
          {rows.filter((r) => r.group === g).map((r) => <tr key={r.id} className="border-b border-concrete-100 transition hover:bg-concrete-50">
            <td className="td font-semibold">{r.size}</td><td className="td text-right tabular-nums">{fmtNum(r.physical)}</td><td className="td text-right tabular-nums text-concrete-600">{fmtNum(r.reserved)}</td>
            <td className="td text-right font-bold tabular-nums">{fmtNum(r.available)}</td><td className="td"><LevelBadge level={r.level} /></td><td className="td whitespace-nowrap text-xs text-concrete-500">{fmtDateTime(r.updated_at)}</td>
            <td className="td text-right"><div className="flex justify-end gap-1.5"><button className="btn-ghost btn-sm" onClick={() => { setPreset(r.id); setMode("add"); }} aria-label={`Add ${r.size}`}>+ Add</button><button className="btn-ghost btn-sm" disabled={r.available < 1} onClick={() => { setPreset(r.id); setMode("remove"); }} aria-label={`Remove ${r.size}`}>− Remove</button></div></td></tr>)}</Fragment>)}</tbody>
        <tfoot><tr className="bg-concrete-100 font-bold"><td className="td">TOTAL</td><td className="td text-right tabular-nums">{fmtNum(data?.totals.physical)}</td><td className="td text-right tabular-nums">{fmtNum(data?.totals.reserved)}</td><td className="td text-right tabular-nums">{fmtNum(data?.totals.available)}</td><td colSpan={3} /></tr></tfoot></table></div>)}
    <StockModal mode={mode} category={category} items={all?.items ?? []} preset={preset} onClose={() => setMode(null)} onDone={done} />
  </Card>);
}

const TYPE_TONE: Record<string, string> = { ADD: "Delivered", OPENING: "Delivered", REMOVE: "Cancelled", RESERVE: "Confirmed", RELEASE: "Pending", DELIVER: "In Production" };
function History({ category }: { category: Category }) {
  const [page, setPage] = useState(1); const [type, setType] = useState("");
  const { data, loading, error, reload } = useApi<Page<Txn>>("/api/admin/stock-history", { category, txn_type: type, page, page_size: 25 });
  useEffect(() => setPage(1), [type]);
  return <Card><div className="flex items-center gap-3 border-b border-concrete-200 p-4"><select className="input w-auto" value={type} onChange={(e) => setType(e.target.value)} aria-label="Transaction type"><option value="">All transactions</option>{["ADD", "REMOVE", "RESERVE", "RELEASE", "DELIVER", "OPENING"].map((t) => <option key={t}>{t}</option>)}</select></div>
    {error && <ErrorBox message={error} retry={reload} />}
    {loading && !data ? <TableSkeleton /> : !data?.items.length ? <Empty title="No stock movements yet" hint="Every addition, removal, reservation and delivery is recorded here permanently." /> : <>
      <div className="overflow-x-auto"><table className="w-full"><thead className="bg-concrete-50"><tr><th className="th">Transaction</th><th className="th">Date & time</th><th className="th">Size</th><th className="th">Type</th><th className="th text-right">Physical Δ</th><th className="th text-right">Reserved Δ</th><th className="th text-right">Physical after</th><th className="th">Admin</th><th className="th">Notes</th></tr></thead>
        <tbody className="divide-y divide-concrete-100">{data.items.map((t) => <tr key={t.id}><td className="td font-mono text-xs font-bold">{t.code}</td><td className="td whitespace-nowrap text-xs">{fmtDateTime(t.created_at)}</td><td className="td whitespace-nowrap font-medium">{t.size}</td>
          <td className="td"><Badge tone={TYPE_TONE[t.type]}>{t.type}</Badge></td><td className={`td text-right font-semibold tabular-nums ${t.physical_delta > 0 ? "text-emerald-700" : t.physical_delta < 0 ? "text-red-700" : "text-concrete-400"}`}>{t.physical_delta > 0 ? "+" : ""}{t.physical_delta}</td>
          <td className="td text-right tabular-nums text-concrete-600">{t.reserved_delta > 0 ? "+" : ""}{t.reserved_delta}</td><td className="td text-right tabular-nums">{t.physical_after}</td><td className="td">{t.admin}</td><td className="td max-w-xs truncate text-xs text-concrete-500" title={t.notes ?? ""}>{t.notes}</td></tr>)}</tbody></table></div>
      <Pagination page={page} pageSize={25} total={data.total} onPage={setPage} /></>}</Card>;
}

export default function Stock({ category }: { category: Category }) {
  const [tab, setTab] = useState<"stock" | "orders" | "history">("stock"); const { data: s } = useApi<any>("/api/admin/settings"); const [k, setK] = useState(0);
  const title = category === "slab" ? "Slab Management" : "Girder Management";
  return (<><div className="mb-6 flex items-center justify-between gap-4"><PageHeader title={title} subtitle={category === "slab" ? "11 standard slab sizes" : "21 standard girder sizes: 4 × 10 and 5 × 13 sections"} /><img src={IMAGES[category]} alt="" aria-hidden className="hidden h-24 w-auto sm:block" /></div>
    <Tabs value={tab} onChange={setTab} items={[{ id: "stock", label: "Stock" }, { id: "orders", label: `${category === "slab" ? "Slab" : "Girder"} orders` }, { id: "history", label: "Inventory history" }]} />
    {tab === "stock" && <StockTable key={k} category={category} onChange={() => setK(0)} />}{tab === "orders" && <OrdersPanel category={category} currency={s?.currency ?? "PKR"} />}{tab === "history" && <History category={category} />}</>);
}
