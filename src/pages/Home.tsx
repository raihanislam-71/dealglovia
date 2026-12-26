import { Link } from "react-router-dom";
import { Icon } from "../components/Icon";
import { Carousel } from "../components/Carousel";
import { CardSkeletons, ProductCard } from "../components/ProductCard";
import { PageMeta, SITE } from "../components/ui";
import { useCatalog } from "../context/Catalog";
import { inSection, sectionBadge } from "../lib/product";

const MAX_PER_ROW = 12;
const ROW = "grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4 items-stretch";

function RowHeading({ title, to, isNew }: { title: string; to: string; isNew?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <h2 className="font-headline text-title-lg sm:text-headline-md flex items-center gap-2.5">
        {title}
        {isNew && <span className="px-2 py-0.5 rounded-full bg-teal-green text-white font-label text-[11px] leading-4 font-bold uppercase tracking-wider">NEW</span>}
      </h2>
      <Link to={to} aria-label={`View all: ${title}`} className="font-label text-label-md text-light-primary hover:underline inline-flex items-center gap-1 whitespace-nowrap">
        View all <Icon name="arrow_forward" className="text-[16px]" />
      </Link>
    </div>
  );
}

function CategoryRow() {
  const { data } = useCatalog();
  return (
    <section aria-labelledby="best-categories" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-4">
        <h1 id="best-categories" className="font-headline text-title-lg sm:text-headline-md uppercase tracking-wide">Best Categories</h1>
        <Link to="/search" className="font-label text-label-md text-light-primary hover:underline whitespace-nowrap">Browse all products</Link>
      </div>
      <Carousel label="Best Categories" layout="auto">
        {data.categories.filter((c) => !c.parent_id).map((c) => (
          <Link key={c.id} to={`/category/${c.slug}`} className="card rounded-lg sm:rounded-xl px-2.5 sm:px-3.5 py-2 sm:py-2.5 hover:border-light-primary flex items-center gap-2 sm:gap-3 transition-colors group">
            <span className={`w-9 h-9 sm:w-12 sm:h-12 rounded-lg bg-light-surface border border-light-outline-variant p-1 sm:p-1.5 flex items-center justify-center ${c.image_url ? "picture-tile" : ""}`}>
              {c.image_url ? <img src={c.image_url} alt="" className="w-full h-full picture" /> : <Icon name={c.icon} className="text-[22px] sm:text-[26px] text-light-on-surface" />}
            </span>
            <span className="font-headline text-label-lg group-hover:text-light-primary whitespace-nowrap transition-colors">{c.name}</span>
          </Link>
        ))}
      </Carousel>
    </section>
  );
}

const PROMISES = [
  ["local_shipping", "Compare total price incl. shipping"],
  ["verified", "Best deal first"],
  ["schedule", "Prices checked regularly"],
  ["favorite", "Wishlist"],
];

export function Home() {
  const { data, status } = useCatalog();
  const newest = data.products.slice(0, MAX_PER_ROW); // already ordered by publish date
  return (
    <div className="page flex flex-col gap-10">
      <PageMeta title={SITE} />
      <CategoryRow />

      {status === "loading" && (
        <div className="flex flex-col gap-4">
          <p role="status" className="flex items-center gap-2 font-label text-label-md text-light-on-surface-variant"><Icon name="sync" className="text-[18px] animate-spin" /> Comparing prices across retailers…</p>
          <div className={ROW}><CardSkeletons count={5} /></div>
        </div>
      )}
      {newest.length > 0 && (
        <section className="flex flex-col gap-4">
          <RowHeading title="Newly Added" to="/search?sort=newest" isNew />
          <Carousel label="Newly Added">{newest.map((p) => <ProductCard key={p.id} product={p} isNew />)}</Carousel>
        </section>
      )}
      {data.sections.map((section) => {
        const products = inSection(data.products, section).slice(0, MAX_PER_ROW);
        return products.length > 0 && (
          <section key={section.id} className="flex flex-col gap-4">
            <RowHeading title={section.title} to={`/search?section=${section.id}`} />
            <Carousel label={section.title}>{products.map((p) => <ProductCard key={p.id} product={p} badge={sectionBadge(p, section)} />)}</Carousel>
          </section>
        );
      })}

      <section className="card p-5 sm:p-8 flex flex-col gap-6">
        <div className="flex flex-col gap-2 max-w-3xl">
          <h2 className="font-headline text-headline-md">About {SITE}</h2>
          <p className="text-body-lg text-light-on-surface-variant leading-relaxed">
            {SITE} helps you compare total prices—including shipping—across popular online stores. We don't sell products ourselves: when you find the best offer, you click through to buy directly at the retailer. Prices are checked regularly and may change. We may earn a commission when you buy through links on this site — at no extra cost to you.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {PROMISES.map(([icon, text]) => (
            <div key={text} className="bg-light-surface rounded-lg p-4 border border-light-outline-variant flex items-center gap-3">
              <span className="w-10 h-10 rounded-lg bg-light-primary-container text-light-primary flex items-center justify-center shrink-0"><Icon name={icon} className="text-[20px]" /></span>
              <span className="font-headline text-label-lg">{text}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
