import { Search } from "lucide-react";
import { useEffect, useState } from "react";
import { Card, Empty, ErrorBox, PageHeader, Pagination, TableSkeleton } from "@/components/ui";
import { fmtDateTime } from "@/lib/format";
import type { Page } from "@/lib/types";
import { useApi, useDebounced } from "@/lib/useApi";

export default function Activity() {
  const [search, setSearch] = useState(""); const [page, setPage] = useState(1); const q = useDebounced(search);
  const { data, loading, error, reload } = useApi<Page<any>>("/api/admin/activity", { search: q, page, page_size: 30 }); useEffect(() => setPage(1), [q]);
  return (<><PageHeader title="Activity History" subtitle="Every admin action is logged and cannot be edited or deleted" />
    <Card><div className="border-b border-concrete-200 p-4"><div className="relative max-w-md"><Search className="absolute left-3 top-3 h-4 w-4 text-concrete-400" /><input className="input pl-9" placeholder="Search admin, action detail or id" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search activity" /></div></div>
      {error && <ErrorBox message={error} retry={reload} />}{loading && !data ? <TableSkeleton /> : !data?.items.length ? <Empty title="No activity found" /> : <>
        <div className="overflow-x-auto"><table className="w-full"><thead className="bg-concrete-50"><tr><th className="th">When</th><th className="th">Admin</th><th className="th">Action</th><th className="th">Record</th><th className="th">Details</th><th className="th">IP</th></tr></thead>
          <tbody className="divide-y divide-concrete-100">{data.items.map((a) => <tr key={a.id}><td className="td whitespace-nowrap text-xs">{fmtDateTime(a.at)}</td><td className="td font-semibold">{a.admin}</td><td className="td"><span className="rounded-md bg-concrete-100 px-2 py-0.5 font-mono text-xs">{a.action}</span></td><td className="td text-xs">{a.entity}{a.entity_id ? ` #${a.entity_id}` : ""}</td>
            <td className="td max-w-md truncate font-mono text-[11px] text-concrete-600" title={a.details ? JSON.stringify(a.details) : ""}>{a.details ? Object.entries(a.details).map(([k, v]) => `${k}: ${v}`).join(" · ") : ""}</td><td className="td text-xs text-concrete-500">{a.ip}</td></tr>)}</tbody></table></div>
        <Pagination page={page} pageSize={30} total={data.total} onPage={setPage} /></>}</Card></>);
}
