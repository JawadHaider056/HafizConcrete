import { Search } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { OrderDetail } from "@/components/OrdersPanel";
import { Badge, Card, Empty, ErrorBox, PageHeader, Pagination, Skeleton, TableSkeleton } from "@/components/ui";
import { fmtDate, fmtDateTime, fmtMoney } from "@/lib/format";
import type { Customer, Order, Page, Payment } from "@/lib/types";
import { useApi, useDebounced } from "@/lib/useApi";

export function CustomerList() {
  const nav = useNavigate(); const [search, setSearch] = useState(""); const [due, setDue] = useState(false); const [page, setPage] = useState(1); const q = useDebounced(search);
  const { data, loading, error, reload } = useApi<Page<Customer>>("/api/admin/customers", { search: q, only_due: due, page, page_size: 20 }); const { data: s } = useApi<any>("/api/admin/settings"); const cur = s?.currency ?? "PKR";
  useEffect(() => setPage(1), [q, due]);
  return (<><PageHeader title="Customers" subtitle="Created automatically from website and phone orders" />
    <Card><div className="flex flex-wrap items-center gap-3 border-b border-concrete-200 p-4"><div className="relative min-w-52 flex-1"><Search className="absolute left-3 top-3 h-4 w-4 text-concrete-400" /><input className="input pl-9" placeholder="Search name or phone" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search customers" /></div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-accent-500" checked={due} onChange={(e) => setDue(e.target.checked)} />Only with balance due</label></div>
      {error && <ErrorBox message={error} retry={reload} />}
      {loading && !data ? <TableSkeleton /> : !data?.items.length ? <Empty title="No customers yet" hint="A customer record is created automatically when an order is submitted." /> : <>
        <div className="overflow-x-auto"><table className="w-full"><thead className="bg-concrete-50"><tr><th className="th">Customer</th><th className="th">Phone</th><th className="th text-right">Orders</th><th className="th text-right">Total purchases</th><th className="th text-right">Received</th><th className="th text-right">Outstanding</th></tr></thead>
          <tbody className="divide-y divide-concrete-100">{data.items.map((c) => <tr key={c.id} className="cursor-pointer hover:bg-concrete-50" onClick={() => nav(`/admin/customers/${c.id}`)}>
            <td className="td font-semibold">{c.name}</td><td className="td">{c.phone}</td><td className="td text-right">{c.total_orders}</td><td className="td text-right">{fmtMoney(c.total_purchases, cur)}</td><td className="td text-right">{fmtMoney(c.received, cur)}</td>
            <td className={`td text-right font-bold ${c.balance > 0 ? "text-red-700" : c.balance < 0 ? "text-emerald-700" : ""}`}>{fmtMoney(c.balance, cur)}{c.balance < 0 && " (credit)"}</td></tr>)}</tbody></table></div>
        <Pagination page={page} pageSize={20} total={data.total} onPage={setPage} /></>}</Card></>);
}

export function CustomerDetail() {
  const { id } = useParams(); const { data: c, loading, error, reload } = useApi<Customer & { orders: Order[]; payments: Payment[] }>(`/api/admin/customers/${id}`); const { data: s } = useApi<any>("/api/admin/settings"); const cur = s?.currency ?? "PKR"; const [open, setOpen] = useState<number | null>(null);
  if (error) return <ErrorBox message={error} retry={reload} />; if (loading || !c) return <Skeleton className="h-96" />;
  return (<><PageHeader title={c.name} subtitle={`${c.phone}${c.whatsapp ? ` · WhatsApp ${c.whatsapp}` : ""} · customer since ${fmtDate(c.created_at)}`} actions={<><Link to="/admin/customers" className="btn-ghost">← All customers</Link><Link to={`/admin/finance?customer=${c.id}`} className="btn-primary">Record payment</Link></>} />
    <div className="grid gap-4 sm:grid-cols-4">{[["Orders", String(c.total_orders)], ["Total purchases", fmtMoney(c.total_purchases, cur)], ["Received", fmtMoney(c.received, cur)], ["Outstanding", fmtMoney(c.balance, cur)]].map(([l, v]) => <Card key={l} className="p-5"><p className="label !mb-1">{l}</p><p className="font-display text-3xl font-bold">{v}</p></Card>)}</div>
    {c.address && <p className="mt-4 text-sm text-concrete-600"><b>Address:</b> {c.address}</p>}
    <h2 className="mb-3 mt-8 font-display text-2xl font-semibold uppercase">Order history</h2>
    <Card>{!c.orders.length ? <Empty title="No orders" /> : <div className="overflow-x-auto"><table className="w-full"><thead className="bg-concrete-50"><tr><th className="th">Order</th><th className="th">Date</th><th className="th">Product</th><th className="th text-right">Qty</th><th className="th">Status</th><th className="th text-right">Total</th><th className="th text-right">Balance</th></tr></thead>
      <tbody className="divide-y divide-concrete-100">{c.orders.map((o) => <tr key={o.id} className="cursor-pointer hover:bg-concrete-50" onClick={() => setOpen(o.id)}><td className="td font-mono text-xs font-bold">{o.ref}</td><td className="td">{fmtDate(o.created_at)}</td><td className="td">{o.size}</td><td className="td text-right">{o.quantity}</td><td className="td"><Badge>{o.status}</Badge></td><td className="td text-right">{fmtMoney(o.total_amount, cur)}</td><td className="td text-right">{o.total_amount === null ? "—" : fmtMoney(o.balance, cur)}</td></tr>)}</tbody></table></div>}</Card>
    <h2 className="mb-3 mt-8 font-display text-2xl font-semibold uppercase">Payments</h2>
    <Card>{!c.payments.length ? <Empty title="No payments recorded" /> : <div className="overflow-x-auto"><table className="w-full"><thead className="bg-concrete-50"><tr><th className="th">Receipt</th><th className="th">Date</th><th className="th">Order</th><th className="th">Method</th><th className="th text-right">Amount</th></tr></thead>
      <tbody className="divide-y divide-concrete-100">{c.payments.map((p) => <tr key={p.id} className={p.voided ? "opacity-50" : ""}><td className="td font-mono text-xs font-bold">{p.receipt_no}{p.voided && <Badge tone="VOID">VOID</Badge>}</td><td className="td">{fmtDate(p.paid_on)}</td><td className="td">{p.order_ref ?? "Account"}</td><td className="td">{p.method}</td><td className="td text-right font-semibold">{fmtMoney(p.amount, cur)}</td></tr>)}</tbody></table></div>}</Card>
    <OrderDetail id={open} onClose={() => setOpen(null)} onChanged={reload} currency={cur} /></>);
}
