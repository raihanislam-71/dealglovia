import { Link } from "react-router-dom";
import { ProductImage } from "../../components/ProductCard";
import { bestOffer, money } from "../../lib/product";
import type { Product } from "../../lib/types";
import { useAdmin } from "./Admin";

export function StatusPill({ status }: { status: Product["status"] }) {
  return status === "published"
    ? <span className="px-2.5 py-0.5 rounded-full bg-light-primary-container text-light-on-primary-container font-label text-label-sm">Published</span>
    : <span className="px-2.5 py-0.5 rounded-full bg-orange-100 text-orange-800 font-label text-label-sm">Draft</span>;
}

export function Dashboard() {
  const { data } = useAdmin();
  const published = data.products.filter((p) => p.status === "published").length;
  const stats: [string, number, string][] = [
    ["Total products", data.products.length, ""],
    ["Published", published, "text-success"],
    ["Drafts", data.products.length - published, "text-orange-600"],
  ];
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-headline text-headline-md">Admin dashboard</h1>
          <p className="text-body-md text-light-on-surface-variant">Manage catalog products, retailer offers, and Home sections.</p>
        </div>
        <Link to="/admin/add" className="btn-primary">+ Add product</Link>
      </div>
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        {stats.map(([label, value, color]) => (
          <div key={label} className="card p-4">
            <div className="font-label text-label-sm text-light-on-surface-variant">{label}</div>
            <div className={`font-headline text-display-lg-mobile tabular-nums mt-1 ${color}`}>{value}</div>
          </div>
        ))}
      </div>
      <section className="card p-5 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-title-md">Recently added</h2>
          <Link to="/admin/products" className="font-label text-label-md text-light-primary hover:underline">View all products →</Link>
        </div>
        {data.products.length === 0 && <p className="text-body-md text-light-on-surface-variant py-4">No products yet. Add your first one.</p>}
        <ul className="divide-y divide-light-outline-variant">
          {data.products.slice(0, 6).map((p) => {
            const best = bestOffer(p);
            return (
              <li key={p.id} className="py-3 flex items-center justify-between gap-3">
                <Link to={`/admin/products/${p.id}`} className="flex items-center gap-3 min-w-0 hover:text-light-primary">
                  <ProductImage product={p} width={100} className="w-11 h-11 shrink-0 overflow-hidden rounded-DEFAULT bg-light-surface p-1 border border-light-outline-variant" />
                  <span className="min-w-0">
                    <span className="block font-title text-title-sm truncate">{p.title}</span>
                    <span className="block font-label text-label-sm text-light-on-surface-variant">{data.categories.find((c) => c.id === p.category_id)?.name}{best && ` · ${best.retailer}`}</span>
                  </span>
                </Link>
                <span className="flex items-center gap-3 shrink-0">
                  {best && <span className="font-headline text-title-md text-success tabular-nums hidden sm:inline">{money(best.total)}</span>}
                  <StatusPill status={p.status} />
                </span>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
