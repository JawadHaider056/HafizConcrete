import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, ChevronLeft, ChevronRight, Inbox, Loader2, X } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { cx } from "@/lib/format";

export function Logo({ light = false, size = "md" }: { light?: boolean; size?: "sm" | "md" | "lg" }) {
  const s = size === "lg" ? "h-12 w-12" : size === "sm" ? "h-8 w-8" : "h-10 w-10";
  return (
    <span className="inline-flex items-center gap-3">
      <span className={cx("relative grid place-items-center rounded-xl bg-gradient-to-br from-accent-400 to-accent-600 shadow-soft", s)}>
        <svg viewBox="0 0 32 32" className="h-3/5 w-3/5" aria-hidden><path d="M5 25V7h5v6h12V7h5v18h-5v-6H10v6z" fill="#0a1220" /></svg>
      </span>
      <span className="leading-none">
        <span className={cx("block font-display text-xl font-bold tracking-[0.12em] sm:text-2xl", light ? "text-white" : "text-navy-950")}>HAFIZ</span>
        <span className={cx("block font-display text-[11px] font-semibold tracking-[0.42em] sm:text-xs", light ? "text-accent-400" : "text-accent-600")}>CONCRETE</span>
      </span>
    </span>
  );
}

export function Spinner({ className = "h-4 w-4" }: { className?: string }) { return <Loader2 className={cx("animate-spin", className)} />; }

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={cx("relative overflow-hidden rounded-lg bg-concrete-200/70", className)}>
    <div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-white/60 to-transparent" /></div>;
}
export function TableSkeleton({ rows = 6, cols = 5 }: { rows?: number; cols?: number }) {
  return <div className="space-y-2 p-4">{Array.from({ length: rows }).map((_, i) => <div key={i} className="flex gap-3">{Array.from({ length: cols }).map((__, j) => <Skeleton key={j} className="h-9 flex-1" />)}</div>)}</div>;
}

export function Empty({ title = "Nothing here yet", hint, action, icon }: { title?: string; hint?: string; action?: ReactNode; icon?: ReactNode }) {
  return <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
    <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-concrete-100 text-concrete-400">{icon ?? <Inbox className="h-7 w-7" />}</div>
    <p className="font-display text-xl font-semibold text-navy-800">{title}</p>
    {hint && <p className="mt-1 max-w-sm text-sm text-concrete-500">{hint}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>;
}

export function ErrorBox({ message, retry }: { message: string; retry?: () => void }) {
  return <div className="m-4 flex items-center gap-3 rounded-xl bg-red-50 p-4 text-sm text-red-800 ring-1 ring-red-200">
    <AlertTriangle className="h-5 w-5 shrink-0" /><span className="flex-1">{message}</span>
    {retry && <button className="btn-ghost btn-sm" onClick={retry}>Retry</button>}</div>;
}

const STATUS_STYLE: Record<string, string> = {
  Pending: "bg-amber-50 text-amber-800 ring-amber-200", Confirmed: "bg-sky-50 text-sky-800 ring-sky-200",
  "In Production": "bg-violet-50 text-violet-800 ring-violet-200", "Ready for Delivery": "bg-indigo-50 text-indigo-800 ring-indigo-200",
  Delivered: "bg-emerald-50 text-emerald-800 ring-emerald-200", Cancelled: "bg-red-50 text-red-800 ring-red-200",
  healthy: "bg-emerald-50 text-emerald-800 ring-emerald-200", low: "bg-amber-50 text-amber-800 ring-amber-200", critical: "bg-red-50 text-red-800 ring-red-200",
  VOID: "bg-red-50 text-red-800 ring-red-200",
};
export function Badge({ children, tone }: { children: ReactNode; tone?: string }) {
  return <span className={cx("inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset", STATUS_STYLE[tone ?? String(children)] ?? "bg-concrete-100 text-concrete-700 ring-concrete-200")}>{children}</span>;
}
export function LevelBadge({ level }: { level: "healthy" | "low" | "critical" }) {
  const label = { healthy: "Healthy", low: "Low stock", critical: "Critical" }[level];
  return <span className={cx("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset", STATUS_STYLE[level])}>
    <span className={cx("h-1.5 w-1.5 rounded-full", level === "healthy" ? "bg-emerald-500" : level === "low" ? "bg-amber-500" : "bg-red-500")} />{label}</span>;
}

export function Modal({ open, onClose, title, children, wide = false, footer }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean; footer?: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", h); document.body.style.overflow = ""; };
  }, [open, onClose]);
  return <AnimatePresence>{open && (
    <div className="no-print fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={title}>
      <motion.div className="absolute inset-0 bg-navy-950/60 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
      <motion.div initial={{ opacity: 0, y: 40, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 30 }} transition={{ type: "spring", damping: 26, stiffness: 320 }}
        className={cx("relative flex max-h-[92vh] w-full flex-col rounded-t-3xl bg-white shadow-lift sm:rounded-3xl", wide ? "sm:max-w-3xl" : "sm:max-w-lg")}>
        <div className="flex items-center justify-between border-b border-concrete-200 px-5 py-4">
          <h2 className="font-display text-2xl font-semibold text-navy-900">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-concrete-500 hover:bg-concrete-100"><X className="h-5 w-5" /></button>
        </div>
        <div className="overflow-y-auto px-5 py-5">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-concrete-200 px-5 py-4">{footer}</div>}
      </motion.div></div>)}</AnimatePresence>;
}

export function Confirm({ open, title, message, confirmLabel = "Confirm", danger, busy, onConfirm, onClose, children }:
  { open: boolean; title: string; message: ReactNode; confirmLabel?: string; danger?: boolean; busy?: boolean; onConfirm: () => void; onClose: () => void; children?: ReactNode }) {
  return <Modal open={open} onClose={onClose} title={title} footer={<>
    <button className="btn-ghost" onClick={onClose} disabled={busy}>Go back</button>
    <button className={danger ? "btn-danger" : "btn-primary"} onClick={onConfirm} disabled={busy}>{busy && <Spinner />}{confirmLabel}</button></>}>
    <div className="text-sm text-concrete-700">{message}</div>{children}</Modal>;
}

export function Pagination({ page, pageSize, total, onPage }: { page: number; pageSize: number; total: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (total <= pageSize) return <div className="px-4 py-3 text-xs text-concrete-500">{total} record{total === 1 ? "" : "s"}</div>;
  return <div className="flex items-center justify-between border-t border-concrete-200 px-4 py-3 text-sm">
    <span className="text-xs text-concrete-500">{(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} of {total}</span>
    <div className="flex items-center gap-2">
      <button className="btn-ghost btn-sm" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page"><ChevronLeft className="h-4 w-4" /></button>
      <span className="text-xs font-medium">Page {page} / {pages}</span>
      <button className="btn-ghost btn-sm" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Next page"><ChevronRight className="h-4 w-4" /></button></div></div>;
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
    <div><h1 className="font-display text-3xl font-bold uppercase tracking-wide text-navy-950 sm:text-4xl">{title}</h1>
      {subtitle && <p className="mt-1 text-sm text-concrete-500">{subtitle}</p>}</div>
    {actions && <div className="flex flex-wrap gap-2">{actions}</div>}</div>;
}

export function Field({ label, children, hint, error }: { label: string; children: ReactNode; hint?: string; error?: string }) {
  return <label className="block"><span className="label">{label}</span>{children}
    {hint && !error && <span className="mt-1 block text-xs text-concrete-500">{hint}</span>}
    {error && <span className="mt-1 block text-xs text-red-600">{error}</span>}</label>;
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) { return <div className={cx("card", className)}>{children}</div>; }
export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { id: T; label: string; count?: number }[] }) {
  return <div className="mb-4 flex gap-1 overflow-x-auto rounded-xl bg-concrete-200/60 p-1" role="tablist">
    {items.map((i) => <button key={i.id} role="tab" aria-selected={value === i.id} onClick={() => onChange(i.id)}
      className={cx("whitespace-nowrap rounded-lg px-4 py-2 text-sm font-semibold transition", value === i.id ? "bg-white text-navy-900 shadow-soft" : "text-concrete-600 hover:text-navy-900")}>
      {i.label}{i.count !== undefined && <span className="ml-2 rounded-full bg-concrete-200 px-2 py-0.5 text-[11px]">{i.count}</span>}</button>)}</div>;
}
