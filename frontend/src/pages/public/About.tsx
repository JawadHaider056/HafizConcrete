import { Eye, Handshake, Target, UserRound } from "lucide-react";
import { Reveal, SectionTitle } from "@/components/Reveal";
import { COMPANY, IMAGES } from "@/config/site";

export default function About() {
  return (
    <>
      <section className="relative isolate overflow-hidden bg-navy-950 pb-20 pt-36">
        <img src={IMAGES.heroSmall} alt="" aria-hidden className="absolute inset-0 -z-20 h-full w-full object-cover opacity-30" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-navy-950/60 to-navy-950" /><div className="grid-lines absolute inset-0 -z-10" />
        <div className="container-x"><SectionTitle light kicker="About us" title="A family factory. A serious standard." sub={COMPANY.intro} /></div>
      </section>

      <section className="bg-concrete-tex py-20">
        <div className="container-x grid items-center gap-12 lg:grid-cols-2">
          <Reveal><img src={IMAGES.hero} alt="HAFIZ CONCRETE factory yard with stacked slabs" className="aspect-[4/3] w-full rounded-3xl object-cover shadow-lift" loading="lazy" /></Reveal>
          <div className="space-y-6">
            <Reveal><div className="card p-6"><span className="grid h-11 w-11 place-items-center rounded-xl bg-navy-900 text-accent-400"><Target className="h-5 w-5" /></span>
              <h3 className="mt-4 font-display text-3xl font-semibold uppercase">Our mission</h3><p className="mt-2 text-concrete-600">{COMPANY.mission}</p></div></Reveal>
            <Reveal delay={0.1}><div className="card p-6"><span className="grid h-11 w-11 place-items-center rounded-xl bg-navy-900 text-accent-400"><Eye className="h-5 w-5" /></span>
              <h3 className="mt-4 font-display text-3xl font-semibold uppercase">Our vision</h3><p className="mt-2 text-concrete-600">{COMPANY.vision}</p></div></Reveal>
          </div>
        </div>
      </section>

      <section className="bg-white py-20">
        <div className="container-x">
          <SectionTitle kicker="Leadership" title="The people behind the factory" center />
          <div className="mx-auto mt-12 grid max-w-3xl gap-6 sm:grid-cols-2">
            {COMPANY.owners.map((o, i) => (
              <Reveal key={o} delay={i * 0.1}><div className="rounded-2xl border border-concrete-200 bg-concrete-50 p-8 text-center transition hover:shadow-lift">
                <span className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-gradient-to-br from-navy-800 to-navy-950 text-accent-400 ring-4 ring-accent-500/20"><UserRound className="h-9 w-9" /></span>
                <h3 className="mt-5 font-display text-3xl font-semibold uppercase text-navy-900">{o}</h3><p className="text-sm font-semibold uppercase tracking-widest text-accent-600">Owner</p></div></Reveal>))}
          </div>
        </div>
      </section>

      <section className="bg-navy-950 py-20">
        <div className="container-x">
          <SectionTitle light kicker="What we stand for" title="Values & quality commitment" center />
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {COMPANY.values.map((v, i) => (
              <Reveal key={v.title} delay={i * 0.08}><div className="h-full rounded-2xl bg-white/5 p-6 ring-1 ring-white/10"><Handshake className="h-6 w-6 text-accent-400" />
                <h3 className="mt-4 font-display text-2xl font-semibold uppercase text-white">{v.title}</h3><p className="mt-2 text-sm leading-relaxed text-white/65">{v.text}</p></div></Reveal>))}
          </div>
          <Reveal className="mt-14 text-center text-sm text-white/50">Website developed by <span className="font-semibold text-white">{COMPANY.developer}</span></Reveal>
        </div>
      </section>
    </>
  );
}
