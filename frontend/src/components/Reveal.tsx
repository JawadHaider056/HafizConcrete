import { motion } from "framer-motion";
import type { ReactNode } from "react";

export function Reveal({ children, delay = 0, className = "", y = 24 }: { children: ReactNode; delay?: number; className?: string; y?: number }) {
  return <motion.div className={className} initial={{ opacity: 0, y }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-60px" }} transition={{ duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] }}>{children}</motion.div>;
}
export function SectionTitle({ kicker, title, sub, light = false, center = false }: { kicker: string; title: string; sub?: string; light?: boolean; center?: boolean }) {
  return <Reveal className={center ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
    <p className="font-display text-sm font-semibold uppercase tracking-[0.35em] text-accent-500">{kicker}</p>
    <h2 className={`mt-2 font-display text-4xl font-bold uppercase leading-[1.05] sm:text-5xl ${light ? "text-white" : "text-navy-950"}`}>{title}</h2>
    {sub && <p className={`mt-4 text-base leading-relaxed ${light ? "text-white/70" : "text-concrete-600"}`}>{sub}</p>}</Reveal>;
}
