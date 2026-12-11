import { Fragment, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Card, ErrorBox, Field, LevelBadge, Modal, PageHeader, Spinner, TableSkeleton, Tabs } from "@/components/ui";
import { api } from "@/lib/api";
import { fmtMoney, fmtNum } from "@/lib/format";
import { useToast } from "@/lib/toast";
import type { Category, StockItem } from "@/lib/types";
import { useApi } from "@/lib/useApi";

function Edit({ item, onClose, onSaved, cur }: { item: StockItem | null; onClose: () => void; onSaved: () => void; cur: string }) {
  const toast = useToast(); const [price, setPrice] = useState(""); const [low, setLow] = useState(""); const [crit, setCrit] = useState(""); const [busy, setBusy] = useState(false); const [key, setKey] = useState<number | null>(null);
  if (item && key !== item.id) { setKey(item.id); setPrice(item.unit_price?.toString() ?? ""); setLow(String(item.low_threshold)); setCrit(String(item.critical_threshold)); }
  async function save(e: FormEvent) {
    e.preventDefault(); if (!item) return; setBusy(true);
    try { const body: any = { low_threshold: Number(low), critical_threshold: Number(crit) }; if (price === "") body.clear_price = true; else body.unit_price = Number(price);
      await api(`/api/admin/products/${item.id}`, { method: "PATCH", body }); toast.ok("Saved"); onSaved(); onClose();
    } catch (err: any) { toast.err(err.message); } finally { setBusy(false); }
  }
  return <Modal open={!!item} onClose={onClose} title={item?.size ?? ""} footer={<><button className="btn-ghost" onClick={onClose}>Cancel</button><button form="prod-form" className="btn-primary" disabled={busy}>{busy && <Spinner />}Save</button></>}>
    <form id="prod-form" onSubmit={save} className="space-y-4">
      <Field label={`Unit price (${cur})`} hint="Leave empty if the price is not set. Prices are never invented. New orders copy this price."><input className="input" type="number" min={0} step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} /></Field>
      <div className="grid grid-cols-2 gap-4"><Field label="Low-stock at or below"><input className="input" type="number" min={0} value={low} onChange={(e) => setLow(e.target.value)} required /></Field>
        <Field label="Critical at or below"><input className="input" type="number" min={0} value={crit} onChange={(e) => setCrit(e.target.value)} required /></Field></div>
      <p className="text-xs text-concrete-500">Thresholds apply to the <b>available</b> balance. Defaults for all sizes are in <Link to="/admin/settings" className="underline">Settings</Link>.</p></form></Modal>;
}

export default function Inventory() {
  const [cat, setCat] = useState<Category>("slab"); const [edit, setEdit] = useState<StockItem | null>(null);
  const { data, loading, error, reload } = useApi<{ items: StockItem[]; totals: any }>(`/api/admin/stock/${cat}`); const { data: s } = useApi<any>("/api/admin/settings"); const cur = s?.currency ?? "PKR";
  const groups = [...new Set((data?.items ?? []).map((i) => i.group))];
  return (<><PageHeader title="Inventory Balance" subtitle="Available balance = physical stock − reserved quantity" />
    <Tabs value={cat} onChange={setCat} items={[{ id: "slab", label: "Slabs" }, { id: "girder", label: "Girders" }]} />
    <div className="mb-4 flex flex-wrap gap-4 text-xs font-semibold">{[["healthy", "bg-emerald-500", "Healthy"], ["low", "bg-amber-500", "Low stock"], ["critical", "bg-red-500", "Critical"]].map(([, c, l]) => <span key={l} className="inline-flex items-center gap-2"><span className={`h-3 w-3 rounded-full ${c}`} />{l}</span>)}</div>
    <Card>{error && <ErrorBox message={error} retry={reload} />}{loading && !data ? <TableSkeleton rows={8} /> : data && (
      <div className="overflow-x-auto"><table className="w-full"><thead className="bg-concrete-50"><tr><th className="th">Size</th><th className="th text-right">Total physical stock</th><th className="th text-right">Reserved / ordered</th><th className="th text-right">Available balance</th><th className="th">Status</th><th className="th text-right">Unit price</th><th className="th" /></tr></thead>
        <tbody>{groups.map((g) => <Fragment key={g ?? "x"}>{g && <tr className="bg-navy-900 text-white"><td colSpan={7} className="px-4 py-2 font-display text-lg font-semibold uppercase tracking-wider">{g}</td></tr>}
          {data.items.filter((i) => i.group === g).map((i) => <tr key={i.id} className={`border-b border-concrete-100 ${i.level === "critical" ? "bg-red-50/60" : i.level === "low" ? "bg-amber-50/60" : ""}`}>
            <td className="td font-semibold">{i.size}</td><td className="td text-right tabular-nums">{fmtNum(i.physical)}</td><td className="td text-right tabular-nums">{fmtNum(i.reserved)}</td>
            <td className={`td text-right text-base font-bold tabular-nums ${i.level === "critical" ? "text-red-700" : i.level === "low" ? "text-amber-700" : "text-emerald-700"}`}>{fmtNum(i.available)}</td><td className="td"><LevelBadge level={i.level} /></td>
            <td className="td text-right">{i.unit_price === null ? <span className="text-concrete-400">Not set</span> : fmtMoney(i.unit_price, cur)}</td><td className="td text-right"><button className="btn-ghost btn-sm" onClick={() => setEdit(i)}>Price & alerts</button></td></tr>)}</Fragment>)}</tbody>
        <tfoot><tr className="bg-navy-900 font-bold text-white"><td className="td">TOTAL</td><td className="td text-right tabular-nums">{fmtNum(data.totals.physical)}</td><td className="td text-right tabular-nums">{fmtNum(data.totals.reserved)}</td><td className="td text-right tabular-nums text-accent-400">{fmtNum(data.totals.available)}</td><td colSpan={3} /></tr></tfoot></table></div>)}</Card>
    <Edit item={edit} onClose={() => setEdit(null)} onSaved={reload} cur={cur} /></>);
}
