import { createHash } from "node:crypto";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { parseProductPage, retailerOf } from "../supabase/functions/_shared/product-page";

type Handler = (req: Request) => Promise<Response>;
let images: Handler;
let fetchProduct: Handler;
const secrets: Record<string, string> = {
  SUPABASE_URL: "https://db.test",
  CLOUDINARY_CLOUD_NAME: "cloud",
  CLOUDINARY_API_KEY: "123",
  CLOUDINARY_API_SECRET: "top-secret",
};

beforeAll(async () => {
  let last!: Handler;
  vi.stubGlobal("Deno", { env: { get: (k: string) => secrets[k] }, serve: (h: Handler) => (last = h) });
  await import("../supabase/functions/admin-images/index");
  images = last;
  await import("../supabase/functions/fetch-product/index");
  fetchProduct = last;
});

function network(admin: boolean, others: (url: string) => Response = () => new Response("", { status: 404 })) {
  const mock = vi.fn(async (input: string | URL | Request, _init?: RequestInit) => {
    const url = String(input);
    return url.endsWith("/rpc/is_admin") ? Response.json(admin) : others(url);
  });
  vi.stubGlobal("fetch", mock);
  return mock;
}
afterEach(() => vi.stubGlobal("fetch", undefined));
const call = (h: Handler, body: object, auth = "Bearer token") =>
  h(new Request("https://fn.test", { method: "POST", headers: auth ? { Authorization: auth } : {}, body: JSON.stringify(body) }));

describe("admin-images", () => {
  it("refuses guests and normal users", async () => {
    network(false);
    expect((await call(images, { action: "sign" }, "")).status).toBe(401);
    expect((await call(images, { action: "sign" })).status).toBe(403);
  });
  it("signs exactly the fields it returns and never returns the secret", async () => {
    network(true);
    const res = await call(images, { action: "sign" });
    const raw = await res.text();
    expect(raw).not.toContain("top-secret");
    const { signature, api_key: _key, ...signed } = JSON.parse(raw).fields;
    const text = Object.keys(signed).sort().map((k) => `${k}=${signed[k]}`).join("&");
    expect(signature).toBe(createHash("sha1").update(text + "top-secret").digest("hex"));
    expect(signed.transformation).toContain("w_1600");
  });
  it("deletes only unused DealGlovia images", async () => {
    const id = "dealglovia/products/abc";
    network(true, () => Response.json([{ id: 1 }]));
    expect((await call(images, { action: "delete", public_id: id })).status).toBe(409);
    expect((await call(images, { action: "delete", public_id: "other/file" })).status).toBe(400);
    const mock = network(true, (u) => Response.json(u.includes("destroy") ? { result: "ok" } : []));
    expect((await call(images, { action: "delete", public_id: id })).status).toBe(200);
    expect(mock.mock.calls.some(([u]) => String(u).endsWith("/image/destroy"))).toBe(true);
  });
  it("hides configuration problems from the user", async () => {
    network(true);
    const saved = secrets.CLOUDINARY_API_SECRET;
    delete secrets.CLOUDINARY_API_SECRET;
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await call(images, { action: "sign" });
    expect(res.status).toBe(500);
    expect(await res.text()).not.toContain("CLOUDINARY");
    log.mockRestore();
    secrets.CLOUDINARY_API_SECRET = saved;
  });
});

describe("fetch-product", () => {
  it("only opens known retailers over https", () => {
    expect(retailerOf("https://www.amazon.com/dp/1")).toBe("Amazon");
    for (const bad of ["http://www.amazon.com/", "https://amazon.com.evil.io/", "https://evilamazon.com/", "https://127.0.0.1/", "https://user@amazon.com/", "https://amazon.com:8443/", "file:///etc/passwd", "x"])
      expect(retailerOf(bad), bad).toBeNull();
  });
  it("does not follow a redirect to another site", async () => {
    const mock = network(true, () => new Response(null, { status: 302, headers: { location: "http://169.254.169.254/latest" } }));
    expect((await call(fetchProduct, { url: "https://amzn.to/x" })).status).toBe(400);
    expect(mock.mock.calls.some(([u]) => String(u).includes("169.254"))).toBe(false);
  });
  it("fills the fields from a product page", async () => {
    const ld = { "@graph": [{ "@type": "Product", name: "GoPro &amp; Co", brand: { name: "GoPro" }, image: ["https://i.test/a.jpg"], offers: { price: "349.99", availability: "http://schema.org/InStock" }, aggregateRating: { ratingValue: "4.63", reviewCount: "1,204" } }] };
    network(true, () => new Response(`<script type="application/ld+json">${JSON.stringify(ld)}</script>`));
    const res = await call(fetchProduct, { url: "https://www.bestbuy.com/site/1" });
    expect(await res.json()).toMatchObject({ retailer: "Best Buy", title: "GoPro & Co", brand: "GoPro", price: 349.99, rating: 4.6, review_count: 1204, stock: "in_stock" });
  });
  it("reads an Amazon-style page and rejects a robot check", () => {
    const page = `<span id="productTitle"> Echo Dot </span><div id="corePrice_feature_div"><span class="a-offscreen">$1,049.99</span></div>
      <div id="feature-bullets"><ul><li><span>Great sound</span></li></ul></div><img data-old-hires="https://m.media-amazon.com/x.jpg">`;
    expect(parseProductPage(page)).toMatchObject({ title: "Echo Dot", price: 1049.99, highlights: ["Great sound"], image_url: "https://m.media-amazon.com/x.jpg" });
    expect(parseProductPage(`<meta property="og:title" content="Robot Check">`)).toBeNull();
  });
});
