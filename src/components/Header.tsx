import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Link, NavLink, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/Auth";
import { useCatalog } from "../context/Catalog";
import { useWishlist } from "../context/Wishlist";
import { searchProducts } from "../lib/filters";
import { bestOffer, money } from "../lib/product";
import type { Category } from "../lib/types";
import { Icon } from "./Icon";
import { ProductImage } from "./ProductCard";
import { ThemeButton, ThemeSwitch } from "./ThemeSwitch";
import { Logo, SITE } from "./ui";

// How many categories fit in the bar; "All" lists every one.
const IN_BAR = 9;
const IN_SMALL_BAR = 6; // laptops narrower than 1280px
const ALL = "all";
const BAR_ITEM = "shrink-0 px-2 py-1.5 rounded-sm font-label text-[13px] font-medium text-white hover:bg-white/10 transition-colors inline-flex items-center gap-0.5 whitespace-nowrap";
const ACTION = "flex-col items-center justify-center px-2.5 py-1.5 rounded-DEFAULT hover:bg-light-surface-container-low text-light-on-surface transition-colors";
const ACTION_LABEL = "font-label text-[11px] leading-tight text-light-on-surface-variant";
const MENU_ITEM = "w-full px-3 py-2 rounded-DEFAULT hover:bg-light-surface text-left font-label text-label-md text-light-on-surface";

/** Closes a popup when the user clicks outside it or presses Escape. */
function useDismiss(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && close();
    const onKey = (e: globalThis.KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  });
  return ref;
}

function SearchBox({ placeholder }: { placeholder: string }) {
  const { data } = useCatalog();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { pathname } = useLocation();
  const urlQuery = pathname === "/search" ? (params.get("q") ?? "") : "";
  const [text, setText] = useState(urlQuery);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const ref = useDismiss(open, () => setOpen(false));
  useEffect(() => setText(urlQuery), [urlQuery]);

  const matches = useMemo(() => (text.trim() ? searchProducts(data, data.products, text).slice(0, 6) : []), [data, text]);
  const show = open && matches.length > 0;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setOpen(false);
    if (show && matches[active]) navigate(`/product/${matches[active].slug}`);
    else navigate(text.trim() ? `/search?q=${encodeURIComponent(text.trim())}` : "/search");
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (!show || (e.key !== "ArrowDown" && e.key !== "ArrowUp")) return;
    e.preventDefault();
    const step = e.key === "ArrowDown" ? 1 : -1;
    setActive((i) => ((i + 1 + step + matches.length + 1) % (matches.length + 1)) - 1);
  };

  return (
    <div className="relative flex-1 max-w-2xl" ref={ref}>
      <form role="search" onSubmit={submit} className="relative flex items-center">
        <Icon name="search" className="text-[20px] text-light-on-surface-variant absolute left-4 pointer-events-none" />
        <input
          type="search"
          autoComplete="off"
          role="combobox"
          aria-expanded={show}
          aria-controls="search-suggestions"
          aria-activedescendant={show && active >= 0 ? `suggestion-${active}` : undefined}
          aria-label={`Search in ${SITE}`}
          placeholder={placeholder}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setActive(-1);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          className="w-full pl-11 pr-24 py-2.5 rounded-full bg-light-surface border border-light-outline-variant text-body-md placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary"
        />
        <button type="submit" className="absolute right-1.5 px-4 py-1.5 rounded-full bg-light-primary text-light-on-primary hover:bg-teal-green transition-colors font-label text-label-md">
          Search
        </button>
      </form>
      {show && (
        <ul id="search-suggestions" role="listbox" aria-label="Product suggestions" className="absolute inset-x-0 top-full mt-2 bg-light-surface-bright rounded-lg border border-light-outline-variant shadow-[0_12px_32px_rgba(15,27,45,0.12)] overflow-hidden z-50">
          {matches.map((p, i) => {
            const best = bestOffer(p);
            return (
              <li key={p.id} id={`suggestion-${i}`} role="option" aria-selected={i === active} className={`border-b last:border-b-0 border-light-outline-variant ${i === active ? "bg-light-surface" : ""}`}>
                <Link to={`/product/${p.slug}`} tabIndex={-1} onClick={() => setOpen(false)} className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-light-surface">
                  <span className="flex items-center gap-3 min-w-0">
                    <ProductImage product={p} width={80} className="w-9 h-9 overflow-hidden rounded-sm border border-light-outline-variant p-0.5 shrink-0" />
                    <span className="min-w-0">
                      <span className="block font-label text-label-lg truncate">{p.title}</span>
                      <span className="block font-label text-label-sm text-light-on-surface-variant">
                        {data.categories.find((c) => c.id === p.category_id)?.name} · {p.offers.length} retailers
                      </span>
                    </span>
                  </span>
                  {best && <span className="font-label text-label-lg text-success tabular-nums">{money(best.total)}</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** Subcategories, plus only the brands that really have products in the category. */
function CategoryPanel({ category, onNavigate }: { category: Category; onNavigate: () => void }) {
  const { data } = useCatalog();
  const subs = data.categories.filter((c) => c.parent_id === category.id);
  const used = new Set(data.products.filter((p) => p.category_id === category.id).map((p) => p.brand_id));
  const brands = data.brands.filter((b) => used.has(b.id));
  return (
    <div id="category-panel" className="absolute inset-x-0 top-full bg-light-surface-bright text-light-on-surface border-b border-light-outline-variant shadow-[0_14px_36px_rgba(15,27,45,0.16)] z-40">
      <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-6">
        <div className="flex flex-col gap-2.5">
          <span className="font-headline text-title-md">{category.name}</span>
          <div className="flex flex-wrap items-center gap-2">
            {subs.map((s) => (
              <Link key={s.id} to={`/category/${category.slug}?sub=${s.slug}`} onClick={onNavigate} className="chip">{s.name}</Link>
            ))}
            {brands.map((b) => (
              <Link key={b.id} to={`/category/${category.slug}?brand=${b.slug}`} onClick={onNavigate} className="chip !bg-light-primary-container !border-transparent">{b.name}</Link>
            ))}
          </div>
        </div>
        <Link to={`/category/${category.slug}`} onClick={onNavigate} className="btn-primary shrink-0">View all</Link>
      </div>
    </div>
  );
}

/** Every category, for the ones that do not fit in the bar. */
function AllCategoriesPanel({ categories, onNavigate }: { categories: Category[]; onNavigate: () => void }) {
  return (
    <div id="category-panel" className="absolute inset-x-0 top-full bg-light-surface-bright text-light-on-surface border-b border-light-outline-variant shadow-[0_14px_36px_rgba(15,27,45,0.16)] z-40">
      <div className="max-w-7xl mx-auto px-6 py-4 flex flex-col gap-2.5">
        <span className="font-headline text-title-md">All categories</span>
        <div className="flex flex-wrap items-center gap-2">
          {categories.map((c) => <Link key={c.id} to={`/category/${c.slug}`} onClick={onNavigate} className="chip">{c.name}</Link>)}
        </div>
      </div>
    </div>
  );
}

function MobileMenu({ onClose }: { onClose: () => void }) {
  const { data } = useCatalog();
  const { user, isAdmin, signOut } = useAuth();
  const { ids } = useWishlist();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  const item = "px-3 py-2.5 rounded-DEFAULT hover:bg-light-surface block";
  return (
    <dialog
      ref={ref}
      aria-label="Menu"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => (e.target === ref.current || (e.target as HTMLElement).closest("a")) && onClose()}
      className="m-0 h-dvh max-h-none w-72 max-w-[85vw] p-0 bg-light-surface-bright text-light-on-surface backdrop:bg-ink-navy/45"
    >
      <div className="min-h-full p-5 flex flex-col justify-between gap-6">
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between border-b border-light-outline-variant pb-3">
            <Logo small />
            <button type="button" onClick={onClose} aria-label="Close menu" className="p-1 flex"><Icon name="close" className="text-[24px]" /></button>
          </div>
          <nav aria-label="Menu" className="flex flex-col gap-1 font-label text-label-lg">
            <details open>
              <summary className="px-3 py-2.5 rounded-DEFAULT bg-light-primary-container text-light-on-primary-container flex items-center justify-between cursor-pointer list-none">
                Categories <Icon name="expand_more" className="text-[20px]" />
              </summary>
              <div className="pl-3 py-1">
                {data.categories.filter((c) => !c.parent_id).map((c) => (
                  <Link key={c.id} to={`/category/${c.slug}`} className="px-3 py-2 rounded-DEFAULT hover:bg-light-surface block text-body-md">{c.name}</Link>
                ))}
              </div>
            </details>
            <Link to="/brands" className={item}>Brands</Link>
            <Link to="/deals" className={item}>Best Deals</Link>
            <Link to="/wishlist" className={item}>Wishlist{ids.size > 0 && ` (${ids.size})`}</Link>
            <Link to="/how-it-works" className={item}>How it works</Link>
            <Link to="/articles" className={item}>Articles</Link>
            {isAdmin && <Link to="/admin" className={`${item} bg-purple-50 text-purple-800`}>Admin Panel</Link>}
          </nav>
        </div>
        <div className="flex flex-col gap-3">
        <ThemeSwitch />
        {user ? (
          <button type="button" className="btn-outline" onClick={() => { onClose(); void signOut(); }}>Sign out</button>
        ) : (
          <Link to="/login" className="w-full text-center py-2.5 rounded-DEFAULT bg-light-secondary text-light-on-secondary font-label text-label-lg">Sign In</Link>
        )}
        </div>
      </div>
    </dialog>
  );
}

export function Header() {
  const { data } = useCatalog();
  const { user, isAdmin, signOut } = useAuth();
  const { ids } = useWishlist();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [openCategory, setOpenCategory] = useState<string | null>(null);
  const moreRef = useDismiss(moreOpen, () => setMoreOpen(false));
  const barRef = useDismiss(openCategory !== null, () => setOpenCategory(null));
  useEffect(() => {
    setMoreOpen(false);
    setOpenCategory(null);
  }, [pathname]);

  const top = data.categories.filter((c) => !c.parent_id);
  const bar = top.slice(0, IN_BAR);
  const category = bar.find((c) => c.id === openCategory);

  return (
    <header className="sticky top-0 z-30 bg-light-surface-bright border-b border-light-outline-variant">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 min-h-14 lg:h-[72px] py-2 flex flex-wrap lg:flex-nowrap items-center justify-between gap-x-6 gap-y-2">
        <div className="flex items-center gap-2 shrink-0">
          <button type="button" onClick={() => setMenuOpen(true)} aria-label="Open menu" className="lg:hidden p-1 -ml-1 flex"><Icon name="menu" className="text-[24px]" /></button>
          <Link to="/" aria-label={`${SITE} home`} className="rounded-DEFAULT">
            <Logo tagline />
          </Link>
        </div>
        <div className="order-last lg:order-none basis-full lg:basis-auto flex-1 flex justify-center">
          <SearchBox placeholder={`Search in ${SITE}…`} />
        </div>
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <Link to="/wishlist" className={`${ACTION} flex`} aria-label={`Wishlist, ${ids.size} saved`}>
            <span className="relative inline-flex">
              <Icon name="favorite" className="text-[22px]" />
              {ids.size > 0 && (
                <span className="absolute -top-1.5 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-light-primary text-light-on-primary font-label text-[10px] leading-[18px] text-center tabular-nums">{ids.size}</span>
              )}
            </span>
            <span className={ACTION_LABEL}>Wishlist</span>
          </Link>
          {user ? (
            <button type="button" className={`${ACTION} flex`} onClick={() => void signOut()} title={user.email}>
              <Icon name="person" fill className="text-[22px] text-light-primary" />
              <span className={ACTION_LABEL}>Sign out</span>
            </button>
          ) : (
            <Link to="/login" className={`${ACTION} flex`}>
              <Icon name="person" className="text-[22px]" />
              <span className={ACTION_LABEL}>Sign In</span>
            </Link>
          )}
          {isAdmin && (
            <Link to="/admin" className="hidden sm:flex flex-col items-center justify-center px-2.5 py-1.5 rounded-DEFAULT bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200 transition-colors">
              <Icon name="admin_panel_settings" className="text-[22px]" />
              <span className="font-label text-[11px] leading-tight font-bold">Admin</span>
            </Link>
          )}
          <ThemeButton className={`${ACTION} hidden sm:flex min-w-[58px]`} labelClassName={ACTION_LABEL} />
          <div className="relative hidden lg:block" ref={moreRef}>
            <button type="button" aria-haspopup="true" aria-expanded={moreOpen} onClick={() => setMoreOpen((o) => !o)} className={`${ACTION} flex`}>
              <Icon name="more_horiz" className="text-[22px]" />
              <span className={ACTION_LABEL}>More</span>
            </button>
            {moreOpen && (
              <div onClick={() => setMoreOpen(false)} className="absolute right-0 top-full mt-2 w-52 bg-light-surface-bright rounded-xl border border-light-outline-variant shadow-[0_14px_36px_rgba(15,27,45,0.16)] p-2 z-50 flex flex-col gap-1">
                <Link to="/deals" className={MENU_ITEM}>Today's deals</Link>
                <Link to="/search" className={MENU_ITEM}>Browse all products</Link>
                <Link to="/how-it-works" className={MENU_ITEM}>How it works</Link>
                <Link to="/contact" className={MENU_ITEM}>Contact</Link>
                {isAdmin && <Link to="/admin" className={`${MENU_ITEM} bg-purple-50 hover:bg-purple-100 font-bold text-purple-800`}>Admin Panel</Link>}
              </div>
            )}
          </div>
        </div>
      </div>

      <nav aria-label="Categories" className="hidden lg:block bg-ink-navy text-white relative">
        <div ref={barRef}>
          <div className="max-w-7xl mx-auto px-6 h-11 flex items-center justify-between gap-1">
            <NavLink to="/deals" className={BAR_ITEM}>Deals</NavLink>
            <div className="flex items-center justify-center flex-1">
              {bar.map((c, i) => (
                <button
                  key={c.id}
                  type="button"
                  aria-expanded={openCategory === c.id}
                  aria-controls="category-panel"
                  onClick={() => setOpenCategory((id) => (id === c.id ? null : c.id))}
                  className={`${BAR_ITEM} ${i >= IN_SMALL_BAR ? "hidden xl:inline-flex" : ""} ${openCategory === c.id ? "bg-white/10" : ""}`}
                >
                  {c.name}
                  <Icon name="expand_more" className="text-[16px]" />
                </button>
              ))}
              {top.length > IN_SMALL_BAR && (
                <button type="button" aria-label="All categories" aria-expanded={openCategory === ALL} aria-controls="category-panel" onClick={() => setOpenCategory((id) => (id === ALL ? null : ALL))} className={`${BAR_ITEM} ${top.length <= IN_BAR ? "xl:hidden" : ""} ${openCategory === ALL ? "bg-white/10" : ""}`}>
                  All
                  <Icon name="expand_more" className="text-[16px]" />
                </button>
              )}
            </div>
            <NavLink to="/brands" className={BAR_ITEM}>Brands</NavLink>
            <NavLink to="/articles" className={BAR_ITEM}>Articles</NavLink>
          </div>
          {category && <CategoryPanel category={category} onNavigate={() => setOpenCategory(null)} />}
          {openCategory === ALL && <AllCategoriesPanel categories={top} onNavigate={() => setOpenCategory(null)} />}
        </div>
      </nav>
      {menuOpen && <MobileMenu onClose={() => setMenuOpen(false)} />}
    </header>
  );
}
