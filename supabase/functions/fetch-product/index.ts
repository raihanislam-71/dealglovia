import { adminHandler, PublicError } from "../_shared/http.ts";
import { parseProductPage, retailerOf } from "../_shared/product-page.ts";

declare const Deno: { serve(handler: (req: Request) => Promise<Response>): void };

const MAX_BYTES = 4_000_000;
const FAILED = "We couldn't fetch this link. Check the link or fill in the details manually.";

/** Opens known retailer sites only, and re-checks the address after every redirect. */
async function download(link: string): Promise<{ html: string; retailer: string }> {
  const signal = AbortSignal.timeout(12_000);
  let url = link;
  for (let hop = 0; hop < 6; hop++) {
    const retailer = retailerOf(url);
    if (!retailer) throw new PublicError(400, "Use a product link from Amazon, eBay, Walmart, Best Buy, Target, B&H Photo or Newegg.");
    const res = await fetch(url, {
      redirect: "manual",
      signal,
      headers: { Accept: "text/html", "Accept-Language": "en-US,en;q=0.9", "User-Agent": "Mozilla/5.0 (compatible; DealGloviaBot/1.0)" },
    });
    const location = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && location) {
      await res.body?.cancel();
      url = new URL(location, url).href;
      continue;
    }
    if (!res.ok || !res.body) throw new PublicError(422, FAILED);

    const decoder = new TextDecoder();
    let html = "";
    let size = 0;
    const reader = res.body.getReader();
    while (size < MAX_BYTES) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      html += decoder.decode(value, { stream: true });
    }
    await reader.cancel();
    return { html, retailer };
  }
  throw new PublicError(422, FAILED);
}

Deno.serve(adminHandler(async (body) => {
  const link = typeof body.url === "string" ? body.url.trim() : "";
  if (!link || link.length > 2000) throw new PublicError(400, "Paste a product link first.");
  let page;
  try {
    page = await download(link);
  } catch (error) {
    if (error instanceof PublicError) throw error;
    throw new PublicError(422, FAILED);
  }
  const product = parseProductPage(page.html);
  if (!product) throw new PublicError(422, FAILED);
  return { ...product, retailer: page.retailer };
}));
