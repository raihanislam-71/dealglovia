import { useState } from "react";
import { Link } from "react-router-dom";
import { ProductImage } from "../../components/ProductCard";
import { searchProducts } from "../../lib/filters";
import { bestOffer, money } from "../../lib/product";
import type { Product } from "../../lib/types";
import { useAdmin } from "./Admin";
import { StatusPill } from "./Dashboard";
import { DeleteProduct } from "./DeleteProduct";

const PAGE_SIZE = 10;

export function Products() {
  const { data } = useAdmin();
  const [text, setText] = useState("");
  const [filter, setFilter] = useState("");
  const [page, setPage] = useState(1);
  const [deleting, setDeleting] = useState<Product | null>(null);

  const matches = searchProducts(data, data.products, text).filter((p) =>
    !filter || filter === p.status || p.sections.some((s) => s.section_id === filter));
  const pages = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const start = (current - 1) * PAGE_SIZE;
  const rows = matches.slice(start, start + PAGE_SIZE);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-headline text-headline-md">Products</h1>
        <Link to="/admin/add" className="btn-primary">+ Add product</Link>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <input type="search" aria-label="Search products" placeholder="Search products by name, brand, or category…" value={text} onChange={(e) => { setText(e.target.value); setPage(1); }} className="field !bg-light-surface-bright flex-1 !w-auto min-w-[220px]" />
        <select aria-label="Filter products" value={filter} onChange={(e) => { setFilter(e.target.value); setPage(1); }} className="field !bg-light-surface-bright !w-auto pr-10">
          <option value="">All products</option>
          <option value="published">Published</option>
          <option value="draft">Drafts</option>
          <optgroup label="Home section">{data.sections.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}</optgroup>
        </select>
      </div>
      <ul className="card divide-y divide-light-outline-variant">
        {rows.length === 0 && <li className="p-8 text-center text-body-md text-light-on-surface-variant">No products found.</li>}
        {rows.map((p) => {
          const best = bestOffer(p);
          const details = [data.categories.find((c) => c.id === p.category_id)?.name, data.brands.find((b) => b.id === p.brand_id)?.name, best ? `${money(best.total)} at ${best.retailer}` : p.offers.length ? "Out of stock" : "No offers"];
          return (
            <li key={p.id} className="p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0 flex-1 basis-64">
                <ProductImage product={p} width={100} className="w-11 h-11 shrink-0 overflow-hidden" />
                <div className="min-w-0">
                  <div className="font-title text-title-sm truncate">{p.title}</div>
                  <div className="text-[12px] text-light-on-surface-variant">{details.filter(Boolean).join(" · ")}</div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {p.sections.slice(0, 2).map((s) => <span key={s.section_id} className="px-2 py-0.5 rounded-full bg-light-surface border border-light-outline-variant text-[11px]">{data.sections.find((x) => x.id === s.section_id)?.title}</span>)}
                {p.sections.length > 2 && <span className="text-[11px] text-light-on-surface-variant">+{p.sections.length - 2}</span>}
                <StatusPill status={p.status} />
                <Link to={`/admin/products/${p.id}`} aria-label={`Edit ${p.title}`} className="btn-outline !py-1.5">Edit</Link>
                <button type="button" aria-label={`Delete ${p.title}`} onClick={() => setDeleting(p)} className="btn-danger !py-1.5">Delete</button>
              </div>
            </li>
          );
        })}
      </ul>
      {matches.length > 0 && (
        <div className="flex items-center justify-between gap-3 font-label text-label-md text-light-on-surface-variant">
          <span>Showing {start + 1}–{start + rows.length} of {matches.length} products</span>
          <div className="flex items-center gap-2">
            <button type="button" className="btn-outline" disabled={current === 1} onClick={() => setPage(current - 1)}>Prev</button>
            <span className="tabular-nums">{current} / {pages}</span>
            <button type="button" className="btn-outline" disabled={current === pages} onClick={() => setPage(current + 1)}>Next</button>
          </div>
        </div>
      )}
      {deleting && <DeleteProduct product={deleting} onClose={() => setDeleting(null)} />}
    </div>
  );
}
