import { useEffect, useRef, useState } from "react";
import {
  Routes,
  Route,
  Outlet,
  Link,
  NavLink,
  Navigate,
  useParams,
  useSearchParams,
  useNavigate,
} from "react-router";
import { useShop } from "./useShop";
import { useRequest, useDocumentTitle } from "./hooks";
import { money, orderTitle, statuses } from "./domain";
import { Field, Failure, Result } from "./ui";
function StaffLayout() {
  return (
    <section className="staff">
      <p className="eyebrow">РАБОЧЕЕ МЕСТО</p>
      <nav className="staff-nav">
        <NavLink to="/staff/orders">Заказы</NavLink>
        <NavLink to="/staff/products">Каталог</NavLink>
        <NavLink to="/staff/promos">Промокоды</NavLink>
      </nav>
      <Outlet />
    </section>
  );
}
export default function Staff() {
  return (
    <Routes>
      <Route element={<StaffLayout />}>
        <Route index element={<Navigate to="orders" replace />} />
        <Route path="orders" element={<StaffOrders />} />
        <Route path="products" element={<StaffProducts />} />
        <Route path="products/new" element={<ProductEditor />} />
        <Route path="products/:productId" element={<ProductLoader />} />
        <Route path="promos" element={<Promos />} />
        <Route
          path="*"
          element={
            <>
              <h1>404 — Страница персонала не найдена</h1>
              <Link to="/staff">Рабочее место</Link>
            </>
          }
        />
      </Route>
    </Routes>
  );
}
function StaffOrders() {
  useDocumentTitle("Обработка заказов");
  const [params, setParams] = useSearchParams(),
    result = useRequest(`/staff/orders/?${params}`, true);
  return (
    <>
      <h1>Обработка заказов</h1>
      <Field
        label="Статус заказа"
        value={params.get("status") || ""}
        onChange={(e) =>
          setParams(e.target.value ? { status: e.target.value } : {})
        }
      >
        <option value="">Все статусы</option>
        {Object.entries(statuses).map(([v, t]) => (
          <option key={v} value={v}>
            {t}
          </option>
        ))}
      </Field>
      <Result result={result}>
        {(orders) =>
          orders.length ? (
            <div className="stack">
              {orders.map((o) => (
                <StaffOrder key={o.id} order={o} reload={result.reload} />
              ))}
            </div>
          ) : (
            <p className="notice">Заказов с таким статусом пока нет.</p>
          )
        }
      </Result>
    </>
  );
}
function StaffOrder({ order: o, reload }) {
  const { api } = useShop(),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(null),
    lock = useRef(false);
  async function transition(status) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      await api.request(`/staff/orders/${o.id}/transition/`, {
        auth: true,
        method: "POST",
        body: { status },
      });
      reload();
    } catch (e) {
      setError(e);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <article className="notice">
      <h2>
        №{o.id} · {statuses[o.status]}
      </h2>
      <p>
        {o.name} · {o.phone} · {o.address}
      </p>
      <p>
        {o.items
          .map((r) => `${orderTitle(r)}, ${r.size} × ${r.quantity}`)
          .join("; ")}
      </p>
      <strong>{money(o.total)}</strong>
      <div className="actions">
        {(o.allowed_transitions || []).map((s) => (
          <button key={s} disabled={busy} onClick={() => transition(s)}>
            {statuses[s]}
          </button>
        ))}
      </div>
      {error && <Failure error={error} />}
    </article>
  );
}
function StaffProducts() {
  useDocumentTitle("Управление каталогом");
  const [params, setParams] = useSearchParams(),
    result = useRequest(`/staff/products/?${params}`, true);
  return (
    <>
      <h1>Каталог магазина</h1>
      <Link className="button" to="/staff/products/new">
        Добавить товар +
      </Link>
      <Result result={result}>
        {(data) => (
          <>
            <div className="stack">
              {data.results.map((p) => (
                <article key={p.id} className="cart-row">
                  <Link to={`/staff/products/${p.id}`}>{p.name}</Link>
                  <span>
                    {money(p.price)} · {p.stock} шт. ·{" "}
                    {p.is_active ? "Активен" : "Скрыт"}
                  </span>
                  <Link to={`/staff/products/${p.id}`}>Редактировать</Link>
                </article>
              ))}
            </div>
            <nav
              className="pagination"
              aria-label="Страницы каталога персонала"
            >
              {Array.from({ length: Math.ceil(data.count / 8) }, (_, i) => (
                <button
                  key={i}
                  onClick={() => setParams({ page: i + 1 })}
                  aria-current={
                    Number(params.get("page") || 1) === i + 1
                      ? "page"
                      : undefined
                  }
                >
                  {i + 1}
                </button>
              ))}
            </nav>
          </>
        )}
      </Result>
    </>
  );
}
function ProductLoader() {
  const { productId } = useParams(),
    result = useRequest(`/staff/products/${productId}/`, true);
  return (
    <Result result={result}>
      {(p) => <ProductEditor key={p.id} product={p} />}
    </Result>
  );
}
function ProductEditor({ product }) {
  useDocumentTitle(product ? "Редактирование товара" : "Новый товар");
  const { api } = useShop(),
    navigate = useNavigate(),
    cats = useRequest("/catalog/categories/"),
    brands = useRequest("/catalog/brands/"),
    [values, setValues] = useState({
      name: product?.name || "",
      slug: product?.slug || "",
      description: product?.description || "",
      price: product?.price || "",
      category: product?.category || "",
      brand: product?.brand || "",
      is_active: product?.is_active ?? true,
    }),
    [variants, setVariants] = useState(
      product?.variants || [{ size: "M", stock: 0 }],
    ),
    [image, setImage] = useState(null),
    [preview, setPreview] = useState(""),
    [errors, setErrors] = useState({}),
    [error, setError] = useState(null),
    [busy, setBusy] = useState(false),
    lock = useRef(false),
    created = useRef(product?.id);
  useEffect(() => {
    if (!image) return;
    const url = URL.createObjectURL(image);
    // Synchronize the object URL preview with the selected file.
    // oxlint-disable-next-line react/set-state-in-effect
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [image]);
  async function submit(e) {
    e.preventDefault();
    if (lock.current) return;
    const next = {};
    if (values.name.trim().length < 2) next.name = "Не меньше двух символов.";
    if (!/^[a-zA-Z0-9_-]+$/.test(values.slug))
      next.slug = "Латинские буквы, цифры, дефис или подчёркивание.";
    if (Number(values.price) <= 0) next.price = "Цена должна быть больше нуля.";
    if (!values.category) next.category = "Выберите категорию.";
    if (!values.brand) next.brand = "Выберите бренд.";
    const sizes = variants.map((v) => v.size.trim().toUpperCase());
    if (
      sizes.some((s) => !s) ||
      new Set(sizes).size !== sizes.length ||
      variants.some(
        (v) => !Number.isInteger(Number(v.stock)) || Number(v.stock) < 0,
      )
    )
      next.variants =
        "Размеры должны быть непустыми и уникальными, остатки — целыми числами от нуля.";
    setErrors(next);
    if (Object.keys(next).length) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      const form = new FormData();
      Object.entries(values).forEach(([k, v]) => form.append(k, String(v)));
      if (image) form.append("image", image);
      const p = await api.request(
        created.current
          ? `/staff/products/${created.current}/`
          : "/staff/products/",
        { auth: true, method: created.current ? "PATCH" : "POST", body: form },
      );
      created.current = p.id;
      const nextVariants = [...variants];
      for (let i = 0; i < nextVariants.length; i++) {
        const v = nextVariants[i];
        nextVariants[i] = await api.request(
          v.id ? `/staff/variants/${v.id}/` : "/staff/variants/",
          {
            auth: true,
            method: v.id ? "PATCH" : "POST",
            body: { product: p.id, size: sizes[i], stock: Number(v.stock) },
          },
        );
        setVariants([...nextVariants]);
      }
      navigate("/staff/products");
    } catch (err) {
      setError(err);
      setErrors(err.data || {});
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const change = (k) => (e) =>
    setValues((v) => ({ ...v, [k]: e.target.value }));
  return (
    <>
      <h1>{product ? "Редактировать товар" : "Добавить товар"}</h1>
      <form className="editor" onSubmit={submit}>
        {[
          ["name", "Название"],
          ["slug", "Адрес (slug)"],
          ["description", "Описание"],
          ["price", "Цена, ₽"],
        ].map(([key, label]) => (
          <Field
            key={key}
            label={label}
            type={key === "price" ? "number" : "text"}
            min={key === "price" ? "0.01" : undefined}
            step={key === "price" ? "0.01" : undefined}
            required={key !== "description"}
            maxLength={key === "description" ? 5000 : 200}
            value={values[key]}
            onChange={change(key)}
            error={errors[key]}
          />
        ))}
        <Field
          label="Категория"
          required
          value={values.category}
          onChange={change("category")}
          error={errors.category}
        >
          <option value="">Выберите категорию</option>
          {cats.data?.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Field>
        <Field
          label="Бренд"
          required
          value={values.brand}
          onChange={change("brand")}
          error={errors.brand}
        >
          <option value="">Выберите бренд</option>
          {brands.data?.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </Field>
        {cats.error && <Failure {...cats} />}{" "}
        {brands.error && <Failure {...brands} />}
        <label className="checkbox">
          <input
            type="checkbox"
            checked={values.is_active}
            onChange={(e) =>
              setValues((v) => ({ ...v, is_active: e.target.checked }))
            }
          />
          Показывать на витрине
        </label>
        <Field
          label="Фото товара"
          type="file"
          accept="image/*"
          onChange={(e) => setImage(e.target.files?.[0] || null)}
          error={errors.image}
        />
        {(preview || product?.image) && (
          <img
            className="preview"
            src={preview || product.image}
            alt="Предпросмотр фото товара"
          />
        )}
        <fieldset>
          <legend>Размеры и остатки</legend>
          {variants.map((v, i) => (
            <div className="variant-row" key={v.id || `new-${i}`}>
              <Field
                label="Размер"
                required
                maxLength="20"
                value={v.size}
                onChange={(e) =>
                  setVariants((old) =>
                    old.map((x, j) =>
                      j === i ? { ...x, size: e.target.value } : x,
                    ),
                  )
                }
              />
              <Field
                label="Остаток"
                type="number"
                min="0"
                step="1"
                required
                value={v.stock}
                onChange={(e) =>
                  setVariants((old) =>
                    old.map((x, j) =>
                      j === i ? { ...x, stock: e.target.value } : x,
                    ),
                  )
                }
              />
              {!v.id && variants.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setVariants((old) => old.filter((_, j) => j !== i))
                  }
                >
                  Убрать
                </button>
              )}
            </div>
          ))}
          {errors.variants && <p className="error">{errors.variants}</p>}{" "}
          {errors.size && <p className="error">{errors.size}</p>}
          {errors.stock && <p className="error">{errors.stock}</p>}
          <button
            type="button"
            onClick={() =>
              setVariants((old) => [...old, { size: "", stock: 0 }])
            }
          >
            Ещё размер +
          </button>
          <p className="muted">
            Чтобы прекратить продажу размера, установите остаток 0.
          </p>
        </fieldset>
        {error && <Failure error={error} />}
        <p className="muted">
          Товар и размеры сохраняются последовательно. При ошибке исправьте
          данные и повторите: уже созданные позиции будут обновлены.
        </p>
        <button disabled={busy}>
          {busy ? "Сохраняем…" : "Сохранить товар"}
        </button>
      </form>
    </>
  );
}
function Promos() {
  useDocumentTitle("Промокоды");
  const result = useRequest("/staff/promos/", true);
  return (
    <>
      <h1>Промокоды и скидки</h1>
      <PromoForm reload={result.reload} />
      <Result result={result}>
        {(promos) =>
          promos.length ? (
            <div className="stack">
              {promos.map((p) => (
                <Promo key={p.id} promo={p} reload={result.reload} />
              ))}
            </div>
          ) : (
            <p className="notice">Промокодов пока нет.</p>
          )
        }
      </Result>
    </>
  );
}
function Promo({ promo: p, reload }) {
  const { api } = useShop(),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(null),
    lock = useRef(false);
  async function deactivate() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      await api.request(`/staff/promos/${p.id}/`, {
        auth: true,
        method: "PATCH",
        body: { is_active: false },
      });
      reload();
    } catch (e) {
      setError(e);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <article className="notice">
      <h2>
        {p.code} · {p.kind === "percent" ? `${p.value}%` : money(p.value)}
      </h2>
      <p>
        Минимум {money(p.min_total)} · использований {p.used_count} /{" "}
        {p.usage_limit ?? "∞"}
      </p>
      <p>
        {new Date(p.starts_at).toLocaleString("ru-RU")} —{" "}
        {new Date(p.ends_at).toLocaleString("ru-RU")}
      </p>
      {p.is_active ? (
        <button disabled={busy} onClick={deactivate}>
          Деактивировать
        </button>
      ) : (
        <p>Неактивен</p>
      )}
      {error && <Failure error={error} />}
    </article>
  );
}
function PromoForm({ reload }) {
  const { api } = useShop(),
    [values, setValues] = useState({
      code: "",
      kind: "percent",
      value: "10",
      min_total: "0",
      usage_limit: "100",
      starts_at: "",
      ends_at: "",
    }),
    [errors, setErrors] = useState({}),
    [error, setError] = useState(null),
    [busy, setBusy] = useState(false),
    lock = useRef(false);
  async function submit(e) {
    e.preventDefault();
    if (lock.current) return;
    const next = {};
    if (!/^[A-Z0-9_-]{3,40}$/i.test(values.code))
      next.code = "От 3 до 40 латинских букв, цифр, - или _.";
    if (
      Number(values.value) <= 0 ||
      (values.kind === "percent" && Number(values.value) > 100)
    )
      next.value = "Положительное значение; процент не больше 100.";
    if (
      !values.starts_at ||
      !values.ends_at ||
      new Date(values.ends_at) <= new Date(values.starts_at)
    )
      next.ends_at = "Окончание должно быть позже начала.";
    setErrors(next);
    if (Object.keys(next).length) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      await api.request("/staff/promos/", {
        method: "POST",
        auth: true,
        body: {
          ...values,
          code: values.code.trim().toUpperCase(),
          usage_limit: values.usage_limit ? Number(values.usage_limit) : null,
          starts_at: new Date(values.starts_at).toISOString(),
          ends_at: new Date(values.ends_at).toISOString(),
          is_active: true,
        },
      });
      setValues((v) => ({ ...v, code: "" }));
      reload();
    } catch (err) {
      setError(err);
      setErrors(err.data || {});
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <details className="notice">
      <summary>Создать промокод +</summary>
      <form className="editor" onSubmit={submit}>
        <Field
          label="Код"
          value={values.code}
          required
          maxLength="40"
          onChange={(e) => setValues((v) => ({ ...v, code: e.target.value }))}
          error={errors.code}
        />
        <Field
          label="Тип скидки"
          value={values.kind}
          onChange={(e) => setValues((v) => ({ ...v, kind: e.target.value }))}
        >
          <option value="percent">Процент</option>
          <option value="fixed">Фиксированная сумма</option>
        </Field>
        {[
          ["value", "Размер скидки", "number"],
          ["min_total", "Минимальная сумма", "number"],
          ["usage_limit", "Лимит использований (пусто — без лимита)", "number"],
          ["starts_at", "Начало действия", "datetime-local"],
          ["ends_at", "Конец действия", "datetime-local"],
        ].map(([key, label, type]) => (
          <Field
            key={key}
            label={label}
            type={type}
            required={key !== "usage_limit"}
            min={
              key === "value"
                ? "0.01"
                : key === "usage_limit"
                  ? "1"
                  : type === "number"
                    ? "0"
                    : undefined
            }
            step={
              key === "usage_limit"
                ? "1"
                : type === "number"
                  ? "0.01"
                  : undefined
            }
            value={values[key]}
            onChange={(e) =>
              setValues((v) => ({ ...v, [key]: e.target.value }))
            }
            error={errors[key]}
          />
        ))}
        {error && <Failure error={error} />}
        <button disabled={busy}>{busy ? "Создаём…" : "Создать"}</button>
      </form>
    </details>
  );
}
