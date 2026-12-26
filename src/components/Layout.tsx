import { useEffect } from "react";
import { Outlet, useLocation, useNavigationType } from "react-router-dom";
import { useCatalog } from "../context/Catalog";
import { CookieConsent } from "./CookieConsent";
import { Footer } from "./Footer";
import { Header } from "./Header";
import { Icon } from "./Icon";

export function Layout() {
  const { status, reload } = useCatalog();
  const { pathname } = useLocation();
  const navigation = useNavigationType();

  useEffect(() => {
    if (navigation !== "POP") window.scrollTo(0, 0);
  }, [pathname, navigation]);

  return (
    <div className="min-h-screen flex flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-light-surface-bright focus:px-4 focus:py-2 focus:rounded-DEFAULT">
        Skip to content
      </a>
      <Header />
      <main id="main" className="flex-1">
        {status === "error" && (
          <div className="page !pb-0">
            <div role="alert" className="card p-8 text-center flex flex-col items-center gap-3">
              <Icon name="wifi_off" className="text-[36px] text-warning" />
              <p className="font-headline text-title-lg">Unable to fetch live retailer prices</p>
              <p className="text-body-md text-light-on-surface-variant max-w-md">You appear to be offline or our price service did not answer. Check your connection and try again.</p>
              <button type="button" className="btn-primary" onClick={reload}>
                <Icon name="refresh" className="text-[18px]" /> Retry
              </button>
            </div>
          </div>
        )}
        <Outlet />
      </main>
      <Footer />
      <CookieConsent />
    </div>
  );
}
