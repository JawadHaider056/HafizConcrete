import { AnimatePresence, motion } from "framer-motion";
import { BarChart3, Boxes, Building2, Contact, Gauge, History, LayoutDashboard, LogOut, Menu, Package, ReceiptText, Scale, Settings, ShoppingCart, X, Bell } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import { useApi } from "@/lib/useApi";
import { Logo, Spinner } from "./ui";

const NAV = [
  ["/admin", "Dashboard", LayoutDashboard, true], ["/admin/slabs", "Slab Management", Package, false], ["/admin/girders", "Girder Management", Building2, false],
  ["/admin/orders", "Orders", ShoppingCart, false], ["/admin/inventory", "Inventory Balance", Scale, false], ["/admin/customers", "Customers", Contact, false],
  ["/admin/finance", "Financial Management", ReceiptText, false], ["/admin/reports", "Reports & Analytics", BarChart3, false],
  ["/admin/activity", "Activity History", History, false], ["/admin/settings", "Settings", Settings, false],
] as const;

export default function AdminLayout() {
  const { username, loading, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const loc = useLocation(); const nav = useNavigate();
  useEffect(() => setOpen(false), [loc.pathname]);
  const { data: dash } = useApi<any>(username ? "/api/admin/dashboard" : null);
  if (loading) return <div className="grid min-h-screen place-items-center bg-navy-950"><Spinner className="h-8 w-8 text-accent-400" /></div>;
  if (!username) return <Navigate to="/admin/login" replace state={{ from: loc.pathname }} />;
  const n = dash?.notifications; const alerts = (n?.new_orders ?? 0) + (n?.unread_inquiries ?? 0);

  const Side = (
    <div className="relative flex h-full flex-col bg-navy-950 text-white">
      <div className="grid-lines pointer-events-none absolute inset-0 opacity-50" aria-hidden />
      <div className="relative flex h-20 items-center justify-between px-5"><Link to="/admin"><Logo light /></Link><button className="lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu"><X /></button></div>
      <nav className="relative flex-1 space-y-1 overflow-y-auto px-3 py-2" aria-label="Admin">
        {NAV.map(([to, label, Icon, end]) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => `group relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${isActive ? "bg-white/10 text-white" : "text-white/60 hover:bg-white/5 hover:text-white"}`}>
            {({ isActive }) => <>{isActive && <motion.span layoutId="nav-pill" className="absolute inset-y-1.5 left-0 w-1 rounded-full bg-accent-500" />}
              <Icon className={`h-[18px] w-[18px] ${isActive ? "text-accent-400" : ""}`} />{label}
              {to === "/admin/orders" && (n?.new_orders ?? 0) > 0 && <span className="ml-auto rounded-full bg-accent-500 px-2 py-0.5 text-[11px] font-bold text-navy-950">{n.new_orders}</span>}</>}
          </NavLink>))}
      </nav>
      <div className="relative border-t border-white/10 p-3">
        <div className="mb-2 flex items-center gap-3 px-2"><span className="grid h-9 w-9 place-items-center rounded-full bg-accent-500 font-bold uppercase text-navy-950">{username[0]}</span>
          <div className="min-w-0 text-sm"><p className="truncate font-semibold">{username}</p><p className="text-xs text-white/50">Administrator</p></div></div>
        <button onClick={async () => { await logout(); nav("/admin/login"); }} className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-white/70 transition hover:bg-red-500/15 hover:text-red-300"><LogOut className="h-[18px] w-[18px]" />Logout</button>
      </div>
    </div>);

  return (
    <div className="min-h-screen bg-concrete-100">
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-72 lg:block">{Side}</aside>
      <AnimatePresence>{open && <>
        <motion.div className="no-print fixed inset-0 z-40 bg-navy-950/60 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
        <motion.aside className="no-print fixed inset-y-0 left-0 z-50 w-72 lg:hidden" initial={{ x: -300 }} animate={{ x: 0 }} exit={{ x: -300 }} transition={{ type: "tween", duration: 0.25 }}>{Side}</motion.aside></>}</AnimatePresence>
      <div className="lg:pl-72">
        <header className="no-print sticky top-0 z-20 flex h-16 items-center justify-between border-b border-concrete-200 bg-white/85 px-4 backdrop-blur-xl sm:px-6">
          <button className="rounded-lg p-2 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu /></button>
          <p className="hidden text-sm text-concrete-500 lg:block">Financial year <span className="font-semibold text-navy-800">{dash?.current_financial_year ?? "…"}</span></p>
          <div className="flex items-center gap-3">
            <Link to="/admin/orders" className="relative rounded-xl p-2 text-concrete-600 hover:bg-concrete-100" aria-label={`${alerts} new notifications`}><Bell className="h-5 w-5" />{alerts > 0 && <span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-accent-500 ring-2 ring-white" />}</Link>
            <Link to="/" target="_blank" className="btn-ghost btn-sm">View website</Link>
          </div>
        </header>
        <main className="p-4 sm:p-6 lg:p-8"><motion.div key={loc.pathname} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}><Outlet /></motion.div></main>
      </div>
    </div>
  );
}
