import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, NavLink, Route, Routes } from "react-router-dom";
import { Icon } from "../../components/Icon";
import { ThemeSwitch } from "../../components/ThemeSwitch";
import { GoogleMark, Logo, PageMeta, SITE, Spinner } from "../../components/ui";
import { useAuth } from "../../context/Auth";
import { useCatalog } from "../../context/Catalog";
import { useToast } from "../../context/Toast";
import { adminError } from "../../lib/admin";
import { fetchCatalog } from "../../lib/catalog";
import type { CatalogData } from "../../lib/types";
import { signInWithGoogle } from "../Account";
import { Dashboard } from "./Dashboard";
import { ProductForm } from "./ProductForm";
import { Products } from "./Products";
import { Taxonomy } from "./Taxonomy";

interface AdminData {
  /** Everything, drafts included. */
  data: CatalogData;
  /** Reloads the admin lists and the public pages. */
  refresh: () => Promise<void>;
}
const AdminContext = createContext<AdminData | null>(null);
export const useAdmin = () => useContext(AdminContext)!;

function Frame({ action, children }: { action: ReactNode; children: ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col">
      <PageMeta title="Admin" />
      <header className="bg-light-surface-bright border-b border-light-outline-variant px-4 sm:px-6 h-14 flex items-center justify-between gap-3 sticky top-0 z-30">
        <Link to="/" className="flex items-center gap-2.5" aria-label={`${SITE} home`}>
          <Logo small />
          <span className="px-2.5 py-0.5 rounded-full bg-purple-600 text-white font-label text-[11px] font-bold tracking-wider uppercase">Admin</span>
        </Link>
        {action}
      </header>
      {children}
    </div>
  );
}

function AdminSignIn() {
  const toast = useToast();
  return (
    <Frame action={<span className="font-label text-label-md text-light-on-surface-variant hidden sm:inline">Admin Gmail only</span>}>
      <main className="flex-1 flex items-center justify-center p-4">
        <div className="card w-full max-w-md p-7 flex flex-col gap-5">
          <div className="flex items-center justify-between">
            <span className="px-2.5 py-1 rounded-full bg-purple-100 text-purple-800 font-label text-label-sm font-semibold">Admin Gmail only</span>
            <Icon name="admin_panel_settings" className="text-[24px] text-purple-600" />
          </div>
          <div>
            <h1 className="font-headline text-headline-md">Admin sign-in</h1>
            <p className="text-body-md text-light-on-surface-variant mt-1.5">Sign in with your admin Gmail to manage products.</p>
          </div>
          <button type="button" className="btn-outline !py-3 !text-label-lg" onClick={() => signInWithGoogle("/admin").catch((e) => toast(adminError(e), "error"))}><GoogleMark /> Continue with Google</button>
          <Link to="/" className="text-center font-label text-label-md text-light-primary hover:underline">← Back to website</Link>
        </div>
      </main>
    </Frame>
  );
}

function AccessDenied() {
  const { signOut } = useAuth();
  const toast = useToast();
  const another = async () => {
    try {
      await signOut();
      await signInWithGoogle("/admin");
    } catch (e) {
      toast(adminError(e), "error");
    }
  };
  return (
    <Frame action={null}>
      <main className="flex-1 flex items-center justify-center p-4">
        <div className="card border-orange-300 w-full max-w-md p-7 flex flex-col gap-5">
          <div className="flex items-center justify-between">
            <span className="px-2.5 py-1 rounded-full bg-orange-100 text-orange-800 font-label text-label-sm font-semibold">Access Denied</span>
            <Icon name="gpp_bad" className="text-[24px] text-orange-600" />
          </div>
          <div>
            <h1 className="font-headline text-headline-md">This account doesn't have admin access</h1>
            <p className="text-body-md text-light-on-surface-variant mt-1.5">Only the admin Gmail, signed in with Google, can open the {SITE} Admin Panel.</p>
          </div>
          <div className="flex items-center gap-3">
            <Link to="/" className="btn-primary flex-1 !px-3">Back to Home</Link>
            <button type="button" onClick={another} className="btn-outline flex-1 !py-2.5">Try another account</button>
          </div>
        </div>
      </main>
    </Frame>
  );
}

const NAV = [
  { to: "/admin", icon: "dashboard", label: "Dashboard" },
  { to: "/admin/products", icon: "inventory_2", label: "Products" },
  { to: "/admin/add", icon: "add_circle", label: "Add product" },
  { to: "/admin/categories", icon: "category", label: "Categories & brands" },
];

function Panel() {
  const { user, signOut } = useAuth();
  const { reload } = useCatalog();
  const [data, setData] = useState<CatalogData | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await fetchCatalog({ drafts: true }));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => void load(), [load]);
  const value = useMemo(
    () => data && { data, refresh: async () => void (await Promise.all([load(), reload()])) },
    [data, load, reload],
  );

  return (
    <Frame
      action={
        <div className="flex items-center gap-3 min-w-0">
          <span className="hidden md:inline px-3 py-1 rounded-full bg-purple-50 text-purple-800 font-label text-label-sm truncate">{user?.email}</span>
          <button type="button" onClick={() => void signOut()} className="btn-outline whitespace-nowrap">Sign out</button>
        </div>
      }
    >
      <div className="flex-1 flex flex-col md:flex-row">
        <aside className="md:w-60 shrink-0 bg-light-surface-bright border-b md:border-b-0 md:border-r border-light-outline-variant p-2 md:p-4">
          <nav aria-label="Admin" className="flex md:flex-col gap-1.5 overflow-x-auto no-scrollbar md:sticky md:top-[72px]">
            {NAV.map(({ to, icon, label }) => (
              <NavLink key={to} to={to} end={to === "/admin"} className={({ isActive }) => `px-3 py-2.5 rounded-DEFAULT font-label text-label-md flex items-center gap-2 whitespace-nowrap ${isActive ? "bg-purple-50 text-purple-800" : "text-light-on-surface-variant hover:bg-light-surface"}`}>
                <Icon name={icon} className="text-[18px]" />{label}
              </NavLink>
            ))}
            <Link to="/" className="md:mt-4 md:pt-4 md:border-t border-light-outline-variant px-3 py-2.5 text-light-primary font-label text-label-md flex items-center gap-2 whitespace-nowrap"><Icon name="open_in_new" className="text-[18px]" />Back to website</Link>
            <div className="shrink-0 md:mt-3"><ThemeSwitch /></div>
          </nav>
        </aside>
        <main className="flex-1 min-w-0 p-4 sm:p-6 max-w-6xl">
          {value ? (
            <AdminContext.Provider value={value}>
              <Routes>
                <Route index element={<Dashboard />} />
                <Route path="products" element={<Products />} />
                <Route path="add" element={<ProductForm key="new" />} />
                <Route path="products/:id" element={<ProductForm key="edit" />} />
                <Route path="categories" element={<Taxonomy />} />
                <Route path="*" element={<Dashboard />} />
              </Routes>
            </AdminContext.Provider>
          ) : failed ? (
            <div role="alert" className="card p-8 flex flex-col items-center gap-3 text-center">
              <p className="font-headline text-title-lg">The catalog could not be loaded</p>
              <button type="button" className="btn-primary" onClick={load}><Icon name="refresh" className="text-[18px]" /> Retry</button>
            </div>
          ) : <Spinner label="Loading catalog…" />}
        </main>
      </div>
    </Frame>
  );
}

export default function Admin() {
  const { ready, user, isAdmin } = useAuth();
  if (!ready) return <Spinner label="Checking access…" />;
  if (!user) return <AdminSignIn />;
  return isAdmin ? <Panel /> : <AccessDenied />;
}
