import { motion } from "framer-motion";
import { AlertTriangle, Boxes, CheckCircle2, Clock, Hourglass, Layers, Users, Wallet } from "lucide-react";
import { Link } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, ErrorBox, PageHeader, Skeleton } from "@/components/ui";
import { fmtMoney, fmtNum } from "@/lib/format";
import { useApi } from "@/lib/useApi";

const LEVEL_COLOR = { healthy: "#10b981", low: "#f59e0b", critical: "#ef4444" } as const;

function Stat({ icon: Icon, label, value, tone = "navy", to, i }: { icon: any; label: string; value: string; tone?: string; to?: string; i: number }) {
  const body = (
    <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="card group relative h-full overflow-hidden p-5 transition hover:-translate-y-0.5 hover:shadow-lift">
      <div className={`absolute -right-6 -top-6 h-24 w-24 rounded-full opacity-10 transition group-hover:scale-125 ${tone === "red" ? "bg-red-500" : tone === "amber" ? "bg-accent-500" : "bg-navy-900"}`} />
      <span className={`grid h-10 w-10 place-items-center rounded-xl ${tone === "red" ? "bg-red-50 text-red-600" : tone === "amber" ? "bg-accent-500/15 text-accent-700" : "bg-navy-900 text-accent-400"}`}><Icon className="h-5 w-5" /></span>
      <p className="mt-4 font-display text-4xl font-bold leading-none text-navy-950">{value}</p>
      <p className="mt-1.5 text-xs font-semibold uppercase tracking-wider text-concrete-500">{label}</p>
    </motion.div>);
  return to ? <Link to={to}>{body}</Link> : body;
}

function Dist({ title, data }: { title: string; data: any[] }) {
  return <Card className="p-5"><h3 className="font-display text-2xl font-semibold uppercase">{title}</h3>
    <div className="mt-3 h-72"><ResponsiveContainer><BarChart data={data} margin={{ left: -18, right: 6 }}><CartesianGrid vertical={false} stroke="#e7e7e4" />
      <XAxis dataKey="size" tick={false} axisLine={false} /><YAxis allowDecimals={false} tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
      <Tooltip cursor={{ fill: "#f2f5fa" }} contentStyle={{ borderRadius: 12, border: "none", boxShadow: "0 10px 30px rgba(0,0,0,.15)" }} />
      <Bar dataKey="available" name="Available" radius={[4, 4, 0, 0]}>{data.map((d, i) => <Cell key={i} fill={LEVEL_COLOR[d.level as keyof typeof LEVEL_COLOR]} />)}</Bar>
      <Bar dataKey="reserved" name="Reserved" fill="#94a3b8" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div>
    <p className="mt-1 text-xs text-concrete-500">Bars: available stock coloured by status (green healthy, amber low, red critical) and reserved quantity (grey). Hover for size.</p></Card>;
}

export default function Dashboard() {
  const { data: d, loading, error, reload } = useApi<any>("/api/admin/dashboard");
  if (error) return <ErrorBox message={error} retry={reload} />;
  if (loading || !d) return <><PageHeader title="Dashboard" /><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-32" />)}</div><Skeleton className="mt-6 h-80" /></>;
  const c = d.cards, cur = d.currency;
  const monthLabel = (m: string) => new Date(m + "-01").toLocaleDateString("en-GB", { month: "short", year: "2-digit" });
  const trends = d.trends.map((t: any) => ({ ...t, label: monthLabel(t.month) }));
  return (
    <>
      <PageHeader title="Dashboard" subtitle="Live figures from the factory database" actions={<Link to="/admin/orders?status=Pending" className="btn-primary">{d.notifications.new_orders > 0 ? `${d.notifications.new_orders} new order${d.notifications.new_orders > 1 ? "s" : ""}` : "View orders"}</Link>} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat i={0} icon={Layers} label="Slabs in stock" value={fmtNum(c.slabs_in_stock)} to="/admin/slabs" />
        <Stat i={1} icon={Boxes} label="Girders in stock" value={fmtNum(c.girders_in_stock)} to="/admin/girders" />
        <Stat i={2} icon={Clock} label="Active orders" value={fmtNum(c.active_orders)} to="/admin/orders" />
        <Stat i={3} icon={Hourglass} label="Pending orders" value={fmtNum(c.pending_orders)} tone="amber" to="/admin/orders?status=Pending" />
        <Stat i={4} icon={CheckCircle2} label="Completed orders" value={fmtNum(c.completed_orders)} to="/admin/orders?status=Delivered" />
        <Stat i={5} icon={Users} label="Total customers" value={fmtNum(c.total_customers)} to="/admin/customers" />
        <Stat i={6} icon={AlertTriangle} label="Low stock alerts" value={fmtNum(c.low_stock_alerts)} tone={c.low_stock_alerts ? "red" : "navy"} to="/admin/inventory" />
        <Stat i={7} icon={Wallet} label="Outstanding balances" value={fmtMoney(c.outstanding_balance, cur)} tone="amber" to="/admin/finance" />
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Dist title="Slab inventory" data={d.slab_distribution} /><Dist title="Girder inventory" data={d.girder_distribution} />
        <Card className="p-5"><h3 className="font-display text-2xl font-semibold uppercase">Order trends (12 months)</h3>
          <div className="mt-3 h-72"><ResponsiveContainer><LineChart data={trends} margin={{ left: -18, right: 8 }}><CartesianGrid vertical={false} stroke="#e7e7e4" /><XAxis dataKey="label" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis allowDecimals={false} tick={{ fontSize: 11 }} axisLine={false} tickLine={false} /><Tooltip contentStyle={{ borderRadius: 12, border: "none", boxShadow: "0 10px 30px rgba(0,0,0,.15)" }} /><Legend />
            <Line type="monotone" dataKey="orders" name="Orders placed" stroke="#ee9d2b" strokeWidth={3} dot={false} /><Line type="monotone" dataKey="delivered" name="Delivered" stroke="#111b2f" strokeWidth={3} dot={false} /></LineChart></ResponsiveContainer></div></Card>
        <Card className="p-5"><h3 className="font-display text-2xl font-semibold uppercase">Sales vs payments ({cur})</h3>
          <div className="mt-3 h-72"><ResponsiveContainer><BarChart data={trends} margin={{ left: -4, right: 8 }}><CartesianGrid vertical={false} stroke="#e7e7e4" /><XAxis dataKey="label" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => (v >= 1000 ? `${v / 1000}k` : v)} /><Tooltip formatter={(v: any) => fmtMoney(Number(v), cur)} contentStyle={{ borderRadius: 12, border: "none", boxShadow: "0 10px 30px rgba(0,0,0,.15)" }} /><Legend />
            <Bar dataKey="sales" name="Sales (confirmed+)" fill="#111b2f" radius={[4, 4, 0, 0]} /><Bar dataKey="payments" name="Payments received" fill="#ee9d2b" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div>
          <p className="mt-1 text-xs text-concrete-500">Charts stay empty until prices are set (Inventory Balance → set price) and orders/payments are recorded.</p></Card>
      </div>
    </>
  );
}
