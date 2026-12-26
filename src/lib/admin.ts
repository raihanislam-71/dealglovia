import { callFunction, requireSupabase } from "./supabase";
import type { Brand, Category, Product, ProductPicture, Stock } from "./types";

export const MAX_IMAGES = 5;

/** A picture in the form. `file` is set while it waits to be uploaded; `url` is then only a local preview. */
export interface ImageInput extends ProductPicture {
  file?: File;
}

export interface OfferInput {
  retailer: string;
  price: string;
  shipping: string;
  stock: Stock;
  delivery: string;
  affiliate_url: string;
}

export interface ProductInput {
  id: string | null;
  title: string;
  description: string;
  highlights: string;
  category_id: string;
  subcategory_id: string;
  brand_id: string;
  images: ImageInput[];
  rating: string;
  review_count: string;
  list_price: string;
  offers: OfferInput[];
  section_ids: string[];
  prices_checked: boolean;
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
  stock: Stock;
  retailer: string;
}

export const emptyOffer = (): OfferInput => ({ retailer: "", price: "", shipping: "", stock: "in_stock", delivery: "", affiliate_url: "" });

export const emptyProduct = (): ProductInput => ({
  id: null, title: "", description: "", highlights: "", category_id: "", subcategory_id: "", brand_id: "",
  images: [], rating: "", review_count: "", list_price: "",
  offers: [emptyOffer()], section_ids: [], prices_checked: false,
});

const str = (n: number | null) => (n === null ? "" : String(n));

export function toInput(p: Product): ProductInput {
  return {
    id: p.id,
    title: p.title,
    description: p.description,
    highlights: p.highlights.join("\n"),
    category_id: p.category_id,
    subcategory_id: p.subcategory_id ?? "",
    brand_id: p.brand_id ?? "",
    images: p.images.map(({ url, public_id }) => ({ url, public_id })),
    rating: str(p.rating),
    review_count: p.review_count ? String(p.review_count) : "",
    list_price: str(p.list_price),
    offers: p.offers.map((o) => ({ retailer: o.retailer, price: String(o.price), shipping: o.shipping ? String(o.shipping) : "", stock: o.stock, delivery: o.delivery, affiliate_url: o.affiliate_url })),
    section_ids: p.sections.map((s) => s.section_id),
    prices_checked: false,
  };
}

export const isHttps = (value: string) => {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
};

/** Early, readable messages. The database enforces the same rules again. */
export function validate(p: ProductInput, publish: boolean): Record<string, string> {
  const errors: Record<string, string> = {};
  if (p.title.trim().length < 2) errors.title = "Title is required";
  if (!p.category_id) errors.category_id = "Choose a category";
  if (publish && p.images.length === 0) errors.images = "Add at least one picture before publishing";
  if (p.rating && !(Number(p.rating) >= 0 && Number(p.rating) <= 5)) errors.rating = "0 to 5";
  if (p.review_count && !/^\d+$/.test(p.review_count)) errors.review_count = "Whole number";
  if (p.list_price && !(Number(p.list_price) > 0)) errors.list_price = "Not a valid price";
  if (publish && p.offers.length === 0) errors.offers = "Add at least one retailer offer before publishing";
  const seen = new Set<string>();
  p.offers.forEach((o, i) => {
    const name = o.retailer.trim().toLowerCase();
    if (!name) errors[`retailer-${i}`] = "Retailer is required";
    else if (seen.has(name)) errors[`retailer-${i}`] = "Already in the list";
    seen.add(name);
    if (!(Number(o.price) > 0)) errors[`price-${i}`] = "Price is required";
    if (o.shipping && !(Number(o.shipping) >= 0)) errors[`shipping-${i}`] = "Not valid";
    if (!o.affiliate_url.trim()) errors[`affiliate_url-${i}`] = "Retailer link is required";
    else if (!isHttps(o.affiliate_url.trim())) errors[`affiliate_url-${i}`] = "Must start with https://";
  });
  return errors;
}

export function adminError(error: unknown): string {
  const { code, message = "" } = (error ?? {}) as { code?: string; message?: string };
  if (code === "42501" || code === "PGRST301") return "Admin access required. Please sign in again with your admin Gmail.";
  if (code === "23505") return "This name is already used.";
  if (code === "23503") return "It is still used by products. Move or delete those products first.";
  if (/violates|invalid input|numeric field overflow/i.test(message)) return "Some fields are not valid. Please check them and try again.";
  return message || "Something went wrong. Please try again.";
}

/** Says whether the picture or the Cloudinary setup is the problem. */
function uploadError(status: number): string {
  if (status === 401) return "Cloudinary refused the upload: CLOUDINARY_API_SECRET does not match the API key. Correct it in Supabase → Edge Functions → Secrets. Your picture is fine.";
  if (status === 403) return "Cloudinary refused the upload: this API key is not allowed to upload pictures.";
  if (status === 420 || status === 429) return "The Cloudinary upload limit is reached. Please try again later.";
  if (status >= 500) return "Cloudinary is not responding right now. Please try again.";
  return "This picture could not be uploaded. Use a JPG, PNG, WebP or AVIF file under 10 MB.";
}

async function uploadImage(file: File): Promise<ProductPicture & { public_id: string }> {
  const { url, fields } = await callFunction<{ url: string; fields: Record<string, string> }>("admin-images", { action: "sign" });
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.append(key, value);
  form.append("file", file);
  const res = await fetch(url, { method: "POST", body: form });
  if (!res.ok) throw new Error(uploadError(res.status));
  const { secure_url, public_id } = (await res.json()) as { secure_url: string; public_id: string };
  return { url: secure_url, public_id };
}

/** The function refuses to delete an image that a product still uses. */
async function deleteImage(publicId: string): Promise<boolean> {
  try {
    await callFunction("admin-images", { action: "delete", public_id: publicId });
    return true;
  } catch {
    return false;
  }
}

async function deleteImages(pictures: ProductPicture[]): Promise<boolean> {
  const results = await Promise.all(pictures.flatMap((p) => (p.public_id ? [deleteImage(p.public_id)] : [])));
  return results.every(Boolean);
}

/**
 * Uploads only when saving, so a cancelled form leaves nothing in Cloudinary.
 * After a save, files the product no longer uses are removed; after a failed save, the new ones.
 */
export async function saveProduct(input: ProductInput, status: Product["status"], before: ProductPicture[]) {
  const uploaded: string[] = [];
  try {
    const images: ProductPicture[] = [];
    for (const { file, url, public_id } of input.images) {
      const picture = file ? await uploadImage(file) : { url, public_id };
      if (file) uploaded.push(picture.public_id!);
      images.push(picture);
    }
    const { error } = await requireSupabase().rpc("save_product", { payload: toPayload(input, status, images) });
    if (error) throw error;
    return { imageCleaned: await deleteImages(before.filter((old) => !images.some((i) => i.public_id === old.public_id))) };
  } catch (error) {
    await Promise.all(uploaded.map(deleteImage));
    throw error;
  }
}

function toPayload(input: ProductInput, status: Product["status"], images: ProductPicture[]) {
  return {
    ...input,
    images,
    status,
    highlights: input.highlights.split("\n").map((h) => h.trim()).filter(Boolean),
    offers: input.offers.map((o) => ({ ...o, retailer: o.retailer.trim(), affiliate_url: o.affiliate_url.trim(), price: Number(o.price), shipping: Number(o.shipping || 0) })),
  };
}

export async function deleteProduct(product: Product) {
  const { data, error } = await requireSupabase().from("products").delete().eq("id", product.id).select("id");
  if (error) throw error;
  if (!data.length) throw new Error("This product was already deleted, or your admin session has ended.");
  return { imageCleaned: await deleteImages(product.images) };
}

export const fetchDetails = (url: string) => callFunction<FetchedProduct>("fetch-product", { url });

const slugify = (name: string) => name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "item";

/** The page address must be unique, but two categories may share a name ("Running" in Sneakers and on its own). */
export function freeSlug(name: string, taken: { slug: string }[], parent?: { slug: string }): string {
  const used = new Set(taken.map((t) => t.slug));
  let slug = slugify(name);
  if (parent && used.has(slug)) slug = `${parent.slug}-${slug}`;
  let free = slug;
  for (let n = 2; used.has(free); n++) free = `${slug}-${n}`;
  return free;
}

function refuseDuplicate(name: string, list: { name: string }[]) {
  if (list.some((i) => i.name.trim().toLowerCase() === name.trim().toLowerCase())) throw new Error(`"${name.trim()}" is already in the list.`);
}

/** Returns the id of the new category. */
export async function addCategory(name: string, all: Category[], parent?: Category): Promise<string> {
  const siblings = all.filter((c) => c.parent_id === (parent?.id ?? null));
  refuseDuplicate(name, siblings);
  const sort_order = Math.max(0, ...siblings.map((c) => c.sort_order)) + 1;
  const { data, error } = await requireSupabase()
    .from("categories")
    .insert({ name: name.trim(), slug: freeSlug(name, all, parent), parent_id: parent?.id ?? null, sort_order })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

/** Returns the id of the new brand. */
export async function addBrand(name: string, all: Brand[]): Promise<string> {
  refuseDuplicate(name, all);
  const { data, error } = await requireSupabase().from("brands").insert({ name: name.trim(), slug: freeSlug(name, all) }).select("id").single();
  if (error) throw error;
  return data.id as string;
}

export async function renameItem(table: "categories" | "brands", id: string, name: string) {
  const { error } = await requireSupabase().from(table).update({ name: name.trim() }).eq("id", id);
  if (error) throw error;
}

export async function deleteItem(table: "categories" | "brands", id: string) {
  const { error } = await requireSupabase().from(table).delete().eq("id", id);
  if (error) throw error;
}
