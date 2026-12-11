import { ArrowRight } from "lucide-react";
import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { Reveal, SectionTitle } from "@/components/Reveal";
import { Empty, ErrorBox, Skeleton } from "@/components/ui";
import { IMAGES, PRODUCT_COPY } from "@/config/site";
import type { PublicProduct } from "@/lib/types";
import { useApi } from "@/lib/useApi";

function Card({ p }: { p: PublicProduct }) {
  return (
    <div className="group flex flex-col overflow-hidden rounded-2xl border border-concrete-200 bg-white transition hover:-translate-y-1 hover:border-accent-400 hover:shadow-lift">
      <div className="relative grid h-44 place-items-center bg-gradient-to-br from-navy-900 to-navy-950 p-5">
        <div className="grid-lines absolute inset-0 opacity-70" aria-hidden />
        <img src={IMAGES[p.category]} alt="" aria-hidden className="relative h-full w-full object-contain drop-shadow-[0_14px_18px_rgba(0,0,0,.5)] transition group-hover:scale-105" loading="lazy" />
      </div>
      <div className="flex flex-1 flex-col p-5">
        <p className="text-[11px] font-semibold uppercase tracking-widest text-accent-600">{p.category === "slab" ? "Concrete Slab" : "Concrete Girder"}</p>
        <h3 className="mt-1 font-display text-2xl font-semibold text-navy-950">{p.size}</h3>
        <p className="mt-2 flex-1 text-sm text-concrete-600">{p.category === "slab" ? "Precast slab, width × length shown above." : "Precast I-girder: section width × depth × length shown above."}</p>
        <Link to={`/order?category=${p.category}&size=${p.id}`} className="btn-dark mt-4 w-full">Order this size <ArrowRight className="h-4 w-4" /></Link>
      </div>
    </div>
  );
}

function Section({ cat, items }: { cat: "slab" | "girder"; items: PublicProduct[] }) {
  const copy = PRODUCT_COPY[cat];
  const groups = cat === "girder" ? [...new Set(items.map((i) => i.group))] : [null];
  return (
    <section id={cat} className="scroll-mt-24 py-16 sm:py-20">
      <div className="container-x">
        <div className="grid items-center gap-8 lg:grid-cols-[1.2fr_1fr]">
          <SectionTitle kicker={cat === "slab" ? "Category 01" : "Category 02"} title={copy.title} sub={copy.blurb} />
          <ul className="flex flex-wrap gap-2 lg:justify-end">{copy.points.map((p) => <li key={p} className="rounded-full bg-navy-900 px-4 py-1.5 text-xs font-semibold text-white">{p}</li>)}</ul>
        </div>
        {groups.map((g) => (
          <div key={g ?? "all"} className="mt-10">
            {g && <h3 className="mb-4 border-l-4 border-accent-500 pl-3 font-display text-2xl font-semibold uppercase text-navy-800">{g}</h3>}
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {items.filter((i) => i.group === g || g === null).map((p, i) => <Reveal key={p.id} delay={(i % 4) * 0.05} y={16}><Card p={p} /></Reveal>)}
            </div>
          </div>))}
      </div>
    </section>
  );
}

export default function Products() {
  const { data, loading, error, reload } = useApi<PublicProduct[]>("/api/public/products");
  const { hash } = useLocation();
  useEffect(() => { if (data && hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: "smooth" }); }, [data, hash]);
  return (
    <>
      <section className="relative overflow-hidden bg-navy-950 pb-16 pt-36">
        <div className="grid-lines absolute inset-0" aria-hidden />
        <div className="container-x relative"><SectionTitle light kicker="Catalogue" title="Slabs & girders, made to standard sizes" sub="Choose a size and send an order request. We confirm availability, price and delivery with you directly." /></div>
      </section>
      <div className="bg-concrete-tex">
        {loading && <div className="container-x grid gap-5 py-16 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-72" />)}</div>}
        {error && <ErrorBox message={error} retry={reload} />}
        {data && data.length === 0 && <Empty title="Products are being set up" />}
        {data && data.length > 0 && <>
          <Section cat="slab" items={data.filter((p) => p.category === "slab")} />
          <div className="h-px bg-gradient-to-r from-transparent via-concrete-300 to-transparent" />
          <Section cat="girder" items={data.filter((p) => p.category === "girder")} />
        </>}
      </div>
    </>
  );
}
