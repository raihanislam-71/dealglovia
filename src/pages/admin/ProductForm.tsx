import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Icon } from "../../components/Icon";
import { Empty } from "../../components/ui";
import { useToast } from "../../context/Toast";
import { addBrand, adminError, emptyOffer, emptyProduct, fetchDetails, isHttps, MAX_IMAGES, saveProduct, toInput, validate, type ImageInput, type OfferInput, type ProductInput } from "../../lib/admin";
import { imageUrl, money } from "../../lib/product";
import type { Product, Stock } from "../../lib/types";
import { useAdmin } from "./Admin";
import { DeleteProduct } from "./DeleteProduct";

const MAX_IMAGE = 10 * 1024 * 1024;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];
const RETAILERS = ["Amazon", "Walmart", "Best Buy", "Target", "eBay", "B&H Photo", "Newegg"];

function Labelled({ label, error, className = "", children }: { label: string; error?: string; className?: string; children: ReactNode }) {
  return (
    <div className={`flex flex-col gap-1 min-w-0 ${className}`}>
      <label className="flex flex-col gap-1 font-label text-label-md">{label}{children}</label>
      {error && <span className="font-label text-error text-label-sm" role="alert">{error}</span>}
    </div>
  );
}

/** Add product (A03 → A04) and Edit product (A06) share this form. */
export function ProductForm() {
  const { id } = useParams();
  const { data } = useAdmin();
  const product = id ? data.products.find((p) => p.id === id) : undefined;
  if (id && !product) return <Empty title="This product does not exist any more"><Link to="/admin/products" className="btn-primary">Back to products</Link></Empty>;
  return <Editor key={id} product={product} />;
}

function Editor({ product }: { product?: Product }) {
  const { data, refresh } = useAdmin();
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState<ProductInput>(() => (product ? toInput(product) : emptyProduct()));
  const [open, setOpen] = useState(Boolean(product));
  const [link, setLink] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<Product["status"] | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [newBrand, setNewBrand] = useState("");

  // Local previews are released when the form closes.
  const previews = useRef<string[]>([]);
  useEffect(() => () => previews.current.forEach((url) => URL.revokeObjectURL(url)), []);

  const set = (patch: Partial<ProductInput>) => setForm((f) => ({ ...f, ...patch }));
  const bind = (key: "title" | "description" | "highlights" | "rating" | "review_count" | "list_price") => ({
    value: form[key],
    onChange: (e: { target: { value: string } }) => set({ [key]: e.target.value }),
    className: "field font-body !px-3 !py-2",
    "aria-invalid": Boolean(errors[key]),
  });
  const setOffer = (i: number, patch: Partial<OfferInput>) => set({ offers: form.offers.map((o, j) => (j === i ? { ...o, ...patch } : o)) });

  const totals = form.offers.map((o) => (Number(o.price) > 0 ? Number(o.price) + Number(o.shipping || 0) : null));
  const buyable = totals.filter((t, i): t is number => t !== null && form.offers[i].stock !== "out_of_stock");
  const lowest = buyable.length ? Math.min(...buyable) : null;

  const pickFiles = (picked: File[]) => {
    const added: ImageInput[] = [];
    for (const file of picked) {
      if (!IMAGE_TYPES.includes(file.type)) toast("Use a JPG, PNG, WebP or AVIF image.", "error");
      else if (file.size > MAX_IMAGE) toast("The image is larger than 10 MB.", "error");
      else if (form.images.length + added.length >= MAX_IMAGES) toast(`A product can have at most ${MAX_IMAGES} pictures.`, "error");
      else {
        const url = URL.createObjectURL(file);
        previews.current.push(url);
        added.push({ file, url, public_id: null });
      }
    }
    set({ images: [...form.images, ...added] });
  };

  /** Moves the pasted link into the picture list. Returns null when the link cannot be used. */
  const addLink = (): ImageInput[] | null => {
    const url = link.trim();
    if (!url) return form.images;
    const problem = !isHttps(url) ? "The image link must start with https://"
      : form.images.some((i) => i.url === url) ? "This picture is already added"
      : form.images.length >= MAX_IMAGES ? `A product can have at most ${MAX_IMAGES} pictures` : "";
    setErrors((e) => ({ ...e, link: problem }));
    if (problem) return null;
    const images = [...form.images, { url, public_id: null }];
    set({ images });
    setLink("");
    return images;
  };

  const createBrand = async (name: string) => {
    const brand_id = await addBrand(name, data.brands);
    await refresh();
    set({ brand_id });
    setNewBrand("");
  };

  const save = async (status: Product["status"]) => {
    const images = addLink();
    if (!images) return toast("Please fix the marked fields.", "error");
    const input = { ...form, images };
    const found = validate(input, status === "published");
    setErrors(found);
    if (Object.keys(found).length) return toast("Please fix the marked fields.", "error");
    setSaving(status);
    try {
      const { imageCleaned } = await saveProduct(input, status, product?.images ?? []);
      await refresh();
      if (!imageCleaned) toast("Saved, but an old image could not be removed from Cloudinary.", "error");
      else toast(status === "draft" ? "Draft saved" : product?.status === "published" ? "Changes saved" : "Product published");
      navigate("/admin/products");
    } catch (error) {
      toast(adminError(error), "error");
      setSaving(null);
    }
  };

  const main = form.images[0];
  const subs = data.categories.filter((c) => c.parent_id === form.category_id);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-headline text-headline-md">{product ? "Edit product" : "Add product"}</h1>
        {product && <button type="button" className="btn-danger" onClick={() => setDeleting(true)}>Delete product</button>}
      </div>

      {!product && (
        <LinkFetcher
          onManual={() => setOpen(true)}
          onFetched={(url, d) => {
            const brand = data.brands.find((b) => b.name.toLowerCase() === d.brand.toLowerCase());
            setNewBrand(brand ? "" : d.brand);
            set({
              title: d.title, description: d.description, highlights: d.highlights.join("\n"), brand_id: brand?.id ?? "",
              images: d.image_url ? [{ url: d.image_url, public_id: null }] : [], rating: d.rating === null ? "" : String(d.rating), review_count: d.review_count === null ? "" : String(d.review_count),
              offers: [{ ...emptyOffer(), retailer: d.retailer, price: d.price === null ? "" : String(d.price), stock: d.stock, affiliate_url: url }],
            });
            setOpen(true);
            toast("Details filled in — please review them before publishing");
          }}
        />
      )}

      {open && (
        <form noValidate onSubmit={(e) => { e.preventDefault(); void save(product?.status ?? "draft"); }} className="flex flex-col gap-4">
          <section className="card p-4 sm:p-5 grid grid-cols-1 md:grid-cols-12 gap-5">
            <div className="md:col-span-4 flex flex-col gap-3">
              <div className="picture-tile bg-light-surface rounded-lg border border-light-outline-variant h-48 p-3 flex items-center justify-center">
                {main ? <img src={imageUrl(main.url, 500)} alt="Main picture preview" className="max-w-full max-h-full picture" /> : <Icon name="image" className="text-[48px] text-light-outline/60" />}
              </div>
              {form.images.length > 0 && (
                <ul className="grid grid-cols-3 gap-2">
                  {form.images.map((image, i) => (
                    <li key={image.url} className="flex flex-col gap-1 font-label text-label-sm">
                      <div className={`relative aspect-square rounded-lg picture-tile bg-light-surface border-2 p-1 ${i === 0 ? "border-light-primary" : "border-light-outline-variant"}`}>
                        <img src={imageUrl(image.url, 200)} alt={`Picture ${i + 1}`} className="w-full h-full picture" />
                        <button type="button" aria-label={`Remove picture ${i + 1}`} onClick={() => set({ images: form.images.filter((_, j) => j !== i) })} className="absolute -top-2 -right-2 w-7 h-7 rounded-full bg-light-surface-bright border border-light-outline-variant text-error flex items-center justify-center hover:border-error"><Icon name="close" className="text-[16px]" /></button>
                      </div>
                      {i === 0 ? <span className="text-center text-light-primary">Main</span> : <button type="button" onClick={() => set({ images: [image, ...form.images.filter((_, j) => j !== i)] })} className="text-light-on-surface-variant hover:text-light-primary hover:underline">Make main</button>}
                    </li>
                  ))}
                </ul>
              )}
              <p className="font-label text-label-sm text-light-on-surface-variant">{form.images.length} of {MAX_IMAGES} pictures. At least 1 is needed to publish. New files are compressed and uploaded when you save.</p>
              {errors.images && !form.images.length && <p role="alert" className="font-label text-error text-label-sm">{errors.images}</p>}
              {form.images.length < MAX_IMAGES && (
                <>
                  <label className="btn-outline cursor-pointer focus-within:border-light-primary self-start">
                    <Icon name="upload" className="text-[18px]" />Upload pictures
                    <input type="file" multiple accept={IMAGE_TYPES.join(",")} className="sr-only" onChange={(e) => { pickFiles([...(e.target.files ?? [])]); e.target.value = ""; }} />
                  </label>
                  <div className="flex items-end gap-2">
                    <Labelled label="…or paste an image link" error={errors.link} className="flex-1">
                      <input type="url" placeholder="https://…" value={link} onChange={(e) => setLink(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addLink(); } }} className="field font-body !px-3 !py-2" />
                    </Labelled>
                    <button type="button" className="btn-outline self-start mt-[22px]" onClick={addLink}>Add</button>
                  </div>
                </>
              )}
            </div>
            <div className="md:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-3 content-start">
              <Labelled label="Title" error={errors.title} className="sm:col-span-3"><input maxLength={200} {...bind("title")} /></Labelled>
              <Labelled label="Category" error={errors.category_id}>
                <select value={form.category_id} onChange={(e) => set({ category_id: e.target.value, subcategory_id: "" })} className="field font-body !px-3 !py-2">
                  <option value="">Choose…</option>
                  {data.categories.filter((c) => !c.parent_id).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </Labelled>
              <Labelled label="Subcategory">
                <select value={form.subcategory_id} disabled={!subs.length} onChange={(e) => set({ subcategory_id: e.target.value })} className="field font-body !px-3 !py-2 disabled:opacity-60">
                  <option value="">None</option>
                  {subs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </Labelled>
              <Labelled label="Brand">
                <select value={form.brand_id} onChange={(e) => set({ brand_id: e.target.value })} className="field font-body !px-3 !py-2">
                  <option value="">None</option>
                  {data.brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </Labelled>
              {newBrand && !form.brand_id && <button type="button" onClick={() => createBrand(newBrand).catch((e) => toast(adminError(e), "error"))} className="btn-outline sm:col-span-3 justify-self-start">+ Add new brand "{newBrand}"</button>}
              <Labelled label="Description" className="sm:col-span-3"><textarea rows={3} maxLength={5000} {...bind("description")} /></Labelled>
              <Labelled label="Highlights (one per line)" className="sm:col-span-3"><textarea rows={3} {...bind("highlights")} /></Labelled>
              <Labelled label="Rating (0–5)" error={errors.rating}><input inputMode="decimal" {...bind("rating")} /></Labelled>
              <Labelled label="Number of reviews" error={errors.review_count}><input inputMode="numeric" {...bind("review_count")} /></Labelled>
              <Labelled label="List price ($)" error={errors.list_price}><input inputMode="decimal" placeholder="For the -% badge" {...bind("list_price")} /></Labelled>
            </div>
          </section>

          <section className="card p-4 sm:p-5 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-headline text-title-md">Retailer offers (total auto-calculated)</h2>
              <button type="button" className="btn-outline" onClick={() => set({ offers: [...form.offers, emptyOffer()] })}>+ Add another retailer offer</button>
            </div>
            {errors.offers && <p role="alert" className="text-error text-body-md">{errors.offers}</p>}
            <datalist id="retailers">{RETAILERS.map((r) => <option key={r} value={r} />)}</datalist>
            {form.offers.map((o, i) => (
              <fieldset key={i} className="rounded-lg border border-light-outline-variant bg-light-surface/50 p-3 grid grid-cols-2 md:grid-cols-12 gap-3 items-start">
                <legend className="sr-only">Offer {i + 1}</legend>
                <Labelled label="Retailer" error={errors[`retailer-${i}`]} className="md:col-span-3"><input list="retailers" maxLength={60} value={o.retailer} onChange={(e) => setOffer(i, { retailer: e.target.value })} className="field font-body !px-3 !py-2" /></Labelled>
                <Labelled label="Price ($)" error={errors[`price-${i}`]} className="md:col-span-2"><input inputMode="decimal" value={o.price} onChange={(e) => setOffer(i, { price: e.target.value })} className="field font-body !px-3 !py-2" /></Labelled>
                <Labelled label="Shipping ($)" error={errors[`shipping-${i}`]} className="md:col-span-2"><input inputMode="decimal" placeholder="0 = free" value={o.shipping} onChange={(e) => setOffer(i, { shipping: e.target.value })} className="field font-body !px-3 !py-2" /></Labelled>
                <Labelled label="Stock" className="md:col-span-2">
                  <select value={o.stock} onChange={(e) => setOffer(i, { stock: e.target.value as Stock })} className="field font-body !pl-3 !pr-8 !py-2"><option value="in_stock">In stock</option><option value="low_stock">Low stock</option><option value="out_of_stock">Out of stock</option></select>
                </Labelled>
                <Labelled label="Delivery" className="md:col-span-3"><input maxLength={60} placeholder="2-3 days" value={o.delivery} onChange={(e) => setOffer(i, { delivery: e.target.value })} className="field font-body !px-3 !py-2" /></Labelled>
                <Labelled label="Retailer link (your affiliate link)" error={errors[`affiliate_url-${i}`]} className="col-span-2 md:col-span-8"><input type="url" placeholder="https://…" value={o.affiliate_url} onChange={(e) => setOffer(i, { affiliate_url: e.target.value })} className="field font-body !px-3 !py-2" /></Labelled>
                <div className="col-span-2 md:col-span-4 flex items-end justify-between gap-2 self-stretch">
                  <div className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-light-on-surface-variant">Total</span>
                    <span className="flex items-center gap-2 h-9">
                      <span className={`font-headline text-title-md tabular-nums ${totals[i] !== null && totals[i] === lowest ? "text-success" : ""}`}>{totals[i] === null || Number.isNaN(totals[i]) ? "—" : money(totals[i]!)}</span>
                      {totals[i] !== null && totals[i] === lowest && o.stock !== "out_of_stock" && <span className="px-2 py-0.5 rounded-full bg-light-primary text-light-on-primary text-[11px] font-label whitespace-nowrap">Best deal</span>}
                    </span>
                  </div>
                  <button type="button" aria-label={`Remove offer ${i + 1}`} onClick={() => set({ offers: form.offers.filter((_, j) => j !== i) })} className="btn-danger !px-2"><Icon name="delete" className="text-[18px]" /></button>
                </div>
              </fieldset>
            ))}
            {product && (
              <label className="flex items-center gap-2 text-body-md cursor-pointer">
                <input type="checkbox" checked={form.prices_checked} onChange={(e) => set({ prices_checked: e.target.checked })} className="w-4 h-4 rounded-[4px] text-teal-green focus:ring-teal-green" />
                I checked all these prices just now (updates "Last checked" on the website)
              </label>
            )}
          </section>

          <section className="card p-4 sm:p-5 flex flex-col gap-3">
            <h2 className="font-headline text-title-md">Home sections</h2>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 text-body-md">
              <label className="flex items-center gap-2 opacity-70"><input type="checkbox" checked disabled className="w-4 h-4 rounded-[4px] text-teal-green" />Newly Added (auto)</label>
              {data.sections.map((s) => (
                <label key={s.id} className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={form.section_ids.includes(s.id)} onChange={(e) => set({ section_ids: e.target.checked ? [...form.section_ids, s.id] : form.section_ids.filter((x) => x !== s.id) })} className="w-4 h-4 rounded-[4px] text-teal-green focus:ring-teal-green" />
                  {s.title}
                </label>
              ))}
            </div>
            {data.sections.map((s) => {
              if (!form.section_ids.includes(s.id)) return null;
              if (s.max_price !== null && lowest !== null && lowest >= s.max_price) return <p key={s.id} className="text-warning text-body-md">"{s.title}" shows this product only while its best total is under {money(s.max_price)}.</p>;
              if (s.badge_type === "discount" && !(lowest !== null && Number(form.list_price) > lowest)) return <p key={s.id} className="text-warning text-body-md">"{s.title}" shows this product only when the list price is higher than the best total.</p>;
              return null;
            })}
          </section>

          <div className="flex flex-wrap items-center justify-end gap-2 sticky bottom-0 bg-light-surface/95 py-3">
            <Link to="/admin/products" className="btn-outline !py-2.5">Cancel</Link>
            <button type="button" disabled={saving !== null} onClick={() => save("draft")} className="btn-outline !py-2.5">{saving === "draft" ? "Saving…" : product?.status === "published" ? "Unpublish (save as draft)" : "Save draft"}</button>
            <button type="button" disabled={saving !== null} onClick={() => save("published")} className="btn-primary">{saving === "published" ? "Saving…" : product?.status === "published" ? "Save changes" : "Publish product"}</button>
          </div>
        </form>
      )}
      {deleting && product && <DeleteProduct product={product} onClose={() => setDeleting(false)} onDeleted={() => navigate("/admin/products")} />}
    </div>
  );
}

function LinkFetcher({ onFetched, onManual }: { onFetched: (url: string, data: Awaited<ReturnType<typeof fetchDetails>>) => void; onManual: () => void }) {
  const [url, setUrl] = useState("");
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");
  const [message, setMessage] = useState("");
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setState("loading");
    try {
      onFetched(url.trim(), await fetchDetails(url.trim()));
      setState("idle");
    } catch (error) {
      setMessage(adminError(error));
      setState("error");
    }
  };
  return (
    <section className="card p-5 flex flex-col gap-3">
      <form onSubmit={submit} className="flex flex-col gap-3">
        <label htmlFor="product-link" className="font-label text-label-md">Product link</label>
        <div className="flex flex-wrap items-center gap-3">
          <input id="product-link" type="url" required placeholder="Paste a product link (Amazon, eBay, Walmart, Best Buy, Target)…" value={url} onChange={(e) => setUrl(e.target.value)} className="field flex-1 !w-auto min-w-[220px]" />
          <button type="submit" disabled={state === "loading"} className="btn-primary">Fetch details</button>
          <button type="button" onClick={onManual} className="btn-outline !py-2.5">Fill manually</button>
        </div>
      </form>
      <p className="text-body-md text-light-on-surface-variant">Details are filled in automatically — you review and edit before publishing. You can always fill manually.</p>
      {state === "loading" && (
        <div role="status" className="flex items-center gap-3 p-3 rounded-lg bg-light-surface border border-light-outline-variant font-label text-label-md">
          <span className="w-5 h-5 rounded-full border-2 border-light-primary border-t-transparent animate-spin" />Fetching product details…
        </div>
      )}
      {state === "error" && <p role="alert" className="p-3 rounded-lg border border-orange-300 bg-orange-50 text-body-md">{message}</p>}
    </section>
  );
}
