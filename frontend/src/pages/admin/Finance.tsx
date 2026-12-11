import { Ban, Plus, Printer } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { Badge, Card, Confirm, Empty, ErrorBox, Field, Modal, PageHeader, Pagination, Spinner, TableSkeleton, Tabs } from "@/components/ui";
import { api, openPdf } from "@/lib/api";
import { fmtDate, fmtMoney } from "@/lib/format";
import { useToast } from "@/lib/toast";
import type { Customer, Order, Page, Payment } from "@/lib/types";
import { useApi } from "@/lib/useApi";

function PaymentModal({ open, onClose, onDone, presetCustomer, presetOrder, cur }: { open: boolean; onClose: () => void; onDone: () => void; presetCustomer?: string; presetOrder?: string; cur: string }) {
  const toast = useToast(); const [cid, setCid] = useState(""); const [oid, setOid] = useState(""); const [amount, setAmount] = useState(""); const [method, setMethod] = useState("Cash"); const [date, setDate] = useState(new Date().toISOString().slice(0, 10)); const [notes, setNotes] = useState(""); const [busy, setBusy] = useState(false);
  const { data: cust } = useApi<Page<Customer>>(open ? "/api/admin/customers" : null, { page_size: 200 });
  const { data: orders } = useApi<Page<Order>>(open && cid ? "/api/admin/orders" : null, { customer_id: cid, page_size: 100 });
  useEffect(() => { if (open) { setCid(presetCustomer ?? ""); setOid(presetOrder ?? ""); setAmount(""); setNotes(""); } }, [open, presetCustomer, presetOrder]);
  const payable = (orders?.items ?? []).filter((o) => o.status !== "Cancelled" && o.total_amount !== null && o.balance > 0); const sel = payable.find((o) => String(o.id) === oid);
  async function go(e: FormEvent) {
    e.preventDefault(); setBusy(true);
    try { const r = await api<Payment>("/api/admin/finance/payments", { method: "POST", body: { customer_id: Number(cid), order_id: oid ? Number(oid) : null, amount: Number(amount), method, paid_on: date, notes: notes || null } });
      toast.ok(`Payment ${r.receipt_no} recorded`); onDone(); onClose(); openPdf(`/api/admin/finance/payments/${r.id}/receipt.pdf`).catch(() => {});
    } catch (err: any) { toast.err(err.message); } finally { setBusy(false); }
  }
  return <Modal open={open} onClose={onClose} title="Record payment" footer={<><button className="btn-ghost" onClick={onClose}>Cancel</button><button form="pay-form" className="btn-primary" disabled={busy || !cid || !amount}>{busy && <Spinner />}Save & print receipt</button></>}>
    <form id="pay-form" onSubmit={go} className="space-y-4">
      <Field label="Customer"><select className="input" required value={cid} onChange={(e) => { setCid(e.target.value); setOid(""); }}><option value="">Select customer</option>{cust?.items.map((c) => <option key={c.id} value={c.id}>{c.name} — {c.phone}</option>)}</select></Field>
      <Field label="Apply to order (optional)" hint="Leave empty for an advance / account payment."><select className="input" value={oid} onChange={(e) => setOid(e.target.value)} disabled={!cid}><option value="">Account payment (no specific order)</option>{payable.map((o) => <option key={o.id} value={o.id}>{o.ref} · {o.size} · due {fmtMoney(o.balance, cur)}</option>)}</select></Field>
      <div className="grid gap-4 sm:grid-cols-2"><Field label={`Amount (${cur})`} hint={sel ? `Order balance: ${fmtMoney(sel.balance, cur)}` : undefined}><input className="input" type="number" min={0.01} step="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
        <Field label="Date"><input className="input" type="date" required value={date} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setDate(e.target.value)} /></Field></div>
      <Field label="Method"><select className="input" value={method} onChange={(e) => setMethod(e.target.value)}>{["Cash", "Bank Transfer", "Cheque", "Online", "Other"].map((m) => <option key={m}>{m}</option>)}</select></Field>
      <Field label="Notes"><input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} /></Field></form></Modal>;
}

export default function Finance() {
  const toast = useToast(); const [sp] = useSearchParams(); const [open, setOpen] = useState(!!sp.get("customer")); const [fy, setFy] = useState(""); const [tab, setTab] = useState<"ledger" | "payments">("ledger"); const [page, setPage] = useState(1);
  const [voidFor, setVoidFor] = useState<Payment | null>(null); const [reason, setReason] = useState(""); const [busy, setBusy] = useState(false);
  const { data: s } = useApi<any>("/api/admin/settings"); const cur = s?.currency ?? "PKR"; const { data: years } = useApi<{ years: string[] }>("/api/admin/financial-years");
  const { data: sum, reload: r1 } = useApi<any>("/api/admin/finance/summary", { fy }); const { data: cs, loading: l1, error: e1, reload: r2 } = useApi<Page<Customer>>(tab === "ledger" ? "/api/admin/customers" : null, { page_size: 200, only_due: false });
  const { data: pays, loading: l2, error: e2, reload: r3 } = useApi<Page<Payment>>(tab === "payments" ? "/api/admin/finance/payments" : null, { fy, page, page_size: 25 });
  const reload = () => { r1(); r2(); r3(); };
  async function doVoid() { if (!voidFor) return; if (reason.trim().length < 3) { toast.err("Please enter a reason (at least 3 characters)."); return; } setBusy(true); try { await api(`/api/admin/finance/payments/${voidFor.id}/void`, { method: "POST", body: { reason } }); toast.ok("Payment voided"); setVoidFor(null); setReason(""); reload(); } catch (e: any) { toast.err(e.message); } finally { setBusy(false); } }
  return (<><PageHeader title="Financial Management" subtitle="Customer ledger and payments. Kept separate from stock quantities." actions={<><select className="input w-auto" value={fy} onChange={(e) => { setFy(e.target.value); setPage(1); }} aria-label="Financial year"><option value="">Lifetime</option>{years?.years.map((y) => <option key={y}>{y}</option>)}</select><button className="btn-primary" onClick={() => setOpen(true)}><Plus className="h-4 w-4" />Record payment</button></>} />
    <div className="mb-6 grid gap-4 sm:grid-cols-3">{[["Total payable", sum?.payable], ["Total received", sum?.received], ["Outstanding", sum?.outstanding]].map(([l, v]) => <Card key={l as string} className="p-5"><p className="label !mb-1">{l}{fy ? ` · ${fy}` : " · lifetime"}</p><p className="font-display text-3xl font-bold">{v === undefined ? "…" : fmtMoney(v as number, cur)}</p></Card>)}</div>
    <p className="mb-4 text-xs text-concrete-500">Total payable = confirmed-or-later orders that have a price. Remaining balance = payable − payments received (voided payments excluded).</p>
    <Tabs value={tab} onChange={setTab} items={[{ id: "ledger", label: "Customer ledger" }, { id: "payments", label: "Payment history" }]} />
    <Card>{tab === "ledger" ? <>{e1 && <ErrorBox message={e1} retry={r2} />}{l1 && !cs ? <TableSkeleton /> : !cs?.items.length ? <Empty title="No customer accounts yet" /> : <div className="overflow-x-auto"><table className="w-full"><thead className="bg-concrete-50"><tr><th className="th">Customer</th><th className="th text-right">Total payable</th><th className="th text-right">Received</th><th className="th text-right">Remaining</th><th className="th" /></tr></thead>
      <tbody className="divide-y divide-concrete-100">{cs.items.map((c) => <tr key={c.id}><td className="td"><a className="font-semibold hover:underline" href={`/admin/customers/${c.id}`}>{c.name}</a><span className="block text-xs text-concrete-500">{c.phone}</span></td><td className="td text-right">{fmtMoney(c.total_purchases, cur)}</td><td className="td text-right">{fmtMoney(c.received, cur)}</td><td className={`td text-right font-bold ${c.balance > 0 ? "text-red-700" : ""}`}>{fmtMoney(c.balance, cur)}</td><td className="td text-right"><a className="btn-ghost btn-sm" href={`/admin/finance?customer=${c.id}`}>Pay</a></td></tr>)}</tbody></table></div>}</> :
      <>{e2 && <ErrorBox message={e2} retry={r3} />}{l2 && !pays ? <TableSkeleton /> : !pays?.items.length ? <Empty title="No payments recorded" /> : <><div className="overflow-x-auto"><table className="w-full"><thead className="bg-concrete-50"><tr><th className="th">Receipt</th><th className="th">Date</th><th className="th">Customer</th><th className="th">Order</th><th className="th">Method</th><th className="th text-right">Amount</th><th className="th">Notes</th><th className="th" /></tr></thead>
        <tbody className="divide-y divide-concrete-100">{pays.items.map((p) => <tr key={p.id} className={p.voided ? "bg-red-50/40 text-concrete-500" : ""}><td className="td font-mono text-xs font-bold">{p.receipt_no} {p.voided && <Badge tone="VOID">VOID</Badge>}</td><td className="td whitespace-nowrap">{fmtDate(p.paid_on)}</td><td className="td">{p.customer_name}</td><td className="td">{p.order_ref ?? "—"}</td><td className="td">{p.method}</td><td className={`td text-right font-semibold ${p.voided ? "line-through" : ""}`}>{fmtMoney(p.amount, cur)}</td><td className="td max-w-[200px] truncate text-xs">{p.void_reason ? `Void: ${p.void_reason}` : p.notes}</td>
          <td className="td text-right"><div className="flex justify-end gap-1"><button className="btn-ghost btn-sm" onClick={() => openPdf(`/api/admin/finance/payments/${p.id}/receipt.pdf`).catch((e) => toast.err(e.message))} aria-label="Print receipt"><Printer className="h-3.5 w-3.5" /></button>{!p.voided && <button className="btn-ghost btn-sm !text-red-700" onClick={() => setVoidFor(p)} aria-label="Void payment"><Ban className="h-3.5 w-3.5" /></button>}</div></td></tr>)}</tbody></table></div><Pagination page={page} pageSize={25} total={pays.total} onPage={setPage} /></>}</>}</Card>
    <PaymentModal open={open} onClose={() => setOpen(false)} onDone={reload} presetCustomer={sp.get("customer") ?? undefined} presetOrder={sp.get("order") ?? undefined} cur={cur} />
    <Confirm open={!!voidFor} onClose={() => setVoidFor(null)} onConfirm={doVoid} busy={busy} danger confirmLabel="Void payment" title="Void this payment?" message={<>Receipt <b>{voidFor?.receipt_no}</b> ({voidFor && fmtMoney(voidFor.amount, cur)}) stays in history marked VOID but no longer counts toward the balance.</>}><div className="mt-4"><Field label="Reason (required)"><input className="input" value={reason} onChange={(e) => setReason(e.target.value)} /></Field></div></Confirm></>);
}
