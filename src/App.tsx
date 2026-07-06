import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { CartProvider } from "@/contexts/CartContext";
import { AuthProvider } from "@/contexts/AuthContext";
import { SectionProvider } from "@/contexts/SectionContext";
import Index from "./pages/Index";
import Checkout from "./pages/Checkout";
import OrderSuccess from "./pages/OrderSuccess";
import AdminLogin from "./pages/AdminLogin";
import Admin from "./pages/Admin";
import PackingSlip from "./pages/PackingSlip";
import Contact from "./pages/Contact";
import ProductPage from "./pages/ProductPage";
import About from "./pages/About";
import Policy from "./pages/Policy";
import ScrollToTop from "./components/ScrollToTop";
import NotFound from "./pages/NotFound";
import ProductsPage from "./pages/ProductsPage";
import Account from "./pages/Account";
// import Test from "./test/Test";
import ResetPassword from "./pages/ResetPassword";
import EmailVerified from "./pages/EmailVerified";
import { ROUTES } from "./lib/urls";

const queryClient = new QueryClient();

export const URL_ROUTES = {
  ROOT: ROUTES.home,
  HERO_PRODUCTS: "/baby-produkter",
  DOG_PRODUCTS: "/hunde-produkter",
  ABOUT: "/historien",
  CHECKOUT: ROUTES.checkout,
  ORDER_SUCCESS: ROUTES.orderSuccess,
  ADMIN_LOGIN: "/admin-login",
  ADMIN_DASHBOARD: "/admin",
  CONTACT: ROUTES.contact,
  MY_ACCOUNT: "/konto",
  PACKAGING: "/packing-slip/:orderId",
  PRODUCT_MODEL: "/produkt/:slug",
  ALL_PRODUCT: ROUTES.products,
  ABOUT_SECTION: "/om-oss/:slug",
  POLICY: "/retningslinjer/:slug",
  NOT_FOUND: "*",
  RESET_PASSWORD: "/reset-password",
  EMAIL_VERIFIED: "/email-verified",
} as const;

const routeConfig = [
  { path: URL_ROUTES.ROOT, element: <Index /> },
  { path: URL_ROUTES.HERO_PRODUCTS, element: <Index /> },
  { path: URL_ROUTES.DOG_PRODUCTS, element: <Index /> },
  { path: URL_ROUTES.ABOUT, element: <Index /> },
  { path: URL_ROUTES.CHECKOUT, element: <Checkout /> },
  { path: URL_ROUTES.ORDER_SUCCESS, element: <OrderSuccess /> },
  { path: URL_ROUTES.ADMIN_LOGIN, element: <AdminLogin /> },
  { path: URL_ROUTES.ADMIN_DASHBOARD, element: <Admin /> },
  { path: URL_ROUTES.CONTACT, element: <Contact /> },
  { path: URL_ROUTES.MY_ACCOUNT, element: <Account /> },
  { path: URL_ROUTES.PACKAGING, element: <PackingSlip /> },
  { path: URL_ROUTES.PRODUCT_MODEL, element: <ProductPage /> },
  { path: URL_ROUTES.ALL_PRODUCT, element: <ProductsPage /> },
  { path: URL_ROUTES.ABOUT_SECTION, element: <About /> },
  { path: URL_ROUTES.POLICY, element: <Policy /> },
  { path: URL_ROUTES.NOT_FOUND, element: <NotFound /> },
  // { path: URL_ROUTES.TEST, element: <Test /> },
  { path: URL_ROUTES.RESET_PASSWORD, element: <ResetPassword /> },
  { path: URL_ROUTES.EMAIL_VERIFIED, element: <EmailVerified /> },
];

const AppRoutes = () => {
  const location = useLocation();
  const state = (location.state ?? {}) as { background?: Location };
  const background = state.background;

  return (
    <>
      <ScrollToTop />
      <Routes location={background || location}>
        {routeConfig.map(({ path, element }) => (
          <Route key={path} path={path} element={element} />
        ))}
      </Routes>

      {background && (
        <Routes>
          <Route path={URL_ROUTES.PRODUCT_MODEL} element={<ProductPage />} />
        </Routes>
      )}
    </>
  );
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <CartProvider>
            <SectionProvider>
              <AppRoutes />
            </SectionProvider>
          </CartProvider>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
