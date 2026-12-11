import { AnimatePresence, motion } from "framer-motion";
import { Mail, MapPin, Menu, MessageCircle, Phone, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { COMPANY } from "@/config/site";
import { waLink } from "@/lib/format";
import { SiteProvider, useSite } from "@/lib/site";
import { Logo } from "./ui";

const LINKS = [["/", "Home"], ["/about", "About Us"], ["/products", "Products"], ["/contact", "Contact"]] as const;

function Nav() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const loc = useLocation();
  useEffect(() => { setOpen(false); window.scrollTo({ top: 0 }); }, [loc.pathname]);
  useEffect(() => { const h = () => setScrolled(window.scrollY > 24); h(); window.addEventListener("scroll", h, { passive: true }); return () => window.removeEventListener("scroll", h); }, []);
  const dark = loc.pathname === "/" && !scrolled && !open;
  return (
    <header className={`fixed inset-x-0 top-0 z-40 transition-all duration-300 ${dark ? "bg-transparent" : "bg-navy-950/90 shadow-lift backdrop-blur-xl"}`}>
      <div className="container-x flex h-[72px] items-center justify-between">
        <Link to="/" aria-label="HAFIZ CONCRETE home"><Logo light /></Link>
        <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
          {LINKS.map(([to, label]) => (
            <NavLink key={to} to={to} end={to === "/"} className={({ isActive }) => `rounded-lg px-4 py-2 text-sm font-semibold tracking-wide transition ${isActive ? "text-accent-400" : "text-white/80 hover:text-white"}`}>{label}</NavLink>
          ))}
          <Link to="/order" className="btn-primary ml-3">Request an Order</Link>
        </nav>
        <button className="rounded-lg p-2 text-white md:hidden" onClick={() => setOpen(!open)} aria-label="Toggle menu" aria-expanded={open}>{open ? <X /> : <Menu />}</button>
      </div>
      <AnimatePresence>{open && (
        <motion.nav initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden border-t border-white/10 bg-navy-950 md:hidden" aria-label="Mobile">
          <div className="container-x flex flex-col gap-1 py-4">
            {LINKS.map(([to, label]) => <NavLink key={to} to={to} end={to === "/"} className={({ isActive }) => `rounded-lg px-3 py-3 text-base font-semibold ${isActive ? "bg-white/5 text-accent-400" : "text-white/85"}`}>{label}</NavLink>)}
            <Link to="/order" className="btn-primary mt-2">Request an Order</Link>
          </div></motion.nav>)}</AnimatePresence>
    </header>
  );
}

function Footer() {
  const { info } = useSite();
  return (
    <footer className="relative overflow-hidden bg-navy-950 text-white/70">
      <div className="grid-lines absolute inset-0 opacity-40" aria-hidden />
      <div className="container-x relative grid gap-10 py-14 md:grid-cols-4">
        <div className="md:col-span-2">
          <Logo light size="lg" />
          <p className="mt-5 max-w-md text-sm leading-relaxed">{COMPANY.intro}</p>
          <p className="mt-5 text-sm"><span className="text-white/50">Owners:</span> <span className="font-semibold text-white">{COMPANY.owners.join(" & ")}</span></p>
        </div>
        <div>
          <h3 className="font-display text-lg font-semibold uppercase tracking-widest text-white">Explore</h3>
          <ul className="mt-4 space-y-2 text-sm">
            {[...LINKS, ["/order", "Place an Order"]].map(([to, l]) => <li key={to}><Link className="transition hover:text-accent-400" to={to}>{l}</Link></li>)}
          </ul>
        </div>
        <div>
          <h3 className="font-display text-lg font-semibold uppercase tracking-widest text-white">Contact</h3>
          <ul className="mt-4 space-y-3 text-sm">
            {info.factory_phone && <li className="flex gap-2"><Phone className="mt-0.5 h-4 w-4 shrink-0 text-accent-400" /><a href={`tel:${info.factory_phone.replace(/\s/g, "")}`}>{info.factory_phone}</a></li>}
            {info.contact_email && <li className="flex gap-2"><Mail className="mt-0.5 h-4 w-4 shrink-0 text-accent-400" /><a href={`mailto:${info.contact_email}`}>{info.contact_email}</a></li>}
            {info.factory_address && <li className="flex gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent-400" />{info.factory_address}</li>}
            {!info.factory_phone && !info.factory_address && !info.contact_email && <li>Contact details coming soon. Please use the <Link to="/contact" className="text-accent-400 underline">contact form</Link>.</li>}
          </ul>
        </div>
      </div>
      <div className="relative border-t border-white/10">
        <div className="container-x flex flex-col items-center justify-between gap-2 py-5 text-xs sm:flex-row">
          <p>© {new Date().getFullYear()} {COMPANY.name}. All rights reserved.</p>
          <div className="flex items-center gap-3">
            <p>Website developed by <span className="font-semibold text-white">{COMPANY.developer}</span></p>
            <Link
              to="/admin"
              title="Admin Panel"
              aria-label="Admin Panel"
              className="inline-flex items-center justify-center rounded p-1 text-white/40 transition hover:bg-white/5 hover:text-white"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-3.5 w-3.5"
              >
                <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

function FloatingWhatsApp() {
  const { info } = useSite();
  if (!info.whatsapp_number) return null;
  return (
    <a
      href={waLink(info.whatsapp_number, "Hello HAFIZ CONCRETE, I would like to enquire about your products.")}
      target="_blank"
      rel="noreferrer"
      className="no-print fixed bottom-24 right-5 z-30 inline-flex items-center gap-2 rounded-full bg-emerald-500 px-4 py-3 text-sm font-bold text-white shadow-lift transition hover:bg-emerald-400"
      aria-label="Chat on WhatsApp"
    >
      <MessageCircle className="h-5 w-5" />
      <span className="hidden sm:inline">WhatsApp</span>
    </a>
  );
}

export default function PublicLayout() {
  return <SiteProvider><Nav /><main className="min-h-screen"><Outlet /></main><Footer /><FloatingWhatsApp /></SiteProvider>;
}