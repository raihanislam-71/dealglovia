import { requireSupabase } from "./supabase";
import type { Brand, CatalogData, Category, Offer, Product, Section } from "./types";

const PAGE = 1000; // Supabase returns at most 1000 rows per request.

export function sortOffers(offers: Offer[]): Offer[] {
  return [...offers].sort(
    (a, b) => Number(a.stock === "out_of_stock") - Number(b.stock === "out_of_stock") || a.total - b.total,
  );
}

/** Loads the catalog. Drafts are included only for the admin panel (and RLS allows them only there). */
export async function fetchCatalog({ drafts = false } = {}): Promise<CatalogData> {
  const db = requireSupabase();
  const [categories, brands, sections] = await Promise.all([
    db.from("categories").select("id,parent_id,slug,name,icon,image_url,sort_order").order("sort_order").order("name"),
    db.from("brands").select("id,slug,name").order("name"),
    db.from("home_sections").select("*").order("sort_order"),
  ]);
  for (const result of [categories, brands, sections]) if (result.error) throw result.error;

  const products: Product[] = [];
  for (let from = 0; ; from += PAGE) {
    let query = db
      .from("products")
      .select("*,images:product_images(url,public_id,position),offers:retailer_offers(*),sections:product_sections(section_id,position)")
      .order(drafts ? "created_at" : "published_at", { ascending: false })
      .order("id")
      .order("position", { referencedTable: "images" })
      .range(from, from + PAGE - 1);
    if (!drafts) query = query.eq("status", "published");
    const { data, error } = await query;
    if (error) throw error;
    products.push(...(data as Product[]).map((p) => ({ ...p, offers: sortOffers(p.offers) })));
    if (data.length < PAGE) break;
  }
  return {
    categories: categories.data as Category[],
    brands: brands.data as Brand[],
    sections: sections.data as Section[],
    products,
  };
}
