import type { Offer, Product, Section } from "./types";

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
export const money = (amount: number) => usd.format(amount);

/** The cheapest offer that can be bought now; undefined when everything is out of stock. */
export function bestOffer(product: Product): Offer | undefined {
  return product.offers.find((o) => o.stock !== "out_of_stock");
}

/** Percent below the list price, from the current best total. 0 when there is no saving. */
export function discount(product: Product): number {
  const best = bestOffer(product);
  if (!best || !product.list_price || product.list_price <= best.total) return 0;
  return Math.round((1 - best.total / product.list_price) * 100);
}

export const STOCK_LABEL = { in_stock: "In Stock", low_stock: "Low stock", out_of_stock: "Out of stock" } as const;

const DAY = 86_400_000;

export function timeAgo(iso: string, now = Date.now()): string {
  const minutes = Math.max(0, Math.floor((now - Date.parse(iso)) / 60_000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

/** "Added today" / "Added yesterday" / "Added 3 days ago", by calendar day. */
export function addedText(iso: string | null, now = new Date()): string {
  if (!iso) return "";
  const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((midnight(now) - midnight(new Date(iso))) / DAY);
  if (days <= 0) return "Added today";
  if (days === 1) return "Added yesterday";
  return days <= 30 ? `Added ${days} days ago` : "";
}

/** Products of one Home section, in the admin's order. */
export function inSection(products: Product[], section: Section): Product[] {
  const position = (p: Product) => p.sections.find((s) => s.section_id === section.id)?.position;
  return products
    .filter((p) => {
      if (position(p) === undefined) return false;
      const best = bestOffer(p);
      if (section.badge_type === "discount" && discount(p) === 0) return false;
      // "Best Under $100" must stay true after a price goes up.
      return section.max_price == null || (best !== undefined && best.total < section.max_price);
    })
    .sort((a, b) => position(a)! - position(b)!);
}

export function sectionBadge(product: Product, section: Section): string | null {
  if (section.badge_type === "text") return section.badge_text;
  if (section.badge_type === "rating" && product.rating) return `★${product.rating.toFixed(1)}`;
  return null;
}

/**
 * Resizes at delivery time. Cloudinary stores ONE file per picture; card, detail
 * and thumbnail sizes are only different URLs of that same file.
 */
export function imageUrl(url: string, width: number): string {
  return url.replace(
    /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(?=v\d+\/|dealglovia\/)/,
    `$1f_auto,q_auto,c_limit,w_${width}/`,
  );
}
