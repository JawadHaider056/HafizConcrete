import { Download, FileText, MessageCircle, Printer, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { api, openPdf } from "@/lib/api";
import { fmtDateTime, fmtMoney, STATUSES, waLink } from "@/lib/format";
import { useToast } from "@/lib/toast";
import type { Category, Order, Page } from "@/lib/types";
import { useApi, useDebounced } from "@/lib/useApi";
import { Badge, Card, Confirm, Empty, ErrorBox, Field, Modal, Pagination, Spinner, TableSkeleton } from "./ui";

const NEXT: Record<string, string[]> = {
  Pending: ["Confirmed", "Cancelled"], Confirmed: ["In Production", "Ready for Delivery", "Delivered", "Cancelled"],
  "In Production": ["Ready for Delivery", "Delivered", "Cancelled"], "Ready for Delivery": ["Delivered", "Cancelled"], Delivered: [], Cancelled: [],
};
const HINT: Record<string, string> = {
  Confirmed: "Reserves the stock for this order.", Delivered: "Deducts the reserved quantity from physical stock (once).", Cancelled: "Releases any reserved stock.",
};

export function OrderDetail({ id, onClose, onChanged, currency }: { id: number | null; onClose: () => void; onChanged: () => void; currency: string }) {
  const toast = useToast();
  const { data: o, reload, loading, setData } = useApi<Order>(id ? `/api/admin/orders/${id}` : null);
  const [target, setTarget] = useState<string | null>(null);
  const [reason, setReason] = useState(""); const [busy, setBusy] = useState(false);
  const [remarks, setRemarks] = useState(""); const [price, setPrice] = useState("");
  useEffect(() => { if (o) { setRemarks(o.admin_remarks ?? ""); setPrice(o.unit_price?.toString() ?? ""); } }, [o?.id, o?.updated_at]); // eslint-disable-line

  async function change() {
    if (!o || !target) return; setBusy(true);
    try { const r = await api<Order>(`/api/admin/orders/${o.id}/status`, { method: "POST", body: { status: target, remark: target === "Cancelled" ? undefined : reason || undefined, reason: target === "Cancelled" ? reason : undefined } });
      setData(r); toast.ok(`Order ${r.ref} is now ${r.status}`); setTarget(null); setReason(""); onChanged();
    } catch (e: any) { toast.err(e.message); } finally { setBusy(false); }
  }
  async function save() {
    if (!o) return; setBusy(true);
    try { const body: any = { admin_remarks: remarks }; if (price !== "" && Number(price) !== o.unit_price) body.unit_price = Number(price);
      const r = await api<Order>(`/api/admin/orders/${o.id}`, { method: "PATCH", body }); setData({ ...o, ...r, events: o.events, payments: o.payments }); toast.ok("Order updated"); reload(); onChanged();
    } catch (e: any) { toast.err(e.message); } finally { setBusy(false); }
  }
  const closed = o && (o.status === "Delivered" || o.status === "Cancelled");
  return (<>
    <Modal open={!!id} onClose={onClose} title={o ? `Order ${o.ref}` : "Order"} wide>
      {loading && !o && <TableSkeleton rows={4} cols={2} />}
      {o && <div className="space-y-6">
        <div className="flex flex-wrap items-center gap-3"><Badge>{o.status}</Badge><span className="text-xs text-concrete-500">Placed {fmtDateTime(o.created_at)} · {o.source === "public" ? "Website request" : o.source === "admin" ? "Entered by admin" : "Imported"} · FY {o.financial_year}</span></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl bg-concrete-50 p-4 text-sm"><p className="label">Customer</p><p className="font-semibold">{o.customer.name}</p><p>{o.customer.phone}</p>{o.customer.whatsapp && <p className="text-concrete-500">WhatsApp: {o.customer.whatsapp}</p>}
            <div className="mt-2 flex gap-2"><a className="btn-ghost btn-sm" href={`tel:${o.customer.phone}`}>Call</a><a className="btn-ghost btn-sm" target="_blank" rel="noreferrer" href={waLink(o.customer.whatsapp || o.customer.phone, `Hello ${o.customer.name}, regarding your HAFIZ CONCRETE order ${o.ref}.`)}><MessageCircle className="h-3.5 w-3.5" />WhatsApp</a></div></div>
          <div className="rounded-xl bg-concrete-50 p-4 text-sm"><p className="label">Product</p>{o.items && o.items.length > 1 ? <ul className="space-y-1">{o.items.map((it, i) => <li key={i} className="flex justify-between gap-3"><span className="font-semibold capitalize">{it.category}: {it.size}</span><b>× {it.quantity}</b></li>)}</ul> : <p className="font-semibold capitalize">{o.category}: {o.size}</p>}<p className="mt-1">Total quantity: <b>{o.quantity}</b></p>
            <p className="mt-1 text-xs text-concrete-500">Stock: {o.stock_deducted ? "deducted (delivered)" : o.stock_reserved ? "reserved" : "not reserved"}</p></div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2"><div><p className="label">Delivery address</p><p className="text-sm">{o.delivery_address || "—"}</p></div><div><p className="label">Customer notes</p><p className="text-sm">{o.notes || "—"}</p></div></div>
        {o.cancel_reason && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-800 ring-1 ring-red-200"><b>Cancelled:</b> {o.cancel_reason}</p>}
        <div className="grid grid-cols-3 gap-3 rounded-xl bg-navy-900 p-4 text-center text-white">
          <div><p className="text-[11px] uppercase tracking-wider text-white/50">Total</p><p className="font-display text-2xl font-bold">{fmtMoney(o.total_amount, currency)}</p></div>
          <div><p className="text-[11px] uppercase tracking-wider text-white/50">Received</p><p className="font-display text-2xl font-bold text-emerald-300">{fmtMoney(o.paid, currency)}</p></div>
          <div><p className="text-[11px] uppercase tracking-wider text-white/50">Balance</p><p className="font-display text-2xl font-bold text-accent-400">{o.total_amount === null ? "—" : fmtMoney(o.balance, currency)}</p></div></div>
        {!closed && <div className="grid gap-4 sm:grid-cols-2">
          <Field label={`Unit price (${currency})`} hint="Configure product prices in Inventory Balance, or set a custom price for this order."><input className="input" type="number" min={0} step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} /></Field>
          <Field label="Admin remarks"><textarea className="input min-h-[44px]" value={remarks} onChange={(e) => setRemarks(e.target.value)} maxLength={1000} /></Field>
          <div className="sm:col-span-2"><button className="btn-dark btn-sm" onClick={save} disabled={busy}>{busy && <Spinner />}Save changes</button></div></div>}
        {closed && o.admin_remarks && <div><p className="label">Admin remarks</p><p className="text-sm">{o.admin_remarks}</p></div>}
        {NEXT[o.status].length > 0 && <div><p className="label">Update status</p><div className="flex flex-wrap gap-2">
          {NEXT[o.status].map((s) => <button key={s} className={s === "Cancelled" ? "btn-ghost btn-sm !text-red-700" : s === "Delivered" ? "btn-primary btn-sm" : "btn-dark btn-sm"} onClick={() => { setTarget(s); setReason(""); }}>{s === "Confirmed" && o.status === "Pending" ? "Confirm order" : s === "Cancelled" ? (o.status === "Pending" ? "Reject / Cancel" : "Cancel order") : `Mark ${s}`}</button>)}</div></div>}
        <div><p className="label">Order history</p><ol className="relative space-y-3 border-l-2 border-concrete-200 pl-5">
          {o.events?.map((e, i) => <li key={i} className="relative text-sm"><span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full bg-accent-500 ring-4 ring-white" /><b>{e.to}</b>{e.from && <span className="text-concrete-500"> (from {e.from})</span>}<span className="block text-xs text-concrete-500">{fmtDateTime(e.at)} · {e.by}{e.remark ? ` · ${e.remark}` : ""}</span></li>)}</ol></div>
        {!!o.payments?.length && <div><p className="label">Payments</p><ul className="divide-y rounded-xl ring-1 ring-concrete-200">{o.payments.map((p) => <li key={p.id} className="flex items-center justify-between gap-2 px-4 py-2.5 text-sm"><span>{p.receipt_no} · {p.paid_on} · {p.method}{p.voided && <Badge tone="VOID">VOID</Badge>}</span><span className="font-semibold">{fmtMoney(p.amount, currency)}</span></li>)}</ul></div>}
        <div className="flex flex-wrap gap-2 border-t border-concrete-200 pt-4">
          <button className="btn-ghost" onClick={() => openPdf(`/api/admin/orders/${o.id}/invoice.pdf`).catch((e) => toast.err(e.message))}><Printer className="h-4 w-4" />Print invoice</button>
          {o.total_amount !== null && o.status !== "Cancelled" && <a className="btn-ghost" href={`/admin/finance?customer=${o.customer.id}&order=${o.id}`}><FileText className="h-4 w-4" />Record payment</a>}</div>
      </div>}
    </Modal>
    <Confirm open={!!target} onClose={() => setTarget(null)} onConfirm={change} busy={busy} danger={target === "Cancelled"} title={target === "Cancelled" ? "Cancel this order?" : `Change status to ${target}?`}
      confirmLabel={target === "Cancelled" ? "Yes, cancel order" : "Yes, update"} message={<>{o && <p>Order <b>{o.ref}</b>: {o.status} → <b>{target}</b>. {target && HINT[target]}</p>}</>}>
      <div className="mt-4"><Field label={target === "Cancelled" ? "Cancellation reason (required)" : "Remark (optional)"}><textarea className="input" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} /></Field></div>
    </Confirm></>);
}

export function OrdersPanel({ category, currency }: { category?: Category; currency: string }) {
  const params = new URLSearchParams(window.location.search);
  const [search, setSearch] = useState(""); const [status, setStatus] = useState(params.get("status") ?? ""); const [from, setFrom] = useState(""); const [to, setTo] = useState("");
  const [fy, setFy] = useState(""); const [cat, setCat] = useState<string>(category ?? ""); const [page, setPage] = useState(1); const [open, setOpen] = useState<number | null>(null);
  const q = useDebounced(search);
  const { data, loading, error, reload } = useApi<Page<Order>>("/api/admin/orders", { search: q, status, date_from: from, date_to: to, fy, category: category ?? cat, page, page_size: 20 });
  const { data: years } = useApi<{ years: string[] }>("/api/admin/financial-years");
  useEffect(() => setPage(1), [q, status, from, to, fy, cat]);
  return (<Card>
    <div className="grid gap-3 border-b border-concrete-200 p-4 sm:grid-cols-2 lg:grid-cols-6">
      <div className="relative lg:col-span-2"><Search className="absolute left-3 top-3 h-4 w-4 text-concrete-400" /><input className="input pl-9" placeholder="Search order no., customer, phone" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search orders" /></div>
      <select className="input" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status"><option value="">All statuses</option>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
      {!category && <select className="input" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Product"><option value="">Slabs & girders</option><option value="slab">Slabs</option><option value="girder">Girders</option></select>}
      <select className="input" value={fy} onChange={(e) => setFy(e.target.value)} aria-label="Financial year"><option value="">All years</option>{years?.years.map((y) => <option key={y}>{y}</option>)}</select>
      <input className="input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From date" /><input className="input" type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To date" />
    </div>
    {error && <ErrorBox message={error} retry={reload} />}
    {loading && !data ? <TableSkeleton /> : data && data.items.length === 0 ? <Empty title="No orders found" hint="Orders submitted from the website appear here automatically." /> : data && (<>
      <div className="overflow-x-auto"><table className="w-full"><thead className="bg-concrete-50"><tr><th className="th">Order</th><th className="th">Date</th><th className="th">Customer</th><th className="th">Product</th><th className="th text-right">Qty</th><th className="th">Status</th><th className="th text-right">Balance</th><th className="th" /></tr></thead>
        <tbody className="divide-y divide-concrete-100">{data.items.map((o) => (
          <tr key={o.id} className="cursor-pointer transition hover:bg-concrete-50" onClick={() => setOpen(o.id)}>
            <td className="td font-mono text-xs font-bold">{!o.seen && <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-accent-500" title="New" />}{o.ref}</td><td className="td whitespace-nowrap text-concrete-600">{fmtDateTime(o.created_at)}</td>
            <td className="td"><span className="font-semibold">{o.customer.name}</span><span className="block text-xs text-concrete-500">{o.customer.phone}</span></td>
            <td className="td whitespace-nowrap">{o.items && o.items.length > 1 ? o.items.map((it, i) => <span key={i} className="block text-sm"><span className="text-xs capitalize text-concrete-500">{it.category}</span> <span className="font-medium">{it.size}</span> <span className="text-concrete-500">× {it.quantity}</span></span>) : <><span className="text-xs capitalize text-concrete-500">{o.category}</span><span className="block font-medium">{o.size}</span></>}</td>
            <td className="td text-right font-semibold">{o.quantity}</td><td className="td"><Badge>{o.status}</Badge></td>
            <td className="td text-right">{o.total_amount === null ? <span className="text-concrete-400">—</span> : fmtMoney(o.balance, currency)}</td><td className="td text-right"><button className="btn-ghost btn-sm">View</button></td></tr>))}</tbody></table></div>
      <Pagination page={page} pageSize={20} total={data.total} onPage={setPage} /></>)}
    <OrderDetail id={open} onClose={() => setOpen(null)} onChanged={reload} currency={currency} />
  </Card>);
}
