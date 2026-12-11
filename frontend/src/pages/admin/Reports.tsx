import { Download, FileSpreadsheet, FileText, FileType2, Database } from "lucide-react";
import { useState } from "react";
import { Card, Empty, ErrorBox, Field, PageHeader, Spinner, TableSkeleton } from "@/components/ui";
import { download } from "@/lib/api";
import { fmtNum } from "@/lib/format";
import { useToast } from "@/lib/toast";
import { useApi } from "@/lib/useApi";

const REPORTS = [
  { id: "daily-inventory", label: "Daily inventory", needs: "day" }, { id: "monthly-inventory", label: "Monthly inventory", needs: "month" },
  { id: "slab-stock", label: "Slab stock" }, { id: "girder-stock", label: "Girder stock" }, { id: "orders", label: "Orders", needs: "status" },
  { id: "customers", label: "Customers" }, { id: "payments", label: "Payments" }, { id: "outstanding", label: "Outstanding balances" },
] as const;

export default function Reports() {
  const toast = useToast(); const [id, setId] = useState<string>("daily-inventory"); const today = new Date().toISOString().slice(0, 10);
  const [day, setDay] = useState(today); const [month, setMonth] = useState(today.slice(0, 7)); const [fy, setFy] = useState(""); const [status, setStatus] = useState(""); const [busy, setBusy] = useState("");
  const def = REPORTS.find((r) => r.id === id)!; const { data: years } = useApi<{ years: string[] }>("/api/admin/financial-years");
  const query = { fy: ["daily-inventory", "monthly-inventory", "slab-stock", "girder-stock"].includes(id) ? undefined : fy, day: id === "daily-inventory" ? day : undefined, month: id === "monthly-inventory" ? month : undefined, status: id === "orders" ? status : undefined };
  const { data, loading, error, reload } = useApi<{ title: string; subtitle: string; columns: string[]; rows: any[][] }>(`/api/admin/reports/${id}`, query);
  async function dl(fmt: "csv" | "xlsx" | "pdf") { setBusy(fmt); try { await download(`/api/admin/reports/${id}`, `${id}-${fy || "lifetime"}.${fmt}`, { ...query, fmt }); } catch (e: any) { toast.err(e.message); } finally { setBusy(""); } }
  async function full(kind: "xlsx" | "json") { setBusy(kind); try { await download(`/api/admin/export/full.${kind}`, `hafiz-concrete-full-export.${kind}`); toast.ok("Full export downloaded"); } catch (e: any) { toast.err(e.message); } finally { setBusy(""); } }
  return (<><PageHeader title="Reports & Analytics" subtitle="View on screen or export to PDF, Excel and CSV" />
    <div className="grid gap-6 xl:grid-cols-[280px_1fr]">
      <div className="space-y-4"><Card className="p-2"><nav aria-label="Reports">{REPORTS.map((r) => <button key={r.id} onClick={() => setId(r.id)} className={`w-full rounded-xl px-4 py-2.5 text-left text-sm font-semibold transition ${id === r.id ? "bg-navy-900 text-white" : "text-concrete-700 hover:bg-concrete-100"}`}>{r.label}</button>)}</nav></Card>
        <Card className="p-5"><div className="flex items-center gap-2"><Database className="h-4 w-4 text-accent-600" /><h3 className="font-display text-xl font-semibold uppercase">Full data export</h3></div><p className="mt-2 text-xs text-concrete-500">Every table (stock ledger, orders, customers, payments, activity). Your data belongs to you.</p>
          <div className="mt-3 flex gap-2"><button className="btn-dark btn-sm" disabled={!!busy} onClick={() => full("xlsx")}>{busy === "xlsx" ? <Spinner /> : <FileSpreadsheet className="h-3.5 w-3.5" />}Excel</button><button className="btn-ghost btn-sm" disabled={!!busy} onClick={() => full("json")}>{busy === "json" ? <Spinner /> : <Download className="h-3.5 w-3.5" />}JSON</button></div></Card></div>
      <div className="min-w-0"><Card className="mb-4 flex flex-wrap items-end gap-3 p-4">
        {def.id === "daily-inventory" && <Field label="Date"><input className="input" type="date" max={today} value={day} onChange={(e) => setDay(e.target.value)} /></Field>}
        {def.id === "monthly-inventory" && <Field label="Month"><input className="input" type="month" max={today.slice(0, 7)} value={month} onChange={(e) => setMonth(e.target.value)} /></Field>}
        {query.fy !== undefined && <Field label="Financial year"><select className="input" value={fy} onChange={(e) => setFy(e.target.value)}><option value="">Lifetime (all years)</option>{years?.years.map((y) => <option key={y}>{y}</option>)}</select></Field>}
        {id === "orders" && <Field label="Status"><select className="input" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All</option>{["Pending", "Confirmed", "In Production", "Ready for Delivery", "Delivered", "Cancelled"].map((s) => <option key={s}>{s}</option>)}</select></Field>}
        <div className="ml-auto flex gap-2">{([["pdf", FileText, "PDF"], ["xlsx", FileSpreadsheet, "Excel"], ["csv", FileType2, "CSV"]] as const).map(([f, Icon, l]) => <button key={f} className="btn-ghost" disabled={!!busy} onClick={() => dl(f)}>{busy === f ? <Spinner /> : <Icon className="h-4 w-4" />}{l}</button>)}</div></Card>
        <Card>{error && <ErrorBox message={error} retry={reload} />}{loading && !data ? <TableSkeleton rows={8} /> : data && <>
          <div className="border-b border-concrete-200 px-5 py-4"><h2 className="font-display text-2xl font-semibold uppercase">{data.title}</h2><p className="text-xs text-concrete-500">{data.subtitle}</p></div>
          {data.rows.length === 0 ? <Empty title="No records for this selection" /> : <div className="max-h-[60vh] overflow-auto"><table className="w-full"><thead className="sticky top-0 bg-concrete-50"><tr>{data.columns.map((c) => <th key={c} className="th">{c}</th>)}</tr></thead>
            <tbody className="divide-y divide-concrete-100">{data.rows.map((r, i) => <tr key={i} className={String(r[0]).startsWith("TOTAL") ? "bg-concrete-100 font-bold" : ""}>{r.map((v, j) => <td key={j} className={`td whitespace-nowrap ${typeof v === "number" ? "text-right tabular-nums" : ""}`}>{typeof v === "number" ? fmtNum(v) : v ?? ""}</td>)}</tr>)}</tbody></table></div>}</>}</Card></div></div></>);
}
