import { useEffect, useState, type ReactNode } from "react";
import type { Filters } from "../lib/filters";
import { bestOffer } from "../lib/product";
import type { CatalogData, Product } from "../lib/types";

function FilterCard({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <div className="bg-light-surface-bright rounded-xl border border-light-outline-variant p-4 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-headline text-[12px] font-bold uppercase tracking-wider">{title}</h3>
          <div className="w-7 h-0.5 bg-teal-green mt-1.5 rounded-full" />
        </div>
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={`Toggle ${title}`} className="w-6 h-6 rounded flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container-low font-mono text-sm leading-none">{open ? "−" : "+"}</button>
      </div>
      {open && <div className="flex flex-col gap-2 pt-1">{children}</div>}
    </div>
  );
}

function Checks({ options, selected, onChange }: { options: { value: string; label: string }[]; selected: string[]; onChange: (next: string[]) => void }) {
  return options.map(({ value, label }) => (
    <label key={value} className="flex items-center gap-2.5 cursor-pointer text-body-md hover:text-light-primary">
      <input
        type="checkbox"
        checked={selected.includes(value)}
        onChange={(e) => onChange(e.target.checked ? [...selected, value] : selected.filter((s) => s !== value))}
        className="w-4 h-4 rounded-[4px] border-light-outline text-teal-green focus:ring-teal-green cursor-pointer"
      />
      {label}
    </label>
  ));
}

/** The address bar changes only when the thumb is released, not on every pixel. */
function PriceRange({ low, high, min, max, onCommit }: { low: number; high: number; min: number | null; max: number | null; onCommit: (min: number | null, max: number | null) => void }) {
  const clamp = (n: number) => Math.min(high, Math.max(low, n));
  const [from, setFrom] = useState(clamp(min ?? low));
  const [to, setTo] = useState(clamp(max ?? high));
  useEffect(() => {
    setFrom(clamp(min ?? low));
    setTo(clamp(max ?? high));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [min, max, low, high]);
  const percent = (n: number) => ((n - low) / (high - low)) * 100;
  const commit = () => onCommit(from <= low ? null : from, to >= high ? null : to);
  const slider = { type: "range", min: low, max: high, step: 1, onPointerUp: commit, onKeyUp: commit, onBlur: commit, className: "dual-range absolute inset-0 w-full h-6 m-0" } as const;
  return (
    <>
      <div className="flex items-center justify-between font-mono text-label-md font-semibold tabular-nums"><span>${from}</span><span>${to}</span></div>
      <div className="relative h-6 flex items-center">
        <div className="w-full h-1.5 rounded-full bg-light-surface-container relative">
          <div className="absolute inset-y-0 rounded-full bg-teal-green" style={{ left: `${percent(from)}%`, right: `${100 - percent(to)}%` }} />
        </div>
        <input {...slider} aria-label="Minimum price" value={from} onChange={(e) => setFrom(Math.min(Number(e.target.value), to))} style={{ zIndex: from > (low + high) / 2 ? 2 : 1 }} />
        <input {...slider} aria-label="Maximum price" value={to} onChange={(e) => setTo(Math.max(Number(e.target.value), from))} style={{ zIndex: 1 }} />
      </div>
    </>
  );
}

/** Offers only the choices that exist in the current list of products. */
export function FilterPanel({ data, scope, filters, onChange }: { data: CatalogData; scope: Product[]; filters: Filters; onChange: (patch: Partial<Filters>) => void }) {
  const subIds = new Set(scope.map((p) => p.subcategory_id));
  const brandIds = new Set(scope.map((p) => p.brand_id));
  const retailers = [...new Set(scope.flatMap((p) => p.offers.map((o) => o.retailer)))].sort();
  const totals = scope.map((p) => (bestOffer(p) ?? p.offers[0])?.total).filter((n) => n !== undefined);
  const low = totals.length ? Math.floor(Math.min(...totals)) : 0;
  const high = totals.length ? Math.ceil(Math.max(...totals)) : 0;
  const option = (x: { slug: string; name: string }) => ({ value: x.slug, label: x.name });
  const subs = data.categories.filter((c) => c.parent_id && subIds.has(c.id)).map(option);
  const brands = data.brands.filter((b) => brandIds.has(b.id)).map(option);

  return (
    <>
      {high > low && (
        <FilterCard title="Price range">
          <PriceRange low={low} high={high} min={filters.min} max={filters.max} onCommit={(min, max) => (min !== filters.min || max !== filters.max) && onChange({ min, max })} />
        </FilterCard>
      )}
      {subs.length > 0 && <FilterCard title="Filter by category"><Checks options={subs} selected={filters.subs} onChange={(next) => onChange({ subs: next })} /></FilterCard>}
      {brands.length > 0 && <FilterCard title="Brands"><Checks options={brands} selected={filters.brands} onChange={(next) => onChange({ brands: next })} /></FilterCard>}
      {retailers.length > 0 && (
        <FilterCard title="Retailer">
          <Checks options={retailers.map((r) => ({ value: r, label: r }))} selected={filters.retailers} onChange={(next) => onChange({ retailers: next })} />
          <label className="pt-3 mt-1 border-t border-light-outline-variant flex items-center justify-between cursor-pointer font-label text-label-md">
            In stock only
            <input type="checkbox" role="switch" checked={filters.inStock} onChange={(e) => onChange({ inStock: e.target.checked })} className="sr-only peer" />
            <span className="relative w-9 h-5 bg-light-outline-variant rounded-full transition-colors peer-checked:bg-teal-green peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-transform peer-checked:after:translate-x-4" />
          </label>
        </FilterCard>
      )}
    </>
  );
}
