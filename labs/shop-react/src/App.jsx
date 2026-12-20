import { money } from "./utils";
import {
  BrowserRouter,
  Link,
  NavLink,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
} from "react-router";
import { ShopProvider } from "./context";
import { useShop } from "./useShop";
import { useState } from "react";
import Footer from "./components/Footer";
import {
  CatalogPage,
  ProductPage,
  CartPage,
  CheckoutPage,
  LoginPage,
  RegisterPage,
  ProfilePage,
  OrdersPage,
  OrderPage,
  NotFoundPage,
} from "./pages";
import "./App.css";
function Layout() {
  const [year] = useState(() => new Date().getFullYear());
  const { cart, user, logout, catalogStats, cartTotal } = useShop();
  const count = cart.reduce((n, r) => n + r.quantity, 0);
  return (
    <>
      <header className="header">
        <nav className="container nav">
          <Link className="brand" to="/">
            <span className="brand-icon">т</span>ТехноМаркет
            <small>ТЕХНИКА ДЛЯ КАЖДОГО ДНЯ</small>
          </Link>
          <NavLink to="/">Каталог</NavLink>
          <span className="header-count">
            {catalogStats?.total_count ?? "…"} товаров ·{" "}
            {catalogStats?.available_count ?? "…"} в наличии
          </span>
          <NavLink className="cart-link" to="/cart">
            Корзина <span>{count}</span>
            <strong>{cartTotal === null ? "…" : money(cartTotal)}</strong>
          </NavLink>
          {user ? (
            <>
              <NavLink to="/orders">Мои заказы</NavLink>
              <NavLink to="/profile">
                {user.first_name || user.username}
              </NavLink>
              <button className="text-button" onClick={logout}>
                Выйти
              </button>
            </>
          ) : (
            <NavLink to="/login">Войти</NavLink>
          )}
        </nav>
      </header>
      <main className="container">
        <Outlet />
      </main>
      <Footer shopName="ТехноМаркет" year={year} />
    </>
  );
}
function RequireAuth() {
  const { user, checking, authError, retryAuth } = useShop(),
    location = useLocation();
  if (checking) return <p role="status">Проверяем вход…</p>;
  if (authError)
    return (
      <div className="empty" role="alert">
        <p>Не удалось проверить вход: {authError.message}</p>
        <button onClick={retryAuth}>Повторить</button>
      </div>
    );
  return user ? (
    <Outlet />
  ) : (
    <Navigate
      to="/login"
      replace
      state={{ from: location.pathname + location.search }}
    />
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
            <Route path="login" element={<LoginPage />} />
            <Route path="register" element={<RegisterPage />} />
            <Route element={<RequireAuth />}>
              <Route path="checkout" element={<CheckoutPage />} />
              <Route path="profile" element={<ProfilePage />} />
              <Route path="orders" element={<OrdersPage />} />
              <Route path="orders/:orderId" element={<OrderPage />} />
            </Route>
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </ShopProvider>
    </BrowserRouter>
  );
}
