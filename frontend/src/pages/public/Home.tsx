import { motion } from "framer-motion";
import { ArrowRight, Boxes, ClipboardCheck, Factory, Ruler, ShieldCheck, Truck } from "lucide-react";
import { Link } from "react-router-dom";
import { Reveal, SectionTitle } from "@/components/Reveal";
import { COMPANY, IMAGES, PRODUCT_COPY } from "@/config/site";
import { SLAB_COUNT, GIRDER_COUNT } from "./catalogInfo";

const WHY = [
  { icon: Ruler, title: "Fixed standard sizes", text: "11 slab sizes and 21 girder sizes, each made to a defined dimension so every delivery fits the plan." },
  { icon: ShieldCheck, title: "Built to carry load", text: "Precast in the factory under controlled conditions rather than cast on a busy site." },
  { icon: ClipboardCheck, title: "Orders tracked end to end", text: "From request to delivery every order has a reference number and a clear status." },
  { icon: Boxes, title: "Honest stock", text: "We reserve stock for confirmed orders, so a confirmed order is a real commitment." },
  { icon: Truck, title: "Delivery to your site", text: "Tell us your delivery address when you order and we will confirm the arrangement with you." },
  { icon: Factory, title: "Straight from the factory", text: "A family-run factory: you deal directly with the people who make your product." },
];

export default function Home() {
  return (
    <>
      <section className="relative isolate flex min-h-[92vh] items-center overflow-hidden bg-navy-950 pt-24">
        <img src={IMAGES.hero} alt="Stacked precast concrete slabs at the HAFIZ CONCRETE factory yard" className="absolute inset-0 -z-20 h-full w-full object-cover" fetchPriority="high" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-navy-950 via-navy-950/85 to-navy-950/40" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-navy-950 via-transparent to-navy-950/50" />
        <div className="grid-lines absolute inset-0 -z-10" aria-hidden />
        <div className="container-x">
          <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="font-display text-sm font-semibold uppercase tracking-[0.4em] text-accent-400">Precast concrete · Slabs & Girders</motion.p>
          <motion.h1 initial={{ opacity: 0, y: 28 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, duration: 0.7 }} className="mt-4 max-w-4xl font-display text-6xl font-bold uppercase leading-[0.92] text-white sm:text-7xl lg:text-8xl">
            Building <span className="text-accent-400">Strength.</span><br />Delivering Quality.
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4, duration: 0.7 }} className="mt-6 max-w-xl text-lg leading-relaxed text-white/75">{COMPANY.intro}</motion.p>
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.55 }} className="mt-9 flex flex-wrap gap-3">
            <Link to="/order" className="btn-primary px-6 py-3.5 text-base">Place an Order <ArrowRight className="h-4 w-4" /></Link>
            <Link to="/products" className="btn bg-white/10 px-6 py-3.5 text-base text-white ring-1 ring-inset ring-white/25 backdrop-blur hover:bg-white/20">View Products</Link>
          </motion.div>
          <motion.dl initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8 }} className="mt-14 grid max-w-xl grid-cols-3 gap-6 border-t border-white/15 pt-6">
            {[[SLAB_COUNT, "Slab sizes"], [GIRDER_COUNT, "Girder sizes"], [2, "Product lines"]].map(([n, l]) => (
              <div key={String(l)}><dt className="font-display text-4xl font-bold text-white sm:text-5xl">{n}</dt><dd className="text-xs uppercase tracking-widest text-white/55">{l}</dd></div>))}
          </motion.dl>
        </div>
      </section>

      <section className="bg-concrete-tex py-20 sm:py-28">
        <div className="container-x">
          <SectionTitle kicker="Our products" title="Two products. Made right." sub="Everything we manufacture is built to defined standard sizes. Choose a category to see the full size list." />
          <div className="mt-12 grid gap-6 lg:grid-cols-2">
            {(["slab", "girder"] as const).map((k, i) => (
              <Reveal key={k} delay={i * 0.12}>
                <Link to={`/products#${k}`} className="group relative block overflow-hidden rounded-3xl bg-navy-900 p-7 shadow-lift transition hover:-translate-y-1 sm:p-9">
                  <div className="grid-lines absolute inset-0 opacity-60" aria-hidden />
                  <div className="absolute -right-10 -top-10 h-56 w-56 rounded-full bg-accent-500/15 blur-3xl" aria-hidden />
                  <div className="relative">
                    <img src={IMAGES[k]} alt={k === "slab" ? "Tray and flat concrete slab" : "Concrete I-girder"} className="mx-auto h-56 w-auto object-contain drop-shadow-[0_20px_30px_rgba(0,0,0,.5)] transition duration-500 group-hover:scale-105 sm:h-64" loading="lazy" />
                    <h3 className="mt-6 font-display text-4xl font-bold uppercase text-white">{PRODUCT_COPY[k].title}</h3>
                    <p className="mt-2 max-w-md text-sm leading-relaxed text-white/70">{PRODUCT_COPY[k].blurb}</p>
                    <span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-accent-400">See all sizes <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" /></span>
                  </div></Link></Reveal>))}
          </div>
        </div>
      </section>

      <section className="bg-white py-20 sm:py-28">
        <div className="container-x">
          <SectionTitle kicker="Why choose us" title="Why Hafiz Concrete" center />
          <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {WHY.map((w, i) => (
              <Reveal key={w.title} delay={(i % 3) * 0.08}>
                <div className="group h-full rounded-2xl border border-concrete-200 bg-concrete-50 p-6 transition hover:border-accent-400 hover:bg-white hover:shadow-lift">
                  <span className="grid h-12 w-12 place-items-center rounded-xl bg-navy-900 text-accent-400 transition group-hover:bg-accent-500 group-hover:text-navy-950"><w.icon className="h-6 w-6" /></span>
                  <h3 className="mt-5 font-display text-2xl font-semibold uppercase text-navy-900">{w.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-concrete-600">{w.text}</p>
                </div></Reveal>))}
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden bg-navy-950 py-20 sm:py-24">
        <div className="grid-lines absolute inset-0" aria-hidden />
        <div className="container-x relative grid items-center gap-10 lg:grid-cols-2">
          <Reveal><img src={IMAGES.heroSmall} alt="Concrete slabs stacked in the factory yard" className="aspect-[4/3] w-full rounded-3xl object-cover shadow-lift ring-1 ring-white/10" loading="lazy" /></Reveal>
          <div>
            <SectionTitle light kicker="From our yard" title="Need slabs or girders? Tell us what you need." sub="Submit an order request in a minute. No account needed. We will contact you to confirm quantity, price and delivery." />
            <Reveal delay={0.15} className="mt-8 flex flex-wrap gap-3">
              <Link to="/order" className="btn-primary px-6 py-3.5 text-base">Request an Order <ArrowRight className="h-4 w-4" /></Link>
              <Link to="/contact" className="btn bg-white/10 px-6 py-3.5 text-base text-white ring-1 ring-inset ring-white/25 hover:bg-white/20">Contact us</Link>
            </Reveal>
          </div>
        </div>
      </section>
    </>
  );
}
