import { useState, type FormEvent } from "react";
import { api } from "@/lib/api";
import { useToast } from "@/lib/toast";
import type { Category, PublicProduct } from "@/lib/types";
import { useApi } from "@/lib/useApi";
import { Field, Modal, Spinner } from "./ui";

export function NewOrderModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: () => void }) {
  const toast = useToast(); const { data: products } = useApi<PublicProduct[]>("/api/public/products");
  const [f, setF] = useState({ customer_name: "", phone: "", whatsapp: "", quantity: "1", delivery_address: "", notes: "", confirm_now: false }); const [cat, setCat] = useState<Category>("slab"); const [pid, setPid] = useState(""); const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true);
    try { await api("/api/admin/orders", { method: "POST", body: { ...f, whatsapp: f.whatsapp || null, quantity: Number(f.quantity), product_id: Number(pid), delivery_address: f.delivery_address || null, notes: f.notes || null } });
      toast.ok("Order created"); onCreated(); onClose(); setF({ ...f, customer_name: "", phone: "", whatsapp: "", quantity: "1", delivery_address: "", notes: "", confirm_now: false });
    } catch (err: any) { toast.err(err.message); } finally { setBusy(false); }
  }
  return <Modal open={open} onClose={onClose} title="New order (phone / walk-in)" wide footer={<><button className="btn-ghost" onClick={onClose}>Cancel</button><button form="new-order" className="btn-primary" disabled={busy || !pid}>{busy && <Spinner />}Create order</button></>}>
    <form id="new-order" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      <Field label="Customer name"><input className="input" required minLength={2} value={f.customer_name} onChange={set("customer_name")} /></Field>
      <Field label="Phone"><input className="input" required type="tel" value={f.phone} onChange={set("phone")} /></Field>
      <Field label="WhatsApp (optional)"><input className="input" type="tel" value={f.whatsapp} onChange={set("whatsapp")} /></Field>
      <Field label="Quantity"><input className="input" required type="number" min={1} value={f.quantity} onChange={set("quantity")} /></Field>
      <Field label="Category"><select className="input" value={cat} onChange={(e) => { setCat(e.target.value as Category); setPid(""); }}><option value="slab">Slab</option><option value="girder">Girder</option></select></Field>
      <Field label="Size"><select className="input" required value={pid} onChange={(e) => setPid(e.target.value)}><option value="">Select size</option>{products?.filter((p) => p.category === cat).map((p) => <option key={p.id} value={p.id}>{p.size}</option>)}</select></Field>
      <div className="sm:col-span-2"><Field label="Delivery address"><textarea className="input" value={f.delivery_address} onChange={set("delivery_address")} /></Field></div>
      <div className="sm:col-span-2"><Field label="Notes"><textarea className="input" value={f.notes} onChange={set("notes")} /></Field></div>
      <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" className="h-4 w-4 accent-accent-500" checked={f.confirm_now} onChange={(e) => setF({ ...f, confirm_now: e.target.checked })} />Confirm immediately (reserves stock)</label>
    </form></Modal>;
}
