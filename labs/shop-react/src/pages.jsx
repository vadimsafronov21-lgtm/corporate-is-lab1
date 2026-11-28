import { precheckStock } from "./utils/stock";
import { useEffect, useMemo, useState } from "react";
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router";
import { useShop } from "./useShop";
import { useDocumentTitle, useRequest } from "./hooks";
import {
  filterParams,
  parseFilters,
  readJSON,
  remember,
  storageGet,
  storageSet,
  orderPayload,
} from "./utils/store";
import { money } from "./utils";
import ProductList from "./components/ProductList";
import Filters from "./components/Filters";
import Cart from "./components/Cart";
import CheckoutForm from "./components/CheckoutForm";
export function RequestError({ error, reload }) {
  return (
    <div className="empty" role="alert">
      <p>{error?.message || "Сервер недоступен. Проверьте подключение."}</p>
      {reload && <button onClick={reload}>Повторить</button>}
    </div>
  );
}
export function ProductSkeleton() {
  return (
    <div className="products" aria-label="Загрузка каталога" role="status">
      {Array.from({ length: 6 }, (_, i) => (
        <div className="product skeleton" key={i} />
      ))}
    </div>
  );
}
function Products({ products }) {
  const { cart, add } = useShop();
  return (
    <ProductList
      products={products}
      quantities={new Map(cart.map((r) => [r.productId, r.quantity]))}
      onAdd={(id) => add(products.find((p) => p.id === id))}
    />
  );
}
function Recent() {
  const [ids] = useState(() => {
    const v = readJSON(storageGet(localStorage, "technomarket-recent"), []);
    return Array.isArray(v)
      ? v.filter((id) => Number.isSafeInteger(id) && id > 0).slice(0, 4)
      : [];
  });
  const { api } = useShop(),
    [products, setProducts] = useState([]);
  useEffect(() => {
    const c = new AbortController();
    Promise.all(
      ids.map((id) =>
        api
          .request(`/catalog/products/${id}/`, { signal: c.signal })
          .catch(() => null),
      ),
    ).then((data) => {
      if (!c.signal.aborted) setProducts(data.filter(Boolean));
    });
    return () => {
      c.abort();
    };
  }, [ids, api]);
  return (
    products.length > 0 && (
      <aside className="recent">
        <h3>Вы смотрели</h3>
        {products.map((p) => (
          <Link key={p.id} to={`/products/${p.id}`}>
            {p.name}
          </Link>
        ))}
      </aside>
    )
  );
}
export function CatalogPage() {
  useDocumentTitle("Каталог");
  const [search, setSearch] = useSearchParams();
  const [saved] = useState(() =>
    parseFilters(
      readJSON(storageGet(sessionStorage, "technomarket-filters"), "") || "",
    ),
  );
  const [restored, setRestored] = useState(false);
  const filters = useMemo(() => parseFilters(search.toString()), [search]);
  const canonical = filterParams(filters).toString();
  useEffect(() => {
    if (!restored) {
      if (!search.toString() && filterParams(saved).toString())
        setSearch(filterParams(saved), { replace: true });
      // Complete the one-time storage/URL synchronization.
      // oxlint-disable-next-line react/set-state-in-effect
      setRestored(true);
    }
  }, [restored, saved, search, setSearch]);
  useEffect(() => {
    if (restored) {
      storageSet(sessionStorage, "technomarket-filters", canonical);
      if (search.toString() !== canonical)
        setSearch(canonical, { replace: true });
    }
  }, [canonical, restored, search, setSearch]);
  const result = useRequest(`/catalog/products/?${canonical}`),
    categories = useRequest("/catalog/categories/");
  useEffect(() => {
    if (result.error?.status === 404 && filters.page > 1)
      setSearch(filterParams({ ...filters, page: 1 }), { replace: true });
  }, [result.error, filters, setSearch]);
  const change = (next) => setSearch(filterParams({ ...next, page: 1 }));
  return (
    <>
      <section className="hero">
        <div>
          <span className="eyebrow">Для работы, учёбы и вдохновения</span>
          <h1>
            Технологии.
            <br />
            Ближе к тебе.
          </h1>
          <p>
            Всё для удобного рабочего места — от первого ноутбука до деталей,
            которые делают день лучше.
          </p>
          <a className="button" href="#catalog">
            Выбрать своё →
          </a>
          <span className="hero-note">−10% по STUDENT10</span>
        </div>
        <div className="hero-art">
          <img src="/products/laptop.svg" alt="Ноутбук" />
          <span>УЧИСЬ. СОЗДАВАЙ. ДВИГАЙСЯ.</span>
        </div>
      </section>
      <section id="catalog" className="section">
        <span className="eyebrow">Твой следующий апгрейд</span>
        <h2>Выбирай под свои задачи</h2>
        <Filters
          value={filters}
          onChange={change}
          categories={categories.data || []}
          onReset={() => change(parseFilters(""))}
        />
        {categories.error && <RequestError {...categories} />}
        <Recent />
        {result.loading ? (
          <ProductSkeleton />
        ) : result.error ? (
          <RequestError {...result} />
        ) : (
          <>
            <p className="muted">
              Найдено {result.data.count} из{" "}
              {result.data.total_count ?? result.data.count} товаров
            </p>
            {result.data.results.length ? (
              <Products products={result.data.results} />
            ) : (
              <div className="empty">
                Ничего не найдено.{" "}
                <button onClick={() => change(parseFilters(""))}>
                  Сбросить фильтры
                </button>
              </div>
            )}
            <nav className="pagination" aria-label="Страницы каталога">
              {Array.from(
                { length: Math.ceil(result.data.count / 8) },
                (_, i) => (
                  <Link
                    key={i}
                    aria-current={filters.page === i + 1 ? "page" : undefined}
                    to={`/?${filterParams({ ...filters, page: i + 1 })}`}
                  >
                    {i + 1}
                  </Link>
                ),
              )}
            </nav>
          </>
        )}
      </section>
    </>
  );
}
function Related({ product }) {
  const result = useRequest(
    `/catalog/products/?category=${encodeURIComponent(product.category)}`,
  );
  return (
    <section className="section">
      <h2>Похожие товары</h2>
      {result.loading ? (
        <ProductSkeleton />
      ) : result.error ? (
        <RequestError {...result} />
      ) : (
        <Products
          products={result.data.results
            .filter((p) => p.id !== product.id)
            .slice(0, 3)}
        />
      )}
    </section>
  );
}
export function ProductPage() {
  const { productId } = useParams(),
    result = useRequest(`/catalog/products/${encodeURIComponent(productId)}/`),
    { add } = useShop();
  useDocumentTitle(result.data?.name || "Товар");
  useEffect(() => {
    if (result.data) {
      const ids = readJSON(storageGet(localStorage, "technomarket-recent"), []);
      storageSet(
        localStorage,
        "technomarket-recent",
        remember(ids, result.data.id),
      );
    }
  }, [result.data]);
  if (result.loading) return <ProductSkeleton />;
  if (result.error) return <RequestError {...result} />;
  const p = result.data;
  return (
    <>
      <nav className="breadcrumbs" aria-label="Хлебные крошки">
        <Link to="/">Каталог</Link> /{" "}
        <Link to={`/?category=${p.category}`}>{p.category_name}</Link> /{" "}
        {p.name}
      </nav>
      <section className="detail">
        <img src={p.image || "/no-image.svg"} alt={p.name} />
        <div>
          <h1>{p.name}</h1>
          <p>{p.description || "Описание пока не добавлено."}</p>
          <p className="product-price">{money(p.price)}</p>
          <p>{p.stock ? `В наличии: ${p.stock} шт.` : "Нет в наличии"}</p>
          <button disabled={!p.stock} onClick={() => add(p)}>
            В корзину +
          </button>{" "}
          <Link to="/cart">Открыть корзину</Link>
        </div>
      </section>
      <Related key={p.id} product={p} />
    </>
  );
}
function useCartProducts() {
  const { api, cart } = useShop();
  const ids = cart.map((r) => r.productId).join(",");
  const [version, setVersion] = useState(0),
    [state, setState] = useState({ products: [], loading: true, error: null });
  useEffect(() => {
    const c = new AbortController();
    // Mirror the lifecycle of the external cart-product request.
    // oxlint-disable-next-line react/set-state-in-effect
    setState((old) => ({ ...old, loading: true, error: null }));
    Promise.all(
      ids
        .split(",")
        .filter(Boolean)
        .map((id) =>
          api
            .request(`/catalog/products/${id}/`, { signal: c.signal })
            .catch((error) => {
              if (error.status === 404)
                return {
                  id: Number(id),
                  name: "Товар больше недоступен",
                  price: 0,
                  stock: 0,
                };
              throw error;
            }),
        ),
    )
      .then((products) => {
        if (!c.signal.aborted)
          setState({ products, loading: false, error: null });
      })
      .catch((error) => {
        if (!c.signal.aborted && error.name !== "AbortError")
          setState({ products: [], loading: false, error });
      });
    return () => {
      c.abort();
    };
  }, [ids, api, version]);
  return { ...state, reload: () => setVersion((v) => v + 1) };
}
export function CartPage() {
  useDocumentTitle("Корзина");
  const { cart, setCart } = useShop(),
    result = useCartProducts();
  if (result.loading) return <ProductSkeleton />;
  if (result.error) return <RequestError {...result} />;
  const byId = new Map(result.products.map((p) => [p.id, p])),
    rows = cart
      .map((r) => ({ ...r, product: byId.get(r.productId) }))
      .filter((r) => r.product),
    total = rows.reduce(
      (sum, r) => sum + Number(r.product.price) * r.quantity,
      0,
    );
  return (
    <>
      <Cart
        rows={rows}
        total={total}
        onSetQuantity={(id, q) =>
          setCart((old) =>
            old.map((r) =>
              r.productId === id
                ? {
                    ...r,
                    quantity: Math.min(
                      Math.max(1, byId.get(id).stock),
                      Math.max(1, Math.floor(Number(q) || 1)),
                    ),
                  }
                : r,
            ),
          )
        }
        onRemove={(id) =>
          setCart((old) => old.filter((r) => r.productId !== id))
        }
        onClear={() => setCart([])}
      />
      {rows.some((r) => r.quantity > r.product.stock) && (
        <p role="alert">
          Остатки изменились. Уменьшите количество или удалите недоступные
          товары.
        </p>
      )}
      <Link className="button" to="/checkout">
        К оформлению →
      </Link>{" "}
      <Link to="/">Продолжить покупки</Link>
    </>
  );
}
export function CheckoutPage() {
  useDocumentTitle("Оформление заказа");
  const { api, cart, setCart, user } = useShop(),
    result = useCartProducts(),
    navigate = useNavigate();
  async function place(values) {
    await precheckStock(api, cart);
    const order = await api.request("/orders/", {
      method: "POST",
      auth: true,
      body: orderPayload(values, cart),
    });
    setCart([]);
    navigate(`/orders/${order.id}`, { state: { created: true } });
  }
  if (result.loading) return <ProductSkeleton />;
  if (result.error) return <RequestError {...result} />;
  const total = cart.reduce(
    (sum, row) =>
      sum +
      Number(result.products.find((p) => p.id === row.productId)?.price || 0) *
        row.quantity,
    0,
  );
  return (
    <CheckoutForm
      total={total}
      disabled={!cart.length}
      onPlaceOrder={place}
      user={user}
    />
  );
}
function Field({
  name,
  label,
  values,
  setValues,
  errors,
  type = "text",
  readOnly = false,
}) {
  const error = errors?.[name];
  return (
    <label>
      {label}
      <input
        name={name}
        type={type}
        required
        value={values[name] || ""}
        readOnly={readOnly}
        onChange={(e) => setValues({ ...values, [name]: e.target.value })}
        aria-invalid={!!error}
        aria-describedby={error ? `error-${name}` : undefined}
      />
      {error && (
        <span className="field-error" id={`error-${name}`}>
          {Array.isArray(error) ? error.join(" ") : error}
        </span>
      )}
    </label>
  );
}
function AuthPage({ register = false }) {
  useDocumentTitle(register ? "Регистрация" : "Вход");
  const { api, login } = useShop(),
    [values, setValues] = useState({
      username: "",
      password: "",
      email: "",
      first_name: "",
      last_name: "",
    }),
    [error, setError] = useState(null),
    [pending, setPending] = useState(false),
    navigate = useNavigate(),
    location = useLocation();
  const from = location.state?.from;
  const target =
    typeof from === "string" && from.startsWith("/") && !from.startsWith("//")
      ? from
      : "/";
  async function submit(e) {
    e.preventDefault();
    setPending(true);
    setError(null);
    try {
      if (register)
        await api.request("/auth/register/", { method: "POST", body: values });
      await login({ username: values.username, password: values.password });
      navigate(target, { replace: true });
    } catch (err) {
      setError(err);
    } finally {
      setPending(false);
    }
  }
  return (
    <section className="section narrow">
      <h1>{register ? "Регистрация" : "Вход"}</h1>
      <form className="checkout" onSubmit={submit}>
        <Field
          name="username"
          label="Имя пользователя"
          {...{ values, setValues }}
          errors={error?.data}
        />
        <Field
          name="password"
          label="Пароль"
          type="password"
          {...{ values, setValues }}
          errors={error?.data}
        />
        {register &&
          ["email", "first_name", "last_name"].map((key, i) => (
            <Field
              key={key}
              name={key}
              label={["Электронная почта", "Имя", "Фамилия"][i]}
              type={key === "email" ? "email" : "text"}
              {...{ values, setValues }}
              errors={error?.data}
            />
          ))}
        {error && (
          <p role="alert" className="field-error">
            {error.message}
          </p>
        )}
        <button disabled={pending}>
          {pending ? "Подождите…" : register ? "Зарегистрироваться" : "Войти"}
        </button>
        <p>
          <Link to={register ? "/login" : "/register"} state={{ from: target }}>
            {register ? "Уже есть аккаунт? Войти" : "Создать аккаунт"}
          </Link>
        </p>
      </form>
    </section>
  );
}
export function LoginPage() {
  return <AuthPage />;
}
export function RegisterPage() {
  return <AuthPage register />;
}
export function ProfilePage() {
  useDocumentTitle("Профиль");
  const { api, user, setUser } = useShop(),
    [values, setValues] = useState(() => ({ ...user })),
    [error, setError] = useState(null),
    [pending, setPending] = useState(false),
    [saved, setSaved] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setPending(true);
    setSaved(false);
    setError(null);
    try {
      const updated = await api.request("/auth/me/", {
        method: "PATCH",
        auth: true,
        body: {
          email: values.email,
          first_name: values.first_name,
          last_name: values.last_name,
        },
      });
      setUser(updated);
      setSaved(true);
    } catch (err) {
      setError(err);
    } finally {
      setPending(false);
    }
  }
  return (
    <section className="section narrow">
      <h1>Профиль</h1>
      <form className="checkout" onSubmit={submit}>
        <p>{user.username}</p>
        {["first_name", "last_name", "email"].map((key, i) => (
          <Field
            key={key}
            name={key}
            label={["Имя", "Фамилия", "Электронная почта"][i]}
            type={key === "email" ? "email" : "text"}
            {...{ values, setValues }}
            errors={error?.data}
          />
        ))}
        {error && <p role="alert">{error.message}</p>}
        {saved && (
          <p className="success" role="status">
            Профиль сохранён.
          </p>
        )}
        <button disabled={pending}>
          {pending ? "Сохраняем…" : "Сохранить"}
        </button>
      </form>
    </section>
  );
}
export function OrdersPage() {
  useDocumentTitle("Мои заказы");
  const result = useRequest("/orders/", true);
  return (
    <section className="section">
      <h1>Мои заказы</h1>
      {result.loading ? (
        <p role="status">Загрузка…</p>
      ) : result.error ? (
        <RequestError {...result} />
      ) : result.data.length ? (
        <div className="checkout">
          {result.data.map((order) => (
            <p key={order.id}>
              <Link to={`/orders/${order.id}`}>Заказ №{order.id}</Link> ·{" "}
              {order.status_display} · {money(order.total)} ·{" "}
              {new Date(order.created_at).toLocaleDateString("ru-RU")}
            </p>
          ))}
        </div>
      ) : (
        <div className="empty">
          У вас пока нет заказов. <Link to="/">Перейти в каталог</Link>
        </div>
      )}
    </section>
  );
}
export function OrderPage() {
  const { orderId } = useParams(),
    { api } = useShop(),
    result = useRequest(`/orders/${encodeURIComponent(orderId)}/`, true),
    [pending, setPending] = useState(false),
    [error, setError] = useState(null),
    location = useLocation();
  useDocumentTitle(`Заказ №${orderId}`);
  async function cancel() {
    setPending(true);
    setError(null);
    try {
      await api.request(`/orders/${orderId}/cancel/`, {
        method: "POST",
        auth: true,
      });
      result.reload();
    } catch (err) {
      setError(err);
    } finally {
      setPending(false);
    }
  }
  if (result.loading) return <p role="status">Загрузка заказа…</p>;
  if (result.error) return <RequestError {...result} />;
  const o = result.data;
  return (
    <section className="section">
      <Link to="/orders">← Мои заказы</Link>
      <h1>Заказ №{o.id}</h1>
      {location.state?.created && (
        <p className="success" role="status">
          Заказ оформлен. Корзина очищена.
        </p>
      )}
      <div className="checkout">
        <h2>{o.status_display}</h2>
        <p>
          {o.name} · {o.email} · {o.phone}
        </p>
        <p>{o.address}</p>
        {o.comment && <p>{o.comment}</p>}
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Товар</th>
                <th>Цена</th>
                <th>Количество</th>
                <th>Сумма</th>
              </tr>
            </thead>
            <tbody>
              {o.items.map((item) => (
                <tr key={item.id}>
                  <td>{item.name}</td>
                  <td>{money(item.price)}</td>
                  <td>{item.quantity}</td>
                  <td>{money(item.line_total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          Подытог: {money(o.subtotal)} · Скидка: {money(o.discount)}
        </p>
        <h3>Итого: {money(o.total)}</h3>
        {o.status === "new" && (
          <button disabled={pending} onClick={cancel}>
            {pending ? "Отменяем…" : "Отменить заказ"}
          </button>
        )}
        {error && (
          <p role="alert" className="field-error">
            {error.message}
          </p>
        )}
      </div>
    </section>
  );
}
export function NotFoundPage() {
  useDocumentTitle("Страница не найдена");
  return (
    <section className="empty">
      <h1>Страница не найдена</h1>
      <Link to="/">В каталог</Link>
    </section>
  );
}
