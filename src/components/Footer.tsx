import { useState, type FormEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useCatalog } from "../context/Catalog";
import { useToast } from "../context/Toast";
import { NOT_CONNECTED, supabase } from "../lib/supabase";
import { openCookiePreferences } from "./CookieConsent";
import { Icon } from "./Icon";
import { DISCLOSURE, Logo, SITE } from "./ui";

/** Add your real pages here and their buttons appear in the footer. */
const SOCIAL: { label: string; short: string; url: string }[] = [
  // { label: "Facebook", short: "f", url: "https://www.facebook.com/your-page" },
];

/** Always open on desktop, an accordion on phones (design M01). */
function Column({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-col gap-2.5 border-b border-white/10 md:border-0 pb-3 md:pb-0">
      <h3 className="font-headline text-label-lg uppercase tracking-wider text-white">
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="md:hidden w-full flex items-center justify-between uppercase">
          {title} <Icon name="expand_more" className={`text-[20px] transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
        <span className="hidden md:inline">{title}</span>
      </h3>
      <ul className={`${open ? "flex" : "hidden"} md:flex flex-col gap-1.5 font-body text-body-md text-slate-300`}>{children}</ul>
    </div>
  );
}

function Item({ to, children }: { to: string; children: ReactNode }) {
  return <li><Link to={to} className="hover:text-white inline-block py-1 md:py-0">{children}</Link></li>;
}

export function Footer() {
  const { data } = useCatalog();
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);

  const subscribe = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return toast(NOT_CONNECTED, "error");
    setBusy(true);
    const { error } = await supabase.rpc("subscribe_newsletter", { subscriber_email: email });
    setBusy(false);
    if (error) return toast("We couldn't subscribe this email. Please check it and try again.", "error");
    setEmail("");
    toast("Thanks — you're subscribed");
  };

  const count = new Map<string, number>();
  for (const p of data.products) if (p.brand_id) count.set(p.brand_id, (count.get(p.brand_id) ?? 0) + 1);
  const brands = data.brands.filter((b) => count.has(b.id)).sort((a, b) => count.get(b.id)! - count.get(a.id)!).slice(0, 8);
  const popular = data.products.filter((p) => p.sections.some((s) => s.section_id === "best-sellers")).slice(0, 4);

  return (
    <footer className="bg-ink-navy text-white mt-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 flex flex-col gap-10">
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4 md:gap-8">
          <div className="flex flex-col gap-4 pb-3">
            <Logo small light />
            <p className="font-body text-body-md text-slate-300 leading-relaxed">Compare total prices—including shipping—across popular online stores.</p>
            {SOCIAL.length > 0 && (
              <div className="flex items-center gap-2">
                {SOCIAL.map((s) => (
                  <a key={s.label} href={s.url} target="_blank" rel="noopener noreferrer" aria-label={`${SITE} on ${s.label}`} className="w-8 h-8 rounded-full bg-white/10 hover:bg-teal-green flex items-center justify-center text-xs font-bold transition-colors">{s.short}</a>
                ))}
              </div>
            )}
          </div>
          <Column title="Shop by Category">
            {data.categories.filter((c) => !c.parent_id).map((c) => <Item key={c.id} to={`/category/${c.slug}`}>{c.name}</Item>)}
          </Column>
          <Column title="Popular Brands">
            {brands.map((b) => <Item key={b.id} to={`/search?brand=${b.slug}`}>{b.name}</Item>)}
          </Column>
          <Column title="Popular Searches">
            {popular.map((p) => <Item key={p.id} to={`/product/${p.slug}`}>{p.title}</Item>)}
            <Item to="/search?section=best-under-100">Best Under $100</Item>
          </Column>
          <Column title="Help & Support">
            <Item to="/faq">FAQ</Item>
            <Item to="/contact">Contact</Item>
            <Item to="/how-it-works">How it works</Item>
          </Column>
          <Column title="Company">
            <Item to="/about">About {SITE}</Item>
            <Item to="/articles">Articles</Item>
            <Item to="/affiliate-disclosure">Affiliate Disclosure</Item>
            <Item to="/privacy">Privacy Policy</Item>
            <Item to="/terms">Terms</Item>
            <li><button type="button" onClick={openCookiePreferences} className="hover:text-white text-left py-1 md:py-0">Cookie settings</button></li>
          </Column>
        </div>

        <form onSubmit={subscribe} className="border-t border-white/15 pt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
          <label htmlFor="newsletter" className="flex flex-col">
            <span className="font-headline text-title-sm">Get the best price drops</span>
            <span className="font-body text-body-md text-slate-300">Weekly curated deals in your inbox.</span>
          </label>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <input id="newsletter" type="email" required maxLength={254} autoComplete="email" placeholder="Enter your email…" value={email} onChange={(e) => setEmail(e.target.value)} className="h-10 px-3.5 rounded-DEFAULT bg-white/10 border border-white/20 text-white placeholder:text-slate-400 text-body-md focus:border-teal-green focus:ring-teal-green flex-1 min-w-0 sm:w-60" />
            <button type="submit" disabled={busy} className="h-10 px-4 rounded-DEFAULT bg-light-primary hover:bg-teal-green text-light-on-primary font-label text-label-md transition-colors disabled:opacity-60">Subscribe</button>
          </div>
        </form>

        <div className="border-t border-white/15 pt-6 flex flex-wrap items-center justify-between gap-4 text-slate-300 font-body text-body-md">
          <p className="max-w-3xl">{DISCLOSURE}</p>
          <span>© {new Date().getFullYear()} {SITE}. All rights reserved.</span>
        </div>
      </div>
    </footer>
  );
}
