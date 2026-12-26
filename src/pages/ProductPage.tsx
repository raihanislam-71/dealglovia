import { useState } from "react";
import { useParams, Link } from "react-router-dom";
import { Carousel } from "../components/Carousel";
import { Icon } from "../components/Icon";
import { HeartButton, ProductCard, ProductImage } from "../components/ProductCard";
import { DISCLOSURE, PageMeta, Spinner } from "../components/ui";
import { useCatalog } from "../context/Catalog";
import { bestOffer, discount, money, STOCK_LABEL, timeAgo } from "../lib/product";
import type { Offer, Product } from "../lib/types";
import { NotFound } from "./Info";

/** Opens the affiliate link directly in a new tab. */
function VisitStore({ offer, best }: { offer: Offer; best: boolean }) {
  return (
    <a
      href={offer.affiliate_url}
      target="_blank"
      rel="noopener sponsored nofollow"
      aria-label={`Visit store: ${offer.retailer}`}
      className={`px-4 py-2.5 rounded-DEFAULT font-label text-label-md inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${best ? "bg-light-primary text-light-on-primary hover:bg-teal-green" : "bg-light-secondary text-light-on-secondary hover:opacity-90"}`}
    >
      Visit store <Icon name="open_in_new" className="text-[16px]" />
    </a>
  );
}

function OfferRow({ offer, best }: { offer: Offer; best: boolean }) {
  const stockColor = offer.stock === "in_stock" ? "text-success" : offer.stock === "low_stock" ? "text-warning" : "text-error";
  return (
    <li className={`rounded-xl p-4 bg-light-surface-bright border ${best ? "border-light-primary shadow-[0_4px_16px_rgba(0,108,73,0.08)]" : "border-light-outline-variant"} flex flex-wrap items-center justify-between gap-4`}>
      <div className="flex flex-col gap-1 min-w-[180px]">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-headline text-title-md">{offer.retailer}</span>
          <span className="px-2 py-0.5 rounded-full bg-light-surface-container-low font-label text-label-sm text-light-on-surface-variant">New</span>
          <span className={`font-label text-label-sm ${stockColor}`}>{STOCK_LABEL[offer.stock]}</span>
          {best && <span className="px-2.5 py-0.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-sm">Best deal</span>}
        </div>
        <div className="text-body-md text-light-on-surface-variant flex flex-wrap items-center gap-x-2">
          <span className="tabular-nums">{money(offer.price)}</span>
          <span aria-hidden="true">·</span>
          <span className={offer.shipping === 0 ? "text-success font-medium" : ""}>{offer.shipping === 0 ? "Free shipping" : `+${money(offer.shipping)} shipping`}</span>
          {offer.delivery && <><span aria-hidden="true">·</span><span>{offer.delivery}</span></>}
        </div>
      </div>
      <div className="flex items-center justify-between sm:justify-end gap-4 ml-auto w-full sm:w-auto">
        <div className="sm:text-right">
          <div className={`font-headline text-title-lg tabular-nums ${best ? "text-success" : ""}`}>{money(offer.total)}</div>
          <div className="font-label text-label-sm text-light-on-surface-variant">Total</div>
        </div>
        <VisitStore offer={offer} best={best} />
      </div>
    </li>
  );
}

/** Large picture with arrows and thumbnails (1 to 5 pictures). */
function Gallery({ product }: { product: Product }) {
  const [index, setIndex] = useState(0);
  const count = product.images.length;
  const step = (by: number) => setIndex((i) => (i + by + count) % count);
  const arrow = "absolute top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-light-surface-bright border border-light-outline-variant shadow-[0_4px_12px_rgba(15,27,45,0.12)] flex items-center justify-center hover:border-light-primary hover:text-light-primary transition-colors";
  return (
    <div className="lg:col-span-5 flex flex-col gap-3 lg:sticky lg:top-36">
      <div className="card picture-tile relative p-8 flex items-center justify-center">
        <ProductImage product={product} index={index} width={900} eager className="w-full max-w-[320px] aspect-square" />
        {count > 1 && (
          <>
            <button type="button" onClick={() => step(-1)} aria-label="Previous picture" className={`${arrow} left-3`}><Icon name="chevron_right" className="text-[20px] rotate-180" /></button>
            <button type="button" onClick={() => step(1)} aria-label="Next picture" className={`${arrow} right-3`}><Icon name="chevron_right" className="text-[20px]" /></button>
          </>
        )}
      </div>
      {count > 1 && (
        <div className="flex flex-wrap items-center gap-3">
          {product.images.map((image, i) => (
            <button key={image.url} type="button" onClick={() => setIndex(i)} aria-label={`Show picture ${i + 1} of ${count}`} aria-current={i === index} className={`w-16 h-16 rounded-lg picture-tile bg-light-surface-bright p-1.5 border-2 overflow-hidden transition-colors ${i === index ? "border-light-primary" : "border-light-outline-variant hover:border-light-outline"}`}>
              <ProductImage product={product} index={i} width={120} className="w-full h-full" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function ProductPage() {
  const { slug } = useParams();
  const { data, status } = useCatalog();
  const product = data.products.find((p) => p.slug === slug);
  if (status === "loading") return <Spinner label="Comparing prices across retailers…" />;
  if (!product) return status === "ready" ? <NotFound /> : null;

  const best = bestOffer(product);
  const saving = discount(product);
  const category = data.categories.find((c) => c.id === product.category_id);
  const sub = data.categories.find((c) => c.id === product.subcategory_id);
  const brand = data.brands.find((b) => b.id === product.brand_id);
  // The oldest check, so the page never sounds fresher than it is.
  const checked = product.offers.length ? timeAgo(product.offers.reduce((a, o) => (o.last_checked < a ? o.last_checked : a), product.offers[0].last_checked)) : null;
  const related = data.products.filter((p) => p.category_id === product.category_id && p.id !== product.id).slice(0, 12);

  return (
    <div className="page flex flex-col gap-8 pb-24 lg:pb-8">
      <PageMeta title={product.title} description={best ? `${product.title} from ${money(best.total)} at ${best.retailer}. Compare ${product.offers.length} stores. ${product.description}` : product.description} />
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 font-label text-label-md text-light-on-surface-variant">
        <Link to="/" className="hover:text-light-primary">Home</Link><span>/</span>
        {category && <><Link to={`/category/${category.slug}`} className="hover:text-light-primary">{category.name}</Link><span>/</span></>}
        <span aria-current="page" className="text-light-on-surface">{product.title}</span>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <Gallery key={product.id} product={product} />

        <div className="lg:col-span-7 flex flex-col gap-6 min-w-0">
          <div className="flex flex-col gap-3">
            <div className="flex items-start justify-between gap-4">
              <h1 className="font-headline text-headline-md sm:text-headline-lg">{product.title}</h1>
              <HeartButton product={product} large />
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              {best ? <span className="font-headline text-display-lg-mobile text-success tabular-nums">{money(best.total)}</span> : <span className="font-headline text-headline-md text-warning">Currently out of stock</span>}
              {saving > 0 && (
                <span className="flex items-center gap-2 text-body-md">
                  <s className="text-light-on-surface-variant tabular-nums">{money(product.list_price!)}</s>
                  <span className="px-2 py-0.5 rounded-full bg-light-primary-container text-light-on-primary-container font-label text-label-md">-{saving}%</span>
                </span>
              )}
              {product.rating !== null && (
                <span className="inline-flex items-center gap-1 font-label text-label-md tabular-nums">
                  <Icon name="star" fill className="text-[18px] text-teal-green" />{product.rating.toFixed(1)}
                  {product.review_count > 0 && <span className="text-light-on-surface-variant">({product.review_count.toLocaleString("en-US")} reviews)</span>}
                </span>
              )}
            </div>
            <p className="text-body-lg text-light-on-surface-variant whitespace-pre-line">{product.description}</p>
          </div>

          <section className="flex flex-col gap-3" aria-labelledby="offers">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="offers" className="font-headline text-title-md">{product.offers.length} retailer{product.offers.length === 1 ? "" : "s"} compared (sorted by total price)</h2>
              {checked && <span className="font-mono text-mono-sm text-light-on-surface-variant">Last checked: {checked}</span>}
            </div>
            <ul className="flex flex-col gap-3">{product.offers.map((o) => <OfferRow key={o.id} offer={o} best={o === best} />)}</ul>
          </section>

          <div className="divide-y divide-light-outline-variant border border-light-outline-variant rounded-xl bg-light-surface-bright overflow-hidden">
            {product.highlights.length > 0 && (
              <details open className="group p-4">
                <summary className="flex items-center justify-between cursor-pointer font-headline text-title-md list-none">Product Highlights<Icon name="add" className="text-[20px] text-light-on-surface-variant transition-transform group-open:rotate-45" /></summary>
                <ul className="mt-3 list-disc pl-5 flex flex-col gap-1.5 text-body-md text-light-on-surface-variant">{product.highlights.map((h, i) => <li key={i}>{h}</li>)}</ul>
              </details>
            )}
            <details className="group p-4">
              <summary className="flex items-center justify-between cursor-pointer font-headline text-title-md list-none">Categories<Icon name="add" className="text-[20px] text-light-on-surface-variant transition-transform group-open:rotate-45" /></summary>
              <div className="mt-3 flex flex-wrap gap-2">
                {category && <Link to={`/category/${category.slug}`} className="chip">{category.name}</Link>}
                {category && sub && <Link to={`/category/${category.slug}?sub=${sub.slug}`} className="chip">{sub.name}</Link>}
                {brand && <Link to={`/search?brand=${brand.slug}`} className="chip">{brand.name}</Link>}
              </div>
            </details>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="card p-4 flex items-start gap-3"><Icon name="verified_user" className="text-[22px] text-light-primary" /><p className="text-body-md text-light-on-surface-variant">Buy safely at the retailer — checkout and returns happen on the retailer's site.</p></div>
            <div className="card p-4 flex items-start gap-3"><Icon name="schedule" className="text-[22px] text-light-primary" /><p className="text-body-md text-light-on-surface-variant">Prices checked regularly{checked && ` — last checked ${checked}`}.</p></div>
          </div>
          <p className="text-body-md text-light-on-surface-variant">{DISCLOSURE}</p>
        </div>
      </div>

      {related.length > 0 && (
        <section className="flex flex-col gap-4">
          <h2 className="font-headline text-headline-md">More in {category?.name}</h2>
          <Carousel label={`More in ${category?.name}`}>{related.map((p) => <ProductCard key={p.id} product={p} />)}</Carousel>
        </section>
      )}

      {best && (
        <div className="lg:hidden fixed bottom-0 inset-x-0 z-20 px-4 py-3 bg-light-surface-bright border-t border-light-outline-variant flex items-center justify-between gap-3">
          <div>
            <div className="font-label text-label-sm text-light-on-surface-variant">Best deal · {best.retailer}</div>
            <div className="font-headline text-title-lg text-success tabular-nums">{money(best.total)}</div>
          </div>
          <VisitStore offer={best} best />
        </div>
      )}
    </div>
  );
}
