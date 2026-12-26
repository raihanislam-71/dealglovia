import { useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Icon } from "../components/Icon";
import { BackHome, DISCLOSURE, PageMeta, SITE } from "../components/ui";

export function InfoPage({ eyebrow, title, children }: { eyebrow: string; title: string; children: ReactNode }) {
  return (
    <div className="page !max-w-4xl flex flex-col gap-6">
      <PageMeta title={title} />
      <div className="flex"><BackHome /></div>
      <article className="card p-5 sm:p-8 flex flex-col gap-4 text-body-lg text-light-on-surface-variant leading-relaxed [&_h2]:font-headline [&_h2]:text-title-lg [&_h2]:text-light-on-surface [&_h2]:mt-3">
        <header>
          <span className="font-label text-label-sm uppercase tracking-wider text-light-primary">{eyebrow}</span>
          <h1 className="font-headline text-headline-lg text-light-on-surface mt-1">{title}</h1>
        </header>
        {children}
      </article>
    </div>
  );
}

const TextLink = ({ to, children }: { to: string; children: ReactNode }) => <Link to={to} className="text-light-primary font-medium underline">{children}</Link>;
const Updated = () => <p className="text-body-md">Last updated: December 2026</p>;

const STEPS = [
  ["search", "1. Search a product", "Browse phones, consoles, laptops and headphones as a guest."],
  ["calculate", "2. Compare total price", "See item price plus shipping, stock and delivery estimates side by side."],
  ["open_in_new", "3. Buy at the retailer", "Click Visit store to complete checkout directly on the store's site."],
];

export const HowItWorks = () => (
  <InfoPage eyebrow="Help & Support" title={`How ${SITE} works`}>
    <p>We don't sell products — we compare prices across retailers and send you to the store with the best total price.</p>
    <div className="grid sm:grid-cols-3 gap-4">
      {STEPS.map(([icon, title, text]) => (
        <div key={title} className="bg-light-surface rounded-xl p-4 border border-light-outline-variant flex flex-col gap-2">
          <span className="w-9 h-9 rounded-DEFAULT bg-light-primary-container text-light-on-primary-container flex items-center justify-center"><Icon name={icon} className="text-[20px]" /></span>
          <h2 className="!mt-0 !text-title-md">{title}</h2>
          <p className="text-body-md">{text}</p>
        </div>
      ))}
    </div>
    <div className="bg-light-primary-container/40 rounded-lg p-3.5 border border-light-primary/30 flex flex-wrap items-center justify-between gap-2 text-body-md"><span>Have more questions about how prices are checked?</span><TextLink to="/faq">Read FAQ →</TextLink></div>
  </InfoPage>
);

const QUESTIONS = [
  [`Does ${SITE} sell products?`, "No. We don't sell products, hold inventory or process payments. We compare prices and send you to the store with the best total price to buy."],
  ["Is shipping included in the comparison?", "Yes. Offers are sorted by total price: the item price plus the shipping cost we found. Taxes, and shipping that depends on your address, are shown at the store's checkout."],
  ["How often are retailer prices updated?", "We check prices regularly. Every product page shows when its prices were last checked."],
  ["Why do prices sometimes differ slightly on the retailer site?", "Stores can change a price or stock at any time. The price on the store's own page at the moment you buy is always the correct one."],
  ["Do I need an account to browse or compare?", "No. You can browse, search and visit stores as a guest. You need a free account only for the wishlist."],
  ["Which stores do you compare?", "Popular online stores such as Amazon, Walmart, Best Buy, Target and eBay. The stores can differ from product to product."],
];

export const Faq = () => (
  <InfoPage eyebrow="Help & Support" title="Frequently asked questions">
    <div className="divide-y divide-light-outline-variant border border-light-outline-variant rounded-xl overflow-hidden">
      {QUESTIONS.map(([question, answer], i) => (
        <details key={question} open={i === 0} className="group p-4">
          <summary className="flex items-center justify-between gap-3 cursor-pointer font-headline text-title-md text-light-on-surface list-none">{question}<Icon name="expand_more" className="text-[20px] transition-transform group-open:rotate-180" /></summary>
          <p className="mt-2 text-body-md">{answer}</p>
        </details>
      ))}
    </div>
    <p className="text-body-md">Still need help? <TextLink to="/contact">Contact us</TextLink>.</p>
  </InfoPage>
);

export const About = () => (
  <InfoPage eyebrow="Company" title={`About ${SITE}`}>
    <p>{SITE} helps shoppers compare total prices—including shipping—across popular online stores.</p>
    <p>We don't sell products ourselves. When you find the best offer, you click through and buy directly from the store, under that store's prices, delivery and return rules.</p>
    <p>We may earn a commission when you buy through links on this site — at no extra cost to you. Read our <TextLink to="/affiliate-disclosure">affiliate disclosure</TextLink>.</p>
  </InfoPage>
);

export const Articles = () => (
  <InfoPage eyebrow="Company" title="Buying guides & articles">
    <h2>How to spot a real price drop</h2>
    <p>A big percentage means little if the list price was never charged. Compare the current total at several stores: if all of them are near the "sale" price, that is simply the normal price.</p>
    <h2>Why total price matters</h2>
    <p>A store with the lowest item price can still cost more after shipping. That is why {SITE} sorts every offer by item price plus shipping.</p>
    <h2>Before you click Buy</h2>
    <p>Check the seller's name, the return period and the delivery date on the store's own page. For electronics, also check that the warranty is valid in your country.</p>
  </InfoPage>
);

export const Privacy = () => (
  <InfoPage eyebrow="Legal" title="Privacy Policy">
    <Updated />
    <h2>Browsing as a guest</h2>
    <p>You don't need an account to browse, search or visit a store. Your cookie and theme choices are kept only in your browser.</p>
    <h2>If you create an account</h2>
    <p>We store your email address, your name if you give it, and the products you save to your wishlist. Passwords are handled by our sign-in provider, Supabase, and are never visible to us.</p>
    <h2>Google sign-in</h2>
    <p>If you choose Google sign-in, Google shares your name, email address and profile picture link with us. We use them only to create your account, sign you in and keep your wishlist. We never see your Google password, we cannot open your Gmail or other Google data, and we do not use this information for advertising.</p>
    <h2>Where your data is kept</h2>
    <p>Accounts, wishlists and messages are stored with Supabase. Cloudflare delivers the website and Google delivers our account emails and web fonts. They handle the data only to provide these services to us. We keep your account data until you ask us to delete it.</p>
    <h2>Messages and newsletter</h2>
    <p>If you contact us, we keep your name, email and message so that we can answer. If you subscribe, we keep your email address to send deals.</p>
    <h2>Store links</h2>
    <p>When you click Visit store, you leave {SITE}. The store and its affiliate network may use cookies to record that you came from us. Their own privacy policies apply.</p>
    <h2>Your choices</h2>
    <p>To see or delete your data, or to unsubscribe, <TextLink to="/contact">contact us</TextLink>. We do not sell your personal data.</p>
  </InfoPage>
);

export const Terms = () => (
  <InfoPage eyebrow="Legal" title="Terms of Service">
    <Updated />
    <p>{SITE} is an independent product discovery and price-comparison service. We do not sell products, accept payments or fulfil orders. When you click a retailer link, you leave {SITE} and complete your purchase on the retailer's own website, under its terms.</p>
    <h2>Price accuracy</h2>
    <p>We work to keep prices, shipping and stock correct, but they can change at any time. Always confirm the final price on the store's site before you buy.</p>
    <h2>Trademarks</h2>
    <p>Product names, logos and brands belong to their owners. Showing them here does not mean that they endorse {SITE}.</p>
    <h2>Fair use</h2>
    <p>Please don't disrupt the website, try to access other people's accounts, or copy the catalog in bulk.</p>
  </InfoPage>
);

export const AffiliateDisclosure = () => (
  <InfoPage eyebrow="Legal" title="Affiliate Disclosure">
    <Updated />
    <p>{DISCLOSURE}</p>
    <p>Links marked "Visit store" can be affiliate links. If you buy after clicking one, the store may pay us a commission. You pay the same price either way.</p>
    <p>Commissions do not change the order of offers: they are always sorted by lowest total price, with available products first.</p>
  </InfoPage>
);

export function NotFound() {
  const navigate = useNavigate();
  const [text, setText] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    navigate(`/search?q=${encodeURIComponent(text.trim())}`);
  };
  return (
    <div className="page flex justify-center !py-16">
      <PageMeta title="Page not found" />
      <div className="max-w-md text-center flex flex-col items-center gap-4">
        <span className="px-3.5 py-1 rounded-full bg-light-primary-container text-light-on-primary-container font-mono text-mono-sm">404 · PAGE NOT FOUND</span>
        <h1 className="font-headline text-display-lg-mobile">We couldn't find that page</h1>
        <p className="text-body-md text-light-on-surface-variant">The product link or category may have moved. Search below or return to the catalog.</p>
        <form onSubmit={submit} className="w-full flex items-center gap-2 bg-light-surface-bright border border-light-outline-variant rounded-DEFAULT p-1.5">
          <input aria-label="Search products" value={text} onChange={(e) => setText(e.target.value)} placeholder="PlayStation 5" className="flex-1 min-w-0 bg-transparent border-0 focus:ring-0 text-body-md px-2" />
          <button type="submit" className="px-4 py-1.5 rounded-sm bg-light-primary text-light-on-primary font-label text-label-md">Search</button>
        </form>
        <Link to="/" className="px-5 py-2.5 rounded-DEFAULT bg-light-secondary text-light-on-secondary font-label text-label-lg">Back to Home</Link>
      </div>
    </div>
  );
}
