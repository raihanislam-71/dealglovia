import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { fetchCatalog } from "../lib/catalog";
import type { CatalogData } from "../lib/types";

interface Catalog {
  data: CatalogData;
  status: "loading" | "ready" | "error";
  reload: () => Promise<void>;
}

const EMPTY: CatalogData = { categories: [], brands: [], sections: [], products: [] };
const CatalogContext = createContext<Catalog>({ data: EMPTY, status: "loading", reload: async () => {} });
export const useCatalog = () => useContext(CatalogContext);

export function CatalogProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState(EMPTY);
  const [status, setStatus] = useState<Catalog["status"]>("loading");
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const request = ++latest.current;
    setStatus((s) => (s === "error" ? "loading" : s));
    try {
      const next = await fetchCatalog();
      if (request !== latest.current) return;
      setData(next);
      setStatus("ready");
    } catch (error) {
      console.error("Catalog could not be loaded", error);
      if (request === latest.current) setStatus((s) => (s === "ready" ? s : "error"));
    }
  }, []);

  useEffect(() => void reload(), [reload]);
  const value = useMemo(() => ({ data, status, reload }), [data, status, reload]);
  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}
