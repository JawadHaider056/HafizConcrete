import { Plus } from "lucide-react";
import { useState } from "react";
import { OrdersPanel } from "@/components/OrdersPanel";
import { NewOrderModal } from "@/components/NewOrderModal";
import { PageHeader } from "@/components/ui";
import { useApi } from "@/lib/useApi";

export default function Orders() {
  const { data: s } = useApi<any>("/api/admin/settings");
  const [open, setOpen] = useState(false); const [k, setK] = useState(0);
  return (<><PageHeader title="Orders" subtitle="Website requests and phone orders for slabs and girders" actions={<button className="btn-primary" onClick={() => setOpen(true)}><Plus className="h-4 w-4" />New order</button>} />
    <OrdersPanel key={k} currency={s?.currency ?? "PKR"} /><NewOrderModal open={open} onClose={() => setOpen(false)} onCreated={() => setK(k + 1)} /></>);
}
