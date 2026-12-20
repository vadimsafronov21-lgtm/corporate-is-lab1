import { lazy, Suspense, useEffect, useState } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Outlet,
  Navigate,
  Link,
  NavLink,
  useLocation,
} from "react-router";
import { ShopProvider } from "./context";
import { useShop } from "./useShop";
import { useDocumentTitle } from "./hooks";
import { access, read, save } from "./domain";
import { ErrorBoundary, Failure, Skeleton } from "./ui";
import { CatalogPage, ProductPage, CartPage } from "./shop";
import "./App.css";
const Auth = lazy(() => import("./account"));
const Orders = lazy(() => import("./orders"));
const Staff = lazy(() => import("./staff"));
function Theme() {
  const [theme, setTheme] = useState(() => read("sport-theme", "system"));
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      document.documentElement.dataset.theme =
        theme === "system" ? (media.matches ? "dark" : "light") : theme;
    };
    apply();
    media.addEventListener("change", apply);
    save("sport-theme", theme);
    return () => media.removeEventListener("change", apply);
  }, [theme]);
  return (
    <label className="theme">
      Тема
      <select value={theme} onChange={(e) => setTheme(e.target.value)}>
        <option value="system">Системная</option>
        <option value="light">Светлая</option>
        <option value="dark">Тёмная</option>
      </select>
    </label>
  );
}
function Layout() {
  const { cart, user, logout } = useShop();
  const location = useLocation();
  return (
    <>
      <header>
        <nav className="shell">
          <Link className="brand" to="/">
            SPORT<span>SHIFT</span>
          </Link>
          <NavLink to="/">Каталог</NavLink>
          <NavLink to="/cart">
            Корзина ({cart.reduce((n, r) => n + r.quantity, 0)})
          </NavLink>
          {user ? (
            <>
              <NavLink to="/orders">Заказы</NavLink>
              <NavLink to="/profile">Профиль</NavLink>
              {user.is_manager && <NavLink to="/staff">Персонал</NavLink>}
              <button onClick={logout}>Выйти</button>
            </>
          ) : (
            <NavLink to="/login">Войти</NavLink>
          )}
          <Theme />
        </nav>
      </header>
      <main className="shell">
        <ErrorBoundary key={location.pathname}>
          <Suspense fallback={<Skeleton />}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </main>
      <footer className="shell">
        SPORTSHIFT · Движение начинается с тебя · Учебный магазин
      </footer>
    </>
  );
}
function Missing({ denied = false }) {
  useDocumentTitle(denied ? "Нет доступа" : "404 — Страница не найдена");
  return (
    <section>
      <h1>{denied ? "Нет доступа" : "404 — Страница не найдена"}</h1>
      {denied && <p>Это рабочее место доступно только сотруднику.</p>}
      <Link to="/">На главную</Link>
    </section>
  );
}
function Guard({ manager = false }) {
  const { user, checking, authError, retryAuth } = useShop(),
    location = useLocation();
  if (checking) return <Skeleton />;
  if (authError) return <Failure error={authError} reload={retryAuth} />;
  const result = access(user, manager);
  return result === "login" ? (
    <Navigate
      to="/login"
      state={{ from: location.pathname + location.search }}
      replace
    />
  ) : result === "denied" ? (
    <Missing denied />
  ) : (
    <Outlet />
  );
}
export default function App() {
  return (
    <BrowserRouter>
      <ShopProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<CatalogPage />} />
            <Route path="products/:productId" element={<ProductPage />} />
            <Route path="cart" element={<CartPage />} />
            <Route path="login" element={<Auth mode="login" />} />
            <Route path="register" element={<Auth mode="register" />} />
            <Route element={<Guard />}>
              <Route path="profile" element={<Auth mode="profile" />} />
              <Route path="checkout" element={<Orders mode="checkout" />} />
              <Route path="orders" element={<Orders mode="list" />} />
              <Route
                path="orders/:orderId"
                element={<Orders mode="detail" />}
              />
            </Route>
            <Route element={<Guard manager />}>
              <Route path="staff/*" element={<Staff />} />
            </Route>
            <Route path="*" element={<Missing />} />
          </Route>
        </Routes>
      </ShopProvider>
    </BrowserRouter>
  );
}
