import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, Copy, MessageCircle, Plus, Search, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Badge, Field, Spinner, Tabs } from "@/components/ui";
import { SectionTitle } from "@/components/Reveal";
import { api } from "@/lib/api";
import { fmtDateTime, waLink } from "@/lib/format";
import { useSite } from "@/lib/site";
import { useToast } from "@/lib/toast";
import type { Category, PublicProduct } from "@/lib/types";
import { useApi } from "@/lib/useApi";

interface OrderLine {
  id: string;
  category: Category;
  product_id: number | null;
  size: string;
  quantity: number;
  customMode: boolean;
}

interface DoneItem {
  category: Category;
  size: string;
  quantity: number;
}

interface Done {
  ref: string;
  category?: string;
  size?: string;
  quantity?: number;
  items?: DoneItem[];
  created_at: string;
}

const makeLine = (category: Category = "slab", product?: PublicProduct, quantity = 1): OrderLine => ({
  id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  category,
  product_id: product ? product.id : null,
  size: product ? product.size : "",
  quantity,
  customMode: !product,
});

function Confirmation({ d, name }: { d: Done; name: string }) {
  const { info } = useSite();
  const toast = useToast();
  const copy = () => navigator.clipboard?.writeText(d.ref).then(() => toast.ok("Reference copied"));

  const items: DoneItem[] =
    d.items && d.items.length > 0
      ? d.items
      : [{ category: (d.category as Category) || "slab", size: d.size || "", quantity: d.quantity || 1 }];

  const totalQty = items.reduce((s, i) => s + i.quantity, 0);
  const waSummary = items.map((i) => `${i.quantity} × ${i.size} (${i.category})`).join(", ");

  return (
    <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="card mx-auto max-w-xl overflow-hidden text-center">
      <div className="relative bg-gradient-to-br from-navy-900 to-navy-950 px-6 py-10 text-white">
        <div className="grid-lines absolute inset-0" aria-hidden />
        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", delay: 0.15 }} className="relative mx-auto grid h-20 w-20 place-items-center rounded-full bg-emerald-500/20 ring-8 ring-emerald-500/10">
          <CheckCircle2 className="h-11 w-11 text-emerald-400" />
        </motion.div>
        <h2 className="relative mt-5 font-display text-4xl font-bold uppercase">Order request received</h2>
        <p className="relative mt-1 text-white/70">Thank you, {name.split(" ")[0]}. We will contact you to confirm.</p>
      </div>
      <div className="space-y-5 p-6 sm:p-8">
        <div>
          <p className="label">Your order reference</p>
          <button onClick={copy} className="mx-auto inline-flex items-center gap-3 rounded-xl bg-concrete-100 px-5 py-3 font-mono text-2xl font-bold tracking-wider text-navy-950 transition hover:bg-concrete-200" aria-label="Copy reference">
            {d.ref}
            <Copy className="h-4 w-4 text-concrete-500" />
          </button>
          <p className="mt-2 text-xs text-concrete-500">Save this reference. Together with your phone number, it lets you check your order status.</p>
        </div>

        <div className="rounded-xl bg-concrete-50 p-4 text-left text-sm">
          <p className="label mb-2">Requested items ({items.length} lines · {totalQty} total pieces)</p>
          <ul className="divide-y divide-concrete-200/70">
            {items.map((item, idx) => (
              <li key={idx} className="flex items-center justify-between gap-2 py-2">
                <div>
                  <span className="font-semibold capitalize">{item.category}</span>
                  <span className="mx-1.5 text-concrete-400">·</span>
                  <span className="text-concrete-700">{item.size}</span>
                </div>
                <span className="font-mono font-bold text-navy-950">× {item.quantity}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex items-center justify-between border-t border-concrete-200/70 pt-3 text-xs text-concrete-600">
            <span className="inline-flex items-center gap-1.5">Status: <Badge>Pending</Badge></span>
            <span>Submitted: {fmtDateTime(d.created_at)}</span>
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
          {info.whatsapp_number && (
            <a
              className="btn bg-emerald-500 text-white hover:bg-emerald-400"
              target="_blank"
              rel="noreferrer"
              href={waLink(info.whatsapp_number, `Hello HAFIZ CONCRETE, my order reference is ${d.ref} (${waSummary}).`)}
            >
              <MessageCircle className="h-4 w-4" />
              Message us on WhatsApp
            </a>
          )}
          <Link to="/" className="btn-ghost">Back to home</Link>
        </div>
      </div>
    </motion.div>
  );
}

function Track() {
  const toast = useToast();
  const [ref, setRef] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<any>(null);

  async function go(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setRes(null);
    try {
      setRes(await api("/api/public/orders/track", { method: "POST", auth: false, body: { ref: ref.trim(), phone: phone.trim() } }));
    } catch (err: any) {
      toast.err(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={go} className="card mx-auto max-w-xl space-y-4 p-6 sm:p-8">
      <h2 className="font-display text-3xl font-semibold uppercase">Check order status</h2>
      <Field label="Order reference">
        <input className="input font-mono uppercase" required value={ref} onChange={(e) => setRef(e.target.value)} placeholder="HC-2026-XXXXXX" />
      </Field>
      <Field label="Phone number used for the order">
        <input className="input" required type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
      </Field>
      <button className="btn-dark w-full" disabled={busy}>
        {busy ? <Spinner /> : <Search className="h-4 w-4" />} Check status
      </button>
      {res && (
        <div className="rounded-xl bg-concrete-50 p-4 text-sm">
          <div className="flex items-center justify-between">
            <span className="font-mono font-bold">{res.ref}</span>
            <Badge>{res.status}</Badge>
          </div>
          {Array.isArray(res.items) && res.items.length > 0 ? (
            <ul className="mt-2 space-y-1 text-concrete-700">
              {res.items.map((it: any, i: number) => (
                <li key={i}>{it.quantity} × {it.size} <span className="capitalize">({it.category})</span></li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-concrete-600">{res.quantity} × {res.size} ({res.category})</p>
          )}
          <p className="mt-2 text-xs text-concrete-500">Placed {fmtDateTime(res.created_at)}</p>
        </div>
      )}
    </form>
  );
}

export default function Order() {
  const [params] = useSearchParams();
  const toast = useToast();
  const { data: products, loading } = useApi<PublicProduct[]>("/api/public/products");
  const [tab, setTab] = useState<"order" | "track">("order");
  const [initializedFromQuery, setInitializedFromQuery] = useState(false);

  const [lines, setLines] = useState<OrderLine[]>([makeLine("slab", undefined, 1)]);
  const [f, setF] = useState({
    customer_name: "",
    phone: "",
    whatsapp: "",
    delivery_address: "",
    notes: "",
    website: "",
  });
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Done | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const slabs = useMemo(() => (products ?? []).filter((p) => p.category === "slab"), [products]);
  const girders = useMemo(() => (products ?? []).filter((p) => p.category === "girder"), [products]);

  useEffect(() => {
    if (!products || initializedFromQuery) return;
    const qCat: Category = (params.get("category") as Category) === "girder" ? "girder" : "slab";
    const qSize = params.get("size") ?? "";
    const pool = qCat === "girder" ? girders : slabs;
    const matched = pool.find((p) => String(p.id) === qSize || p.size === qSize);
    setLines([makeLine(qCat, matched ?? pool[0], 1)]);
    setInitializedFromQuery(true);
  }, [products, initializedFromQuery, params, slabs, girders]);

  const set = (k: keyof typeof f) => (e: any) => setF({ ...f, [k]: e.target.value });

  function addLine(category: Category) {
    const pool = category === "slab" ? slabs : girders;
    setLines((prev) => [...prev, makeLine(category, pool[0], 1)]);
  }

  function removeLine(id: string) {
    setLines((prev) => (prev.length > 1 ? prev.filter((l) => l.id !== id) : prev));
  }

  function changeCategory(id: string, category: Category) {
    const pool = category === "slab" ? slabs : girders;
    setLines((prev) =>
      prev.map((l) => {
        if (l.id !== id) return l;
        if (l.customMode) {
          return { ...l, category, product_id: null };
        }
        const first = pool[0];
        return {
          ...l,
          category,
          product_id: first ? first.id : null,
          size: first ? first.size : "",
        };
      })
    );
  }

  function changeSelectSize(id: string, val: string) {
    setLines((prev) =>
      prev.map((l) => {
        if (l.id !== id) return l;
        if (val === "__custom__") {
          return { ...l, customMode: true, product_id: null, size: "" };
        }
        const pool = l.category === "slab" ? slabs : girders;
        const found = pool.find((p) => String(p.id) === val);
        return {
          ...l,
          customMode: false,
          product_id: found ? found.id : null,
          size: found ? found.size : "",
        };
      })
    );
  }

  function changeCustomSize(id: string, size: string) {
    setLines((prev) => prev.map((l) => (l.id === id ? { ...l, customMode: true, product_id: null, size } : l)));
  }

  function changeQty(id: string, raw: string) {
    const num = Math.max(1, Math.floor(Number(raw) || 1));
    setLines((prev) => prev.map((l) => (l.id === id ? { ...l, quantity: num } : l)));
  }

  const slabCount = lines.filter((l) => l.category === "slab").reduce((s, l) => s + l.quantity, 0);
  const girderCount = lines.filter((l) => l.category === "girder").reduce((s, l) => s + l.quantity, 0);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const er: Record<string, string> = {};

    if (!f.customer_name.trim() || f.customer_name.trim().length < 2) {
      er.customer_name = "Enter your full name.";
    }
    if (!/^\+?[\d\s\-().]{7,20}$/.test(f.phone)) {
      er.phone = "Enter a valid phone number.";
    }
    if (f.whatsapp && !/^\+?[\d\s\-().]{7,20}$/.test(f.whatsapp)) {
      er.whatsapp = "Enter a valid WhatsApp number.";
    }
    if (!f.delivery_address.trim() || f.delivery_address.trim().length < 5) {
      er.delivery_address = "Enter a valid delivery address.";
    }

    const cleaned = lines.map((l) => ({
      category: l.category,
      product_id: l.customMode ? null : l.product_id,
      size: l.size.trim(),
      quantity: Number(l.quantity),
    }));

    const hasBadItem = cleaned.some((i) => !i.size || !Number.isInteger(i.quantity) || i.quantity < 1);
    if (cleaned.length === 0 || hasBadItem) {
      er.items = "Every item needs a size (selected or custom) and quantity of 1 or more.";
    }

    setErrors(er);
    if (Object.keys(er).length) return;

    setBusy(true);
    try {
      const first = cleaned[0];
      const r = await api<Done>("/api/public/orders", {
        method: "POST",
        auth: false,
        body: {
          customer_name: f.customer_name.trim(),
          phone: f.phone.trim(),
          whatsapp: f.whatsapp.trim() || null,
          // Backward-compatible top-level fields + full multi-item array
          category: first.category,
          product_id: first.product_id,
          size: first.size,
          quantity: first.quantity,
          items: cleaned,
          delivery_address: f.delivery_address.trim(),
          notes: f.notes.trim() || null,
          website: f.website || null,
        },
      });
      setDone({ ...r, items: r.items && r.items.length > 0 ? r.items : cleaned });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err: any) {
      toast.err(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <section className="relative overflow-hidden bg-navy-950 pb-14 pt-36">
        <div className="grid-lines absolute inset-0" aria-hidden />
        <div className="container-x relative">
          <SectionTitle
            light
            kicker="Order request"
            title="Request your slabs or girders"
            sub="Add multiple slab and girder sizes in one order—choose from available sizes or type any custom size."
          />
        </div>
      </section>

      <section className="bg-concrete-tex py-12 sm:py-16">
        <div className="container-x">
          <AnimatePresence mode="wait">
            {done ? (
              <Confirmation key="done" d={done} name={f.customer_name} />
            ) : (
              <motion.div key="form" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <div className="mx-auto max-w-3xl">
                  <Tabs value={tab} onChange={setTab} items={[{ id: "order", label: "Place an order" }, { id: "track", label: "Track an order" }]} />
                </div>

                {tab === "track" ? (
                  <Track />
                ) : (
                  <form onSubmit={submit} className="card mx-auto max-w-3xl space-y-6 p-6 sm:p-8" noValidate>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field label="Full name" error={errors.customer_name}>
                        <input className="input" required minLength={2} maxLength={120} value={f.customer_name} onChange={set("customer_name")} autoComplete="name" />
                      </Field>
                      <Field label="Phone number" error={errors.phone}>
                        <input className="input" required type="tel" inputMode="tel" value={f.phone} onChange={set("phone")} autoComplete="tel" placeholder="03xx xxxxxxx" />
                      </Field>
                      <Field label="WhatsApp number (optional)" error={errors.whatsapp}>
                        <input className="input" type="tel" inputMode="tel" value={f.whatsapp} onChange={set("whatsapp")} />
                      </Field>
                      <div className="flex flex-col justify-end rounded-xl bg-concrete-50 px-4 py-3 text-xs text-concrete-600">
                        <div><strong className="text-navy-950">Slabs:</strong> {slabCount} pcs · <strong className="text-navy-950">Girders:</strong> {girderCount} pcs</div>
                        <div className="mt-0.5 text-concrete-500">{lines.length} line item{lines.length > 1 ? "s" : ""} in this order</div>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="label mb-0">Slabs & Girders in this order</span>
                        <div className="flex flex-wrap gap-2">
                          <button type="button" onClick={() => addLine("slab")} className="btn-ghost px-3 py-1.5 text-xs font-semibold">
                            <Plus className="h-3.5 w-3.5" /> Add Slab
                          </button>
                          <button type="button" onClick={() => addLine("girder")} className="btn-ghost px-3 py-1.5 text-xs font-semibold">
                            <Plus className="h-3.5 w-3.5" /> Add Girder
                          </button>
                        </div>
                      </div>

                      {errors.items && <p className="text-xs font-medium text-red-600">{errors.items}</p>}

                      <div className="space-y-3">
                        {lines.map((line, index) => {
                          const pool = line.category === "slab" ? slabs : girders;
                          const groups = [...new Set(pool.map((p) => p.group))];

                          return (
                            <div key={line.id} className="rounded-xl border border-concrete-200 bg-concrete-50/70 p-4">
                              <div className="mb-3 flex items-center justify-between">
                                <span className="text-xs font-bold uppercase tracking-wider text-concrete-500">Item #{index + 1}</span>
                                <button
                                  type="button"
                                  onClick={() => removeLine(line.id)}
                                  disabled={lines.length === 1}
                                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-30"
                                  aria-label={`Remove item ${index + 1}`}
                                >
                                  <Trash2 className="h-3.5 w-3.5" /> Remove
                                </button>
                              </div>

                              <div className="grid gap-3 sm:grid-cols-12">
                                <div className="sm:col-span-3">
                                  <label className="label">Type</label>
                                  <select
                                    className="input bg-white"
                                    value={line.category}
                                    onChange={(e) => changeCategory(line.id, e.target.value as Category)}
                                  >
                                    <option value="slab">Slab</option>
                                    <option value="girder">Girder</option>
                                  </select>
                                </div>

                                <div className="sm:col-span-6">
                                  <div className="flex items-center justify-between">
                                    <label className="label">Size</label>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (line.customMode) {
                                          changeSelectSize(line.id, pool[0] ? String(pool[0].id) : "");
                                        } else {
                                          changeSelectSize(line.id, "__custom__");
                                        }
                                      }}
                                      className="text-[11px] font-semibold text-accent-600 underline hover:text-accent-700"
                                    >
                                      {line.customMode ? "Choose list size" : "Custom size"}
                                    </button>
                                  </div>

                                  {line.customMode ? (
                                    <input
                                      type="text"
                                      className="input bg-white"
                                      value={line.size}
                                      onChange={(e) => changeCustomSize(line.id, e.target.value)}
                                      placeholder={line.category === "slab" ? `e.g. 3'-0" x 1'-6"` : `e.g. 4' x 10" x 10'-6"`}
                                    />
                                  ) : (
                                    <select
                                      className="input bg-white"
                                      value={line.product_id ? String(line.product_id) : ""}
                                      onChange={(e) => changeSelectSize(line.id, e.target.value)}
                                      disabled={loading}
                                    >
                                      <option value="">{loading ? "Loading sizes…" : "Select a size"}</option>
                                      {groups.map((g) =>
                                        g ? (
                                          <optgroup key={g} label={g}>
                                            {pool.filter((p) => p.group === g).map((p) => (
                                              <option key={p.id} value={p.id}>{p.size}</option>
                                            ))}
                                          </optgroup>
                                        ) : (
                                          pool.filter((p) => !p.group).map((p) => (
                                            <option key={p.id} value={p.id}>{p.size}</option>
                                          ))
                                        )
                                      )}
                                      <option value="__custom__">+ Type custom size…</option>
                                    </select>
                                  )}
                                </div>

                                <div className="sm:col-span-3">
                                  <label className="label">Quantity</label>
                                  <input
                                    type="number"
                                    min={1}
                                    max={100000}
                                    step={1}
                                    inputMode="numeric"
                                    className="input bg-white"
                                    value={line.quantity}
                                    onChange={(e) => changeQty(line.id, e.target.value)}
                                  />
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <Field label="Delivery address" error={errors.delivery_address}>
                      <textarea className="input min-h-24" required minLength={5} maxLength={500} value={f.delivery_address} onChange={set("delivery_address")} autoComplete="street-address" />
                    </Field>

                    <Field label="Additional notes (optional)">
                      <textarea className="input min-h-20" maxLength={1000} value={f.notes} onChange={set("notes")} />
                    </Field>

                    <input tabIndex={-1} autoComplete="off" aria-hidden className="hidden" name="website" value={f.website} onChange={set("website")} />

                    <button className="btn-primary w-full py-3.5 text-base" disabled={busy}>
                      {busy && <Spinner />} Submit order request
                    </button>

                    <p className="text-center text-xs text-concrete-500">
                      This is a request, not a confirmed order. We will contact you to confirm stock, price and delivery.
                    </p>
                  </form>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </section>
    </>
  );
}