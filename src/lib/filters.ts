import { bestOffer, discount, inSection } from "./product";
import type { CatalogData, Product } from "./types";

/** All filters live in the page address, so results can be shared and Back works. */
export interface Filters {
  q: string;
  section: string;
  subs: string[];
  brands: string[];
  retailers: string[];
  min: number | null;
  max: number | null;
  inStock: boolean;
  sort: "price" | "price-desc" | "newest" | "rating" | "discount";
}

const SORTS = ["price", "price-desc", "newest", "rating", "discount"] as const;

const price = (value: string | null) => {
  const n = value === null || value === "" ? NaN : Number(value);
  return Number.isFinite(n) && n >= 0 ? n : null;
};

export function readFilters(params: URLSearchParams, defaultSort: Filters["sort"] = "price"): Filters {
  const sort = params.get("sort") as Filters["sort"];
  return {
    q: (params.get("q") ?? "").trim(),
    section: params.get("section") ?? "",
    subs: params.getAll("sub"),
    brands: params.getAll("brand"),
    retailers: params.getAll("retailer"),
    min: price(params.get("min")),
    max: price(params.get("max")),
    inStock: params.get("stock") === "1",
    sort: SORTS.includes(sort) ? sort : defaultSort,
  };
}

/** Every word must appear in the title, brand, category or subcategory. */
export function searchProducts(data: CatalogData, products: Product[], q: string): Product[] {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return products;
  const names = new Map([...data.categories, ...data.brands].map((x) => [x.id, x.name]));
  return products.filter((p) => {
    const text = [p.title, names.get(p.brand_id ?? ""), names.get(p.category_id), names.get(p.subcategory_id ?? "")]
      .join(" ")
      .toLowerCase();
    return words.every((w) => text.includes(w));
  });
}

/** The products a page is about, before the sidebar filters: these decide which filter options are shown. */
export function scopeProducts(data: CatalogData, f: Filters, categoryId?: string, dealsOnly = false): Product[] {
  let list = data.products;
  if (categoryId) list = list.filter((p) => p.category_id === categoryId);
  if (dealsOnly) list = list.filter((p) => discount(p) > 0);
  const section = data.sections.find((s) => s.id === f.section);
  if (section) list = inSection(list, section);
  return searchProducts(data, list, f.q);
}

export function applyFilters(data: CatalogData, products: Product[], f: Filters): Product[] {
  const idsOf = (items: { id: string; slug: string }[], slugs: string[]) =>
    new Set(items.filter((i) => slugs.includes(i.slug)).map((i) => i.id));
  const subs = idsOf(data.categories, f.subs);
  const brands = idsOf(data.brands, f.brands);

  const list = products.filter((p) => {
    const total = (bestOffer(p) ?? p.offers[0])?.total ?? 0;
    return (
      (!f.subs.length || subs.has(p.subcategory_id ?? "")) &&
      (!f.brands.length || brands.has(p.brand_id ?? "")) &&
      (!f.retailers.length || p.offers.some((o) => f.retailers.includes(o.retailer))) &&
      (f.min === null || total >= f.min) &&
      (f.max === null || total <= f.max) &&
      (!f.inStock || bestOffer(p) !== undefined)
    );
  });

  // Products that cannot be bought now always come last.
  const total = (p: Product) => bestOffer(p)?.total;
  const by: Record<Filters["sort"], (a: Product, b: Product) => number> = {
    price: (a, b) => (total(a) ?? Infinity) - (total(b) ?? Infinity) || 0,
    "price-desc": (a, b) => (total(b) ?? -Infinity) - (total(a) ?? -Infinity) || 0,
    newest: (a, b) => (b.published_at ?? "").localeCompare(a.published_at ?? ""),
    rating: (a, b) => (b.rating ?? 0) - (a.rating ?? 0),
    discount: (a, b) => discount(b) - discount(a),
  };
  return list.sort(by[f.sort]);
}
