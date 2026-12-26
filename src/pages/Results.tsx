import { useMemo, useState } from "react";
import { Link, NavLink, useParams, useSearchParams } from "react-router-dom";
import { FilterPanel } from "../components/FilterPanel";
import { Icon } from "../components/Icon";
import { CardSkeletons, ProductCard } from "../components/ProductCard";
import { BackHome, Dialog, Empty, PageMeta } from "../components/ui";
import { useCatalog } from "../context/Catalog";
import { applyFilters, readFilters, scopeProducts, type Filters } from "../lib/filters";
import { inSection, sectionBadge } from "../lib/product";
import type { Category } from "../lib/types";
import { NotFound } from "./Info";

const PAGE_SIZE = 24;
const SORT_LABELS: Record<Filters["sort"], string> = {
  price: "Lowest total price",
  "price-desc": "Highest total price",
  newest: "Newest first",
  rating: "Top rated",
  discount: "Biggest discount",
};

function Results({ title, subtitle, category, dealsOnly }: { title: string; subtitle?: string; category?: Category; dealsOnly?: boolean }) {
  const { data, status } = useCatalog();
  const [params, setParams] = useSearchParams();
  const [sheet, setSheet] = useState(false);
  const defaultSort = dealsOnly ? "discount" : "price";
  const filters = useMemo(() => readFilters(params, defaultSort), [params, defaultSort]);
  const scope = useMemo(() => scopeProducts(data, filters, category?.id, dealsOnly), [data, filters, category, dealsOnly]);
  const results = useMemo(() => applyFilters(data, scope, filters), [data, scope, filters]);
  const key = params.toString() + (category?.id ?? "");
  const [more, setMore] = useState({ key, count: PAGE_SIZE });
  const visible = results.slice(0, more.key === key ? more.count : PAGE_SIZE);
  const section = data.sections.find((s) => s.id === filters.section);

  const update = (patch: Partial<Filters>) => {
    const next = new URLSearchParams(params);
    const f = { ...filters, ...patch };
    const list = (name: string, values: string[]) => {
      next.delete(name);
      values.forEach((v) => next.append(name, v));
    };
    const single = (name: string, value: string | null) => (value ? next.set(name, value) : next.delete(name));
    list("sub", f.subs);
    list("brand", f.brands);
    list("retailer", f.retailers);
    single("min", f.min === null ? null : String(f.min));
    single("max", f.max === null ? null : String(f.max));
    single("stock", f.inStock ? "1" : null);
    single("sort", f.sort === defaultSort ? null : f.sort);
    setParams(next, { replace: true, preventScrollReset: true });
  };
  const clear = () => update({ subs: [], brands: [], retailers: [], min: null, max: null, inStock: false });
  const filtered = filters.subs.length + filters.brands.length + filters.retailers.length > 0 || filters.min !== null || filters.max !== null || filters.inStock;
  const count = `${results.length} product${results.length === 1 ? "" : "s"}`;
  const panel = <FilterPanel data={data} scope={scope} filters={filters} onChange={update} />;
  const pill = ({ isActive }: { isActive: boolean }) =>
    `px-3.5 py-1.5 rounded-full font-label text-label-md whitespace-nowrap transition-colors ${isActive ? "bg-light-primary text-light-on-primary" : "bg-light-surface-bright border border-light-outline-variant hover:border-light-primary"}`;

  return (
    <div className="page flex flex-col gap-5">
      <PageMeta title={title} description={`${title}: compare total prices including shipping across popular online stores.`} />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <BackHome />
          <div className="min-w-0">
            <h1 className="font-headline text-headline-md sm:text-headline-lg break-words">{title}</h1>
            <p className="text-body-md text-light-on-surface-variant" aria-live="polite">{status === "loading" ? "Loading products…" : `${count} found`}{subtitle && ` · ${subtitle}`}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setSheet(true)} className="btn-outline lg:hidden"><Icon name="tune" className="text-[18px]" /> Filter</button>
          <label className="flex items-center gap-2 font-label text-label-md">
            <span className="hidden sm:inline">Sort:</span>
            <select aria-label="Sort products" value={filters.sort} onChange={(e) => update({ sort: e.target.value as Filters["sort"] })} className="rounded-DEFAULT border-light-outline-variant bg-light-surface-bright font-label text-label-md py-2 focus:border-light-primary focus:ring-light-primary">
              {Object.entries(SORT_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        </div>
      </div>
      <nav aria-label="Product categories" className="flex gap-2 overflow-x-auto no-scrollbar py-0.5">
        <NavLink to="/search" className={() => pill({ isActive: !category && !dealsOnly })}>All</NavLink>
        {data.categories.filter((c) => !c.parent_id).map((c) => <NavLink key={c.id} to={`/category/${c.slug}`} className={pill}>{c.name}</NavLink>)}
      </nav>

      {status === "ready" && scope.length === 0 ? (
        <NoResults query={filters.q} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <aside aria-label="Product filters" className="hidden lg:flex lg:col-span-3 flex-col gap-4">{panel}</aside>
          <div className="lg:col-span-9 flex flex-col gap-4">
            {filtered && (
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-light-surface-bright border border-light-outline-variant">
                <span className="font-label text-label-md text-light-on-surface-variant">{count} matching filters</span>
                <button type="button" onClick={clear} className="font-label text-label-md text-light-primary hover:underline">Clear all filters</button>
              </div>
            )}
            {status === "ready" && results.length === 0 && (
              <Empty title="No products matched your current filters"><button type="button" onClick={clear} className="btn-primary">Clear all filters</button></Empty>
            )}
            <div className="grid grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-5 items-stretch">
              {status === "loading" && <CardSkeletons count={6} />}
              {visible.map((p) => <ProductCard key={p.id} product={p} badge={section && sectionBadge(p, section)} isNew={filters.sort === "newest"} />)}
            </div>
            {visible.length < results.length && (
              <button type="button" className="btn-outline self-center" onClick={() => setMore({ key, count: visible.length + PAGE_SIZE })}>Show more ({results.length - visible.length} left)</button>
            )}
          </div>
        </div>
      )}
      {sheet && (
        <Dialog title="Filters" onClose={() => setSheet(false)}>
          <div className="flex flex-col gap-3 max-h-[60vh] overflow-y-auto">{panel}</div>
          <div className="flex items-center gap-3">
            <button type="button" className="btn-outline" onClick={clear}>Clear all</button>
            <button type="button" className="btn-primary flex-1" onClick={() => setSheet(false)}>Show {results.length} result{results.length === 1 ? "" : "s"}</button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

function NoResults({ query }: { query: string }) {
  const { data } = useCatalog();
  const trending = data.sections.find((s) => s.id === "trending-now");
  const picks = trending ? inSection(data.products, trending).slice(0, 4) : [];
  return (
    <div className="flex flex-col gap-6">
      <Empty icon="search_off" title={query ? `No matches for "${query}"` : "No products here yet"}>
        <p className="text-body-md text-light-on-surface-variant">{query ? "Check your spelling or try a shorter search." : "New products are added regularly. Please check back soon."}</p>
        <Link to="/search" className="btn-primary">Browse all products</Link>
      </Empty>
      {picks.length > 0 && (
        <section className="flex flex-col gap-4">
          <h2 className="font-headline text-headline-md">Trending products</h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">{picks.map((p) => <ProductCard key={p.id} product={p} />)}</div>
        </section>
      )}
    </div>
  );
}

export function Search() {
  const { data } = useCatalog();
  const [params] = useSearchParams();
  const f = readFilters(params);
  const section = data.sections.find((s) => s.id === f.section);
  const brand = f.brands.length === 1 ? data.brands.find((b) => b.slug === f.brands[0]) : undefined;
  const title = f.q ? `Results for "${f.q}"` : (section?.title ?? brand?.name ?? (f.sort === "newest" ? "Newly Added" : "All products"));
  return <Results title={title} />;
}

export function CategoryPage() {
  const { data, status } = useCatalog();
  const { slug } = useParams();
  const category = data.categories.find((c) => c.slug === slug && !c.parent_id);
  if (!category && status === "ready") return <NotFound />;
  return <Results key={slug} title={category?.name ?? "Category"} category={category} />;
}

export const Deals = () => <Results title="Today's deals" subtitle="Biggest savings against list price" dealsOnly />;

export function Brands() {
  const { data } = useCatalog();
  const brands = data.brands
    .map((b) => ({ ...b, count: data.products.filter((p) => p.brand_id === b.id).length }))
    .filter((b) => b.count > 0);
  return (
    <div className="page flex flex-col gap-6">
      <PageMeta title="Brands" />
      <div className="flex items-center gap-3"><BackHome /><h1 className="font-headline text-headline-lg">Brands</h1></div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
        {brands.map((b) => (
          <Link key={b.id} to={`/search?brand=${b.slug}`} className="card p-5 hover:border-light-primary transition-colors flex flex-col gap-1">
            <span className="font-headline text-title-md">{b.name}</span>
            <span className="font-label text-label-sm text-light-on-surface-variant">{b.count} product{b.count === 1 ? "" : "s"}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
