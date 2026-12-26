import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { Spinner } from "./components/ui";
import { AuthProvider } from "./context/Auth";
import { CatalogProvider } from "./context/Catalog";
import { ToastProvider } from "./context/Toast";
import { WishlistProvider } from "./context/Wishlist";
import { AuthCallback, ForgotPassword, Login, ResetPassword, Signup } from "./pages/Account";
import { Contact } from "./pages/Contact";
import { Home } from "./pages/Home";
import { AffiliateDisclosure, About, Articles, Faq, HowItWorks, NotFound, Privacy, Terms } from "./pages/Info";
import { ProductPage } from "./pages/ProductPage";
import { Brands, CategoryPage, Deals, Search } from "./pages/Results";
import { Wishlist } from "./pages/Wishlist";

// Same website, but visitors never download the admin code.
const Admin = lazy(() => import("./pages/admin/Admin"));

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <CatalogProvider>
          <WishlistProvider>
            <Suspense fallback={<Spinner label="Loading…" />}>
              <Routes>
                <Route path="/admin/*" element={<Admin />} />
                <Route element={<Layout />}>
                  <Route index element={<Home />} />
                  <Route path="search" element={<Search />} />
                  <Route path="category/:slug" element={<CategoryPage />} />
                  <Route path="deals" element={<Deals />} />
                  <Route path="brands" element={<Brands />} />
                  <Route path="product/:slug" element={<ProductPage />} />
                  <Route path="wishlist" element={<Wishlist />} />
                  <Route path="login" element={<Login />} />
                  <Route path="signup" element={<Signup />} />
                  <Route path="forgot-password" element={<ForgotPassword />} />
                  <Route path="reset-password" element={<ResetPassword />} />
                  <Route path="auth/callback" element={<AuthCallback />} />
                  <Route path="about" element={<About />} />
                  <Route path="how-it-works" element={<HowItWorks />} />
                  <Route path="faq" element={<Faq />} />
                  <Route path="contact" element={<Contact />} />
                  <Route path="articles" element={<Articles />} />
                  <Route path="privacy" element={<Privacy />} />
                  <Route path="terms" element={<Terms />} />
                  <Route path="affiliate-disclosure" element={<AffiliateDisclosure />} />
                  <Route path="home" element={<Navigate to="/" replace />} />
                  <Route path="*" element={<NotFound />} />
                </Route>
              </Routes>
            </Suspense>
          </WishlistProvider>
        </CatalogProvider>
      </AuthProvider>
    </ToastProvider>
  );
}
