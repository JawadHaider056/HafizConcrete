import { CheckCircle2, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Reveal, SectionTitle } from "@/components/Reveal";
import { Field, Spinner } from "@/components/ui";
import { api } from "@/lib/api";
import { waLink } from "@/lib/format";
import { useSite } from "@/lib/site";
import { useToast } from "@/lib/toast";

export default function Contact() {
  const { info } = useSite();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [f, setF] = useState({ name: "", phone: "", email: "", message: "", website: "" });
  const set = (k: keyof typeof f) => (e: any) => setF({ ...f, [k]: e.target.value });

  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true);
    try {
      await api("/api/public/inquiries", { method: "POST", auth: false, body: { name: f.name, phone: f.phone || null, email: f.email || null, message: f.message, website: f.website || null } });
      setSent(true);
    } catch (err: any) { toast.err(err.message); } finally { setBusy(false); }
  }
  const any = info.factory_phone || info.factory_address || info.contact_email;
  return (
    <>
      <section className="relative overflow-hidden bg-navy-950 pb-16 pt-36"><div className="grid-lines absolute inset-0" aria-hidden />
        <div className="container-x relative"><SectionTitle light kicker="Contact us" title="Let's talk about your project" sub="Send us a message or reach us directly. We will get back to you." /></div></section>
      <section className="bg-concrete-tex py-16">
        <div className="container-x grid gap-8 lg:grid-cols-[1fr_1.2fr]">
          <Reveal>
            <div className="card space-y-5 p-6 sm:p-8">
              <h2 className="font-display text-3xl font-semibold uppercase">Factory details</h2>
              {info.factory_phone && <a href={`tel:${info.factory_phone.replace(/\s/g, "")}`} className="flex items-start gap-4"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-navy-900 text-accent-400"><Phone className="h-5 w-5" /></span><span><span className="label !mb-0">Phone</span><span className="font-semibold">{info.factory_phone}</span></span></a>}
              {info.contact_email && <a href={`mailto:${info.contact_email}`} className="flex items-start gap-4"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-navy-900 text-accent-400"><Mail className="h-5 w-5" /></span><span><span className="label !mb-0">Email</span><span className="font-semibold break-all">{info.contact_email}</span></span></a>}
              {info.factory_address && <div className="flex items-start gap-4"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-navy-900 text-accent-400"><MapPin className="h-5 w-5" /></span><span><span className="label !mb-0">Address</span><span className="font-semibold">{info.factory_address}</span></span></div>}
              {!any && <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-amber-200">Our phone number and address will be published here soon. Meanwhile, please send a message with the form or place an order request.</p>}
              {info.whatsapp_number && <a className="btn bg-emerald-500 text-white hover:bg-emerald-400 w-full" target="_blank" rel="noreferrer" href={waLink(info.whatsapp_number, "Hello HAFIZ CONCRETE, I would like to enquire about your products.")}><MessageCircle className="h-5 w-5" /> Chat on WhatsApp</a>}
            </div>
            <div className="card mt-6 overflow-hidden">
              {info.maps_embed_url
                ? <iframe title="Factory location on Google Maps" src={info.maps_embed_url} className="h-72 w-full border-0" loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen />
                : <div className="grid h-56 place-items-center bg-concrete-100 p-6 text-center text-sm text-concrete-500"><div><MapPin className="mx-auto mb-2 h-8 w-8 text-concrete-400" />The map will appear here once the location is added in the admin settings.</div></div>}
            </div>
          </Reveal>
          <Reveal delay={0.1}>
            <div className="card p-6 sm:p-8">
              {sent ? (
                <div className="py-10 text-center"><CheckCircle2 className="mx-auto h-14 w-14 text-emerald-500" /><h2 className="mt-4 font-display text-3xl font-semibold uppercase">Message sent</h2>
                  <p className="mt-2 text-concrete-600">Thank you. We have received your message and will respond soon.</p>
                  <button className="btn-ghost mt-6" onClick={() => { setSent(false); setF({ name: "", phone: "", email: "", message: "", website: "" }); }}>Send another message</button></div>
              ) : (
                <form onSubmit={submit} className="space-y-4">
                  <h2 className="font-display text-3xl font-semibold uppercase">Send us a message</h2>
                  <Field label="Your name"><input className="input" required minLength={2} maxLength={120} value={f.name} onChange={set("name")} autoComplete="name" /></Field>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Phone (optional)"><input className="input" type="tel" inputMode="tel" value={f.phone} onChange={set("phone")} autoComplete="tel" placeholder="03xx xxxxxxx" /></Field>
                    <Field label="Email (optional)"><input className="input" type="email" value={f.email} onChange={set("email")} autoComplete="email" /></Field>
                  </div>
                  <Field label="Message"><textarea className="input min-h-32" required minLength={5} maxLength={2000} value={f.message} onChange={set("message")} /></Field>
                  <input tabIndex={-1} autoComplete="off" aria-hidden className="hidden" name="website" value={f.website} onChange={set("website")} />
                  <button className="btn-primary w-full py-3" disabled={busy}>{busy && <Spinner />} Send message</button>
                  <p className="text-xs text-concrete-500">Want to order? Use the <a href="/order" className="font-semibold text-accent-700 underline">order request form</a>.</p>
                </form>)}
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
