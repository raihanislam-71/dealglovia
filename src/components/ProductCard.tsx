import { useState } from "react";
import { Link } from "react-router-dom";
import { useCatalog } from "../context/Catalog";
import { useWishlist } from "../context/Wishlist";
import { addedText, bestOffer, discount, imageUrl, money } from "../lib/product";
import type { Product } from "../lib/types";
import { Icon } from "./Icon";

/** Product picture with a category icon when there is no image or it fails to load. */
export function ProductImage({ product, index = 0, width, className, eager }: { product: Product; index?: number; width: number; className: string; eager?: boolean }) {
  const { data } = useCatalog();
  const [failed, setFailed] = useState<string | null>(null);
  const url = product.images[index]?.url;
  if (!url || failed === url) {
    return (
      <span className={`${className} flex items-center justify-center`} role="img" aria-label={product.title}>
        <Icon name={data.categories.find((c) => c.id === product.category_id)?.icon ?? "image"} className="text-[48px] text-light-outline/60" />
      </span>
    );
  }
  return (
    <img
      src={imageUrl(url, width)}
      alt={product.title}
      loading={eager ? "eager" : "lazy"}
      onError={() => setFailed(url)}
      className={`${className} picture`}
    />
  );
}

export function HeartButton({ product, large = false }: { product: Product; large?: boolean }) {
  const { ids, toggle } = useWishlist();
  const saved = ids.has(product.id);
  return (
    <button
      type="button"
      onClick={() => toggle(product.id)}
      aria-pressed={saved}
      aria-label={`${saved ? "Remove from" : "Save to"} wishlist: ${product.title}`}
      className={`${large ? "w-10 h-10" : "w-8 h-8"} rounded-full bg-light-surface-bright border border-light-outline-variant flex items-center justify-center hover:border-light-primary transition-colors duration-state-change shrink-0`}
    >
      <Icon name="favorite" fill={saved} className={`${large ? "text-[20px]" : "text-[18px]"} ${saved ? "text-teal-green" : "text-light-on-surface-variant"}`} />
    </button>
  );
}

/** The one product card used on Home, results and Wishlist. */
export function ProductCard({ product, badge, isNew = false }: { product: Product; badge?: string | null; isNew?: boolean }) {
  const { data } = useCatalog();
  const best = bestOffer(product);
  const saving = discount(product);
  const added = isNew ? addedText(product.published_at) : "";
  const stores = product.offers.length;

  return (
    <article className="relative card shadow-[0_4px_20px_rgba(15,27,45,0.05)] p-3 sm:p-4 hover:border-light-primary transition-colors duration-state-change flex flex-col justify-between gap-3 h-full group min-w-0">
      <div className="flex flex-col gap-3">
        <div className="picture-tile bg-light-surface rounded-lg p-3 pt-9 flex items-center justify-center border border-light-outline-variant">
          <ProductImage product={product} width={300} className="w-24 h-24 sm:w-28 sm:h-28" />
        </div>
        <div className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            {data.categories.find((c) => c.id === product.category_id)?.name} · {stores} {stores === 1 ? "site" : "sites"}
            {added && <span className="text-teal-deep font-medium"> · {added}</span>}
          </span>
          <h3 className="font-headline text-title-sm text-light-on-surface group-hover:text-light-primary transition-colors duration-state-change line-clamp-2">
            {/* The link covers the whole card; the heart sits above it. */}
            <Link to={`/product/${product.slug}`} className="after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-light-primary">
              {product.title}
            </Link>
          </h3>
        </div>
      </div>
      <div className="pt-3 border-t border-light-outline-variant flex flex-col">
        {best ? (
          <>
            <span className="font-headline text-title-lg text-success tabular-nums">{money(best.total)}</span>
            <span className="font-label text-label-sm text-light-on-surface-variant">at {best.retailer}</span>
          </>
        ) : (
          <span className="font-label text-label-lg text-warning">Out of stock</span>
        )}
      </div>
      <div className="absolute top-5 sm:top-6 left-5 sm:left-6 right-14 flex flex-wrap items-center gap-1 pointer-events-none">
        {isNew && <span className="px-2 py-0.5 rounded-full bg-teal-green text-white font-label text-[11px] font-semibold">New</span>}
        {badge && <span className="px-2 py-0.5 rounded-full bg-ink-navy text-white font-label text-[11px] font-semibold whitespace-nowrap">{badge}</span>}
        {saving > 0 && <span className="px-2 py-0.5 rounded-full bg-light-primary-container text-light-on-primary-container font-label text-[11px] font-semibold">-{saving}%</span>}
      </div>
      <div className="absolute top-5 sm:top-6 right-5 sm:right-6 z-10">
        <HeartButton product={product} />
      </div>
    </article>
  );
}

export function CardSkeletons({ count }: { count: number }) {
  return Array.from({ length: count }, (_, i) => (
    <div key={i} className="card p-4 flex flex-col gap-3 animate-pulse" aria-hidden="true">
      <div className="h-40 rounded-lg bg-light-surface-container" />
      <div className="h-3 w-1/2 rounded-full bg-light-surface-container" />
      <div className="h-4 w-5/6 rounded-full bg-light-surface-container" />
      <div className="h-6 w-1/3 rounded-full bg-light-surface-container mt-3" />
    </div>
  ));
}
