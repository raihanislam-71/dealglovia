/** Reads product details out of a retailer's HTML page. No network access here. */

const RETAILERS: [RegExp, string][] = [
  [/(^|\.)amazon\.com$/, "Amazon"],
  [/^(amzn\.to|a\.co)$/, "Amazon"],
  [/(^|\.)walmart\.com$/, "Walmart"],
  [/(^|\.)bestbuy\.com$/, "Best Buy"],
  [/(^|\.)target\.com$/, "Target"],
  [/(^|\.)ebay\.com$/, "eBay"],
  [/(^|\.)bhphotovideo\.com$/, "B&H Photo"],
  [/(^|\.)newegg\.com$/, "Newegg"],
];

/** Returns the retailer for a link, or null when we must not open that address. */
export function retailerOf(link: string): string | null {
  let url: URL;
  try {
    url = new URL(link);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.port || url.username || url.password) return null;
  return RETAILERS.find(([host]) => host.test(url.hostname))?.[1] ?? null;
}

export interface FetchedProduct {
  title: string;
  description: string;
  highlights: string[];
  brand: string;
  image_url: string;
  price: number | null;
  rating: number | null;
  review_count: number | null;
  stock: "in_stock" | "out_of_stock";
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

function text(value: unknown, max = 5000): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/<[^>]*>/g, " ")
    .replace(/&(?:#(\d+)|#x([0-9a-f]+)|(\w+));/gi, (all, dec, hex, name) => {
      if (name) return ENTITIES[name.toLowerCase()] ?? all;
      const code = parseInt(dec ?? hex, dec ? 10 : 16);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
    })
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function number(value: unknown): number | null {
  if (value == null || value === "") return null;
  const n = parseFloat(String(value).replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) ? n : null;
}

type Json = Record<string, any>;

function findProduct(node: unknown): Json | null {
  if (Array.isArray(node)) {
    for (const item of node) {
      const hit = findProduct(item);
      if (hit) return hit;
    }
    return null;
  }
  if (!node || typeof node !== "object") return null;
  const obj = node as Json;
  if ([obj["@type"]].flat().some((t) => t === "Product" || t === "ProductGroup")) return obj;
  return findProduct(obj["@graph"] ?? obj.mainEntity ?? null);
}

export function parseProductPage(html: string): FetchedProduct | null {
  let ld: Json = {};
  for (const [, body] of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const hit = findProduct(JSON.parse(body));
      if (hit) {
        ld = hit;
        break;
      }
    } catch {
      // A broken JSON-LD block: try the next one.
    }
  }

  const meta: Record<string, string> = {};
  for (const [tag] of html.matchAll(/<meta\s[^>]*>/gi)) {
    const key = /(?:property|name|itemprop)=["']([^"']+)["']/i.exec(tag)?.[1]?.toLowerCase();
    const content = /content=(?:"([^"]*)"|'([^']*)')/i.exec(tag);
    if (key && content) meta[key] ??= text(content[1] ?? content[2]);
  }

  const first = (pattern: RegExp) => text(pattern.exec(html)?.[1]);
  const offer = [[ld.offers].flat()[0]?.offers ?? ld.offers].flat()[0] ?? {};

  const title = text(ld.name, 200) || first(/id="productTitle"[^>]*>([\s\S]*?)<\/span>/i).slice(0, 200) || (meta["og:title"] ?? "").slice(0, 200);
  if (!title || /robot check|access denied|captcha|just a moment|^(amazon\.com|walmart|target|ebay)$/i.test(title)) return null;

  const bullets = /id="feature-bullets"[\s\S]*?<ul[^>]*>([\s\S]*?)<\/ul>/i.exec(html)?.[1] ?? "";
  const ldImage = [ld.image].flat()[0];
  const image =
    text(typeof ldImage === "string" ? ldImage : ldImage?.url ?? ldImage?.contentUrl) ||
    first(/data-old-hires="(https:[^"]+)"/i) ||
    first(/id="landingImage"[^>]*\ssrc="(https:[^"]+)"/i) ||
    meta["og:image"] ||
    "";

  const rating = number(ld.aggregateRating?.ratingValue) ?? number(/([\d.]+) out of 5 stars/i.exec(html)?.[1]);
  const price =
    number(offer.price ?? offer.lowPrice ?? offer.priceSpecification?.price) ??
    number(meta["product:price:amount"] ?? meta["og:price:amount"] ?? meta["price"]) ??
    number(/id="corePrice[\s\S]{0,2000}?class="a-offscreen">\s*\$([\d,.]+)/i.exec(html)?.[1]);

  return {
    title,
    description: text(ld.description, 2000) || (meta["og:description"] ?? meta["description"] ?? "").slice(0, 2000),
    highlights: [...bullets.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)].map((m) => text(m[1], 300)).filter(Boolean).slice(0, 8),
    brand: text(typeof ld.brand === "string" ? ld.brand : ld.brand?.name, 60) || (meta["product:brand"] ?? "").slice(0, 60),
    image_url: image.startsWith("https://") && image.length <= 1000 ? image : "",
    price: price && price > 0 ? price : null,
    rating: rating && rating <= 5 ? Math.round(rating * 10) / 10 : null,
    review_count: number(ld.aggregateRating?.reviewCount ?? ld.aggregateRating?.ratingCount),
    stock: /outofstock|soldout/i.test(String(offer.availability ?? "")) ? "out_of_stock" : "in_stock",
  };
}
