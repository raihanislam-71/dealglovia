import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ICONS } from "../src/components/Icon";
import sample from "./fixtures/catalog.json";
import { freeSlug } from "../src/lib/admin";
import { fetchCatalog, sortOffers } from "../src/lib/catalog";
import { applyFilters, readFilters, scopeProducts } from "../src/lib/filters";
import { addedText, bestOffer, discount, imageUrl, inSection, timeAgo } from "../src/lib/product";
import type { CatalogData, Product } from "../src/lib/types";

const data = sample as unknown as CatalogData;
const ps5 = data.products.find((p) => p.slug === "ps5-console")!;
const run = (query: string, categoryId?: string) => {
  const f = readFilters(new URLSearchParams(query));
  return applyFilters(data, scopeProducts(data, f, categoryId), f).map((p) => p.slug);
};

describe("prices", () => {
  it("never calls an out-of-stock offer the best deal", () => {
    const offers = sortOffers([
      { ...ps5.offers[0], total: 1, stock: "out_of_stock" },
      { ...ps5.offers[0], total: 9 },
      { ...ps5.offers[0], total: 5 },
    ]);
    expect(offers.map((o) => o.total)).toEqual([5, 9, 1]);
    expect(bestOffer({ ...ps5, offers })!.total).toBe(5);
    expect(bestOffer({ ...ps5, offers: [offers[2]] })).toBeUndefined();
  });
  it("shows a discount only for a real saving", () => {
    expect(discount(ps5)).toBe(12);
    expect(discount({ ...ps5, list_price: 100 })).toBe(0);
    expect(discount({ ...ps5, list_price: null })).toBe(0);
  });
  it("drops a product from Best Under $100 when its price goes up", () => {
    const section = data.sections.find((s) => s.id === "best-under-100")!;
    const list = inSection(data.products, section);
    expect(list.length).toBe(6);
    const pricier: Product = { ...list[0], offers: list[0].offers.map((o) => ({ ...o, total: 150 })) };
    expect(inSection([pricier], section)).toEqual([]);
  });
});

describe("filters", () => {
  it("searches all words across title, brand and category", () => {
    expect(run("q=sony+headphones")).toEqual(["sony-earbuds", "sony-wh1000xm5"]);
    expect(run("q=xyz123")).toEqual([]);
  });
  it("combines filters and sorts by total price", () => {
    const headphones = data.categories.find((c) => c.slug === "headphones")!.id;
    expect(run("sub=over-ear&brand=sony&brand=bose&min=150&max=350", headphones)).toEqual(["sony-wh1000xm5", "bose-qc-ultra"]);
    expect(run("retailer=eBay")).toEqual(["ps5-console"]);
  });
  it("ignores nonsense in the address", () => {
    expect(run("min=abc&max=&sort=drop&section=none").length).toBe(20);
  });
  it("never shows example products when Supabase is not connected", async () => {
    await expect(fetchCatalog()).rejects.toThrow(/not connected/);
  });
});

describe("new categories", () => {
  const sneakers = data.categories.find((c) => c.slug === "sneakers")!;
  it("gives every name a free address", () => {
    expect(freeSlug("Kitchen & Dining", data.categories)).toBe("kitchen-dining");
    expect(freeSlug("Earbuds", data.categories)).toBe("earbuds-2"); // already a subcategory of Headphones
    expect(freeSlug("Earbuds", data.categories, sneakers)).toBe("sneakers-earbuds");
    expect(freeSlug("রান্নাঘর", data.categories)).toBe("item");
    expect(freeSlug("পোশাক", [...data.categories, { slug: "item" }])).toBe("item-2");
  });
});

describe("display helpers", () => {
  it("resizes only our Cloudinary uploads", () => {
    const url = "https://res.cloudinary.com/x/image/upload/v1/dealglovia/products/a.webp";
    expect(imageUrl(url, 400)).toBe("https://res.cloudinary.com/x/image/upload/f_auto,q_auto,c_limit,w_400/v1/dealglovia/products/a.webp");
    expect(imageUrl("/images/products/a.webp", 400)).toBe("/images/products/a.webp");
  });
  it("writes dates in words", () => {
    const now = new Date(2026, 11, 26, 1);
    expect(addedText(new Date(2026, 11, 26, 0).toISOString(), now)).toBe("Added today");
    expect(addedText(new Date(2026, 11, 25, 23).toISOString(), now)).toBe("Added yesterday");
    expect(timeAgo(new Date(now.getTime() - 12 * 60_000).toISOString(), now.getTime())).toBe("12 min ago");
  });
  it("downloads every icon the website uses", () => {
    const names = /icon_names=([^&]+)/.exec(readFileSync("index.html", "utf8"))![1].split(",");
    expect(names).toEqual([...ICONS].sort());
    for (const c of data.categories) expect(ICONS as readonly string[]).toContain(c.icon);
  });
});
