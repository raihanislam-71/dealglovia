import { Link, Navigate } from "react-router-dom";
import { ProductCard } from "../components/ProductCard";
import { BackHome, Empty, PageMeta, Spinner } from "../components/ui";
import { useAuth } from "../context/Auth";
import { useCatalog } from "../context/Catalog";
import { useWishlist } from "../context/Wishlist";
import type { Product } from "../lib/types";

export function Wishlist() {
  const { ready, user } = useAuth();
  const { data, status } = useCatalog();
  const { ids, loading } = useWishlist();
  if (!ready) return <Spinner label="Loading your wishlist…" />;
  if (!user) return <Navigate to="/login?next=/wishlist" replace />;
  if (loading || status === "loading") return <Spinner label="Loading your wishlist…" />;

  const byId = new Map(data.products.map((p) => [p.id, p]));
  const products = [...ids].map((id) => byId.get(id)).filter((p): p is Product => Boolean(p));
  return (
    <div className="page flex flex-col gap-6">
      <PageMeta title="Your wishlist" />
      <div className="flex items-center gap-3">
        <BackHome />
        <div>
          <h1 className="font-headline text-headline-md sm:text-headline-lg">Your wishlist ({products.length})</h1>
          <p className="text-body-md text-light-on-surface-variant">Tap a product to see its retailer offers, or tap the heart to remove it.</p>
        </div>
      </div>
      {products.length ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4 items-stretch">{products.map((p) => <ProductCard key={p.id} product={p} />)}</div>
      ) : (
        <Empty icon="favorite" title="Your wishlist is empty"><Link to="/search" className="btn-primary">Browse products</Link></Empty>
      )}
    </div>
  );
}
