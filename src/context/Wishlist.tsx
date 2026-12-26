import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { NOT_CONNECTED, supabase } from "../lib/supabase";
import { useAuth } from "./Auth";
import { useToast } from "./Toast";

interface Wishlist {
  ids: ReadonlySet<string>;
  loading: boolean;
  toggle: (productId: string) => void;
}

const NONE: ReadonlySet<string> = new Set();
const PENDING = "dealglovia-pending-save";
const WishlistContext = createContext<Wishlist>({ ids: NONE, loading: false, toggle: () => {} });
export const useWishlist = () => useContext(WishlistContext);

export function WishlistProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id;
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [saved, setSaved] = useState<{ userId: string; ids: ReadonlySet<string> } | null>(null);
  const ids = saved && saved.userId === userId ? saved.ids : NONE;

  useEffect(() => {
    if (!supabase || !userId) return;
    const db = supabase;
    let current = true;
    (async () => {
      // A guest tapped a heart, then signed in: finish that save now.
      const pending = sessionStorage.getItem(PENDING);
      if (pending) {
        sessionStorage.removeItem(PENDING);
        const { error } = await db.from("wishlists").upsert({ product_id: pending }, { onConflict: "user_id,product_id", ignoreDuplicates: true });
        if (!error) toast("Saved to wishlist");
      }
      const { data, error } = await db.from("wishlists").select("product_id").order("created_at", { ascending: false });
      if (!current) return;
      if (error) toast("Your wishlist could not be loaded. Please refresh the page.", "error");
      setSaved({ userId, ids: new Set((data ?? []).map((row) => row.product_id as string)) });
    })();
    return () => {
      current = false;
    };
  }, [userId, toast]);

  const toggle = useCallback(
    async (productId: string) => {
      if (!supabase) return toast(NOT_CONNECTED, "error");
      if (!userId) {
        sessionStorage.setItem(PENDING, productId);
        toast("Sign in to save products to your wishlist");
        navigate(`/login?next=${encodeURIComponent(location.pathname + location.search)}`);
        return;
      }
      const remove = ids.has(productId);
      const apply = (add: boolean) =>
        setSaved((s) => {
          if (s?.userId !== userId) return s;
          const rest = [...s.ids].filter((id) => id !== productId);
          return { userId, ids: new Set(add ? [productId, ...rest] : rest) };
        });
      apply(!remove);
      const table = supabase.from("wishlists");
      const { error } = remove
        ? await table.delete().eq("user_id", userId).eq("product_id", productId)
        : await table.upsert({ product_id: productId }, { onConflict: "user_id,product_id", ignoreDuplicates: true });
      if (error) {
        apply(remove);
        toast("Your wishlist could not be updated. Please try again.", "error");
      } else {
        toast(remove ? "Removed from wishlist" : "Saved to wishlist");
      }
    },
    [ids, userId, navigate, location, toast],
  );

  const value = useMemo(() => ({ ids, loading: Boolean(supabase && userId && saved?.userId !== userId), toggle }), [ids, userId, saved, toggle]);
  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}
