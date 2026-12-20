import { useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useShop } from "./useShop";
import { useRequest, useDocumentTitle } from "./hooks";
import { money, orderTitle, statuses, checkoutPayload } from "./domain";
import { cartDetails, useCartProducts, usePromo } from "./cartHooks";
import { Field, Failure, Result } from "./ui";
export default function Orders({ mode }) {
  return mode === "checkout" ? (
    <Checkout />
  ) : mode === "detail" ? (
    <OrderDetail />
  ) : (
    <OrderList />
  );
}
function Checkout() {
  useDocumentTitle("Оформление");
  const { api, cart, setCart, promo, setPromo, user } = useShop(),
    navigate = useNavigate(),
    products = useCartProducts(),
    rows = products.data ? cartDetails(cart, products.data) : [],
    subtotal = products.data
      ? rows.reduce((n, r) => n + Number(r.product.price) * r.quantity, 0)
      : null,
    { result, checking } = usePromo(subtotal),
    [values, setValues] = useState({
      name: user.first_name || "",
      phone: user.phone || "",
      email: user.email || "",
      address: "",
      comment: "",
    }),
    [errors, setErrors] = useState({}),
    [error, setError] = useState(null),
    [busy, setBusy] = useState(false),
    lock = useRef(false);
  async function submit(e) {
    e.preventDefault();
    if (lock.current) return;
    const next = {};
    if (values.name.trim().length < 2)
      next.name = "Имя должно содержать хотя бы два символа.";
    const digits = values.phone.replace(/\D/g, "");
    if (digits.length < 10 || digits.length > 15)
      next.phone = "От 10 до 15 цифр.";
    if (!/^\S+@\S+\.\S+$/.test(values.email)) next.email = "Укажите почту.";
    if (values.address.trim().length < 5)
      next.address = "Укажите полный адрес (от 5 символов).";
    setErrors(next);
    if (
      Object.keys(next).length ||
      !rows.length ||
      rows.some((r) => !r.valid) ||
      checking ||
      (promo && result?.error)
    )
      return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      const order = await api.request("/orders/", {
        method: "POST",
        auth: true,
        body: checkoutPayload(values, cart, promo),
      });
      setCart([]);
      setPromo("");
      navigate(`/orders/${order.id}`, { replace: true });
    } catch (err) {
      setError(err);
      setErrors(err.data || {});
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  if (!cart.length)
    return (
      <p className="notice">
        Корзина пуста. <Link to="/">В каталог</Link>
      </p>
    );
  return (
    <>
      <h1>Оформление заказа</h1>
      <Result result={products}>
        {() => (
          <div className="checkout">
            <form onSubmit={submit}>
              {[
                ["name", "Имя", "text"],
                ["phone", "Телефон", "tel"],
                ["email", "Электронная почта", "email"],
                ["address", "Адрес доставки", "text"],
                ["comment", "Комментарий", "text"],
              ].map(([key, label, type]) => (
                <Field
                  key={key}
                  label={label}
                  type={type}
                  required={key !== "comment"}
                  maxLength={
                    key === "comment"
                      ? 1000
                      : key === "address"
                        ? 300
                        : key === "phone"
                          ? 30
                          : 150
                  }
                  value={values[key]}
                  onChange={(e) =>
                    setValues((v) => ({ ...v, [key]: e.target.value }))
                  }
                  error={errors[key]}
                />
              ))}
              {error && (
                <>
                  <Failure error={error} />
                  {errors.items && (
                    <p className="error">{JSON.stringify(errors.items)}</p>
                  )}
                  {errors.promo_code && (
                    <p className="error">{errors.promo_code}</p>
                  )}
                </>
              )}
              <button
                disabled={
                  busy ||
                  rows.some((r) => !r.valid) ||
                  checking ||
                  !!(promo && result?.error)
                }
              >
                {busy ? "Оформляем…" : "Подтвердить заказ"}
              </button>
            </form>
            <aside className="summary">
              <h2>Проверка заказа</h2>
              {rows.map((r) => (
                <p key={r.variantId}>
                  {r.product.name} / {r.variant?.size || "недоступен"} ×{" "}
                  {r.quantity}
                  {!r.valid && (
                    <span className="error"> — недостаточный остаток</span>
                  )}
                </p>
              ))}
              <p>
                Остатки проверяются по каждому размеру. Цена и скидка
                рассчитываются сервером.
              </p>
              <strong>
                {money(result && !result.error ? result.total : subtotal)}
              </strong>
              {checking && <p role="status">Перепроверяем промокод…</p>}
              {result?.error && <Failure error={result.error} />}
              <p>
                <Link to="/cart">Изменить корзину и промокод</Link>
              </p>
            </aside>
          </div>
        )}
      </Result>
    </>
  );
}
function OrderList() {
  useDocumentTitle("Мои заказы");
  const result = useRequest("/orders/", true);
  return (
    <>
      <h1>Мои заказы</h1>
      <Result result={result}>
        {(orders) =>
          orders.length ? (
            <div className="stack">
              {orders.map((o) => (
                <Link
                  className="notice order-link"
                  key={o.id}
                  to={`/orders/${o.id}`}
                >
                  <strong>Заказ №{o.id}</strong>
                  <span>{statuses[o.status] || o.status}</span>
                  <span>{money(o.total)}</span>
                </Link>
              ))}
            </div>
          ) : (
            <p className="notice">
              У вас пока нет заказов. <Link to="/">Начать покупки</Link>
            </p>
          )
        }
      </Result>
    </>
  );
}
function OrderDetail() {
  const { orderId } = useParams(),
    { api } = useShop(),
    result = useRequest(`/orders/${orderId}/`, true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(null),
    lock = useRef(false);
  useDocumentTitle(`Заказ №${orderId}`);
  async function cancel() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      await api.request(`/orders/${orderId}/cancel/`, {
        auth: true,
        method: "POST",
      });
      result.reload();
    } catch (e) {
      setError(e);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <Result result={result}>
      {(o) => (
        <>
          <Link to="/orders">← Мои заказы</Link>
          <h1>Заказ №{o.id}</h1>
          <p className="status">{statuses[o.status] || o.status}</p>
          <p>
            {o.name} · {o.phone} · {o.email}
          </p>
          <p>{o.address}</p>
          <div className="stack">
            {o.items.map((r, i) => (
              <div className="cart-row" key={r.id || i}>
                <strong>{orderTitle(r)}</strong>
                <span>
                  Размер {r.size} × {r.quantity}
                </span>
                <span>
                  {money(r.line_total || Number(r.price) * r.quantity)}
                </span>
              </div>
            ))}
          </div>
          <h2>Итого: {money(o.total)}</h2>
          {Number(o.discount) > 0 && (
            <p>
              Скидка {money(o.discount)} · {o.promo_code}
            </p>
          )}
          {error && <Failure error={error} />}{" "}
          {o.status === "new" && (
            <button disabled={busy} onClick={cancel}>
              {busy ? "Отменяем…" : "Отменить заказ"}
            </button>
          )}
        </>
      )}
    </Result>
  );
}
