import { useCallback, useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { useShop } from "./useShop";
import { useDebounce, useDocumentTitle, useRequest } from "./hooks";
import { money } from "./domain";
import { cartDetails, useCartProducts, usePromo } from "./cartHooks";
import { Field, Failure, Result } from "./ui";
function Search({ value, onChange }) {
  const [text, setText] = useState(value),
    debounced = useDebounce(text);
  useEffect(() => {
    if (debounced !== value) onChange(debounced);
  }, [debounced, value, onChange]);
  return (
    <Field
      label="Поиск"
      type="search"
      value={text}
      placeholder="Кроссовки, футболка…"
      onChange={(e) => setText(e.target.value)}
    />
  );
}
function Card({ product: p }) {
  return (
    <article className="card">
      <Link to={`/products/${p.id}`}>
        <div className="photo">
          {p.image ? (
            <img src={p.image} alt={p.name} loading="lazy" />
          ) : (
            <span aria-hidden="true">↗</span>
          )}
        </div>
        <small>
          {p.brand_name} · {p.category_name}
        </small>
        <h3>{p.name}</h3>
      </Link>
      <strong>{money(p.price)}</strong>
      <p className="muted">
        {p.stock > 0 ? `В наличии: ${p.stock}` : "Нет в наличии"}
      </p>
      <Link className="button" to={`/products/${p.id}`}>
        Выбрать размер
      </Link>
    </article>
  );
}
export function CatalogPage() {
  useDocumentTitle("Каталог");
  const [params, setParams] = useSearchParams(),
    result = useRequest(`/catalog/products/?${params}`),
    cats = useRequest("/catalog/categories/"),
    brands = useRequest("/catalog/brands/");
  const change = useCallback(
    (key, value) => {
      setParams((old) => {
        const q = new URLSearchParams(old);
        if (value) q.set(key, value);
        else q.delete(key);
        q.delete("page");
        return q;
      });
    },
    [setParams],
  );
  const changeSearch = useCallback((v) => change("search", v), [change]);
  const page = Number(params.get("page")) || 1;
  return (
    <>
      <section className="hero">
        <p className="eyebrow">ЭКИПИРОВКА ДЛЯ ТВОЕГО ТЕМПА</p>
        <h1>
          Твой следующий
          <br />
          <em>шаг — вперёд.</em>
        </h1>
        <p>
          Бег, тренировки, каждый день. Подбери свой размер и двигайся к цели.
        </p>
        <a className="button" href="#catalog">
          Найти экипировку ↗
        </a>
        <span className="hero-number" aria-hidden="true">
          01 / MOVE
        </span>
      </section>
      <section id="catalog">
        <div className="section-title">
          <h2>Каталог</h2>
          <span>Сила в движении</span>
        </div>
        <div className="filters">
          <Search
            key={params.get("search") || ""}
            value={params.get("search") || ""}
            onChange={changeSearch}
          />
          <Field
            label="Категория"
            value={params.get("category") || ""}
            onChange={(e) => change("category", e.target.value)}
          >
            <option value="">Все категории</option>
            {cats.data?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Field>
          <Field
            label="Бренд"
            value={params.get("brand") || ""}
            onChange={(e) => change("brand", e.target.value)}
          >
            <option value="">Все бренды</option>
            {brands.data?.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Field>
          <Field
            label="Размер"
            value={params.get("size") || ""}
            onChange={(e) => change("size", e.target.value)}
          >
            <option value="">Любой</option>
            {[
              "XS",
              "S",
              "M",
              "L",
              "XL",
              "38",
              "39",
              "40",
              "41",
              "42",
              "43",
              "44",
              "45",
              "46",
              "ONE",
            ].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Field>
          <Field
            label="Сортировка"
            value={params.get("ordering") || ""}
            onChange={(e) => change("ordering", e.target.value)}
          >
            <option value="">По умолчанию</option>
            <option value="price">Сначала дешевле</option>
            <option value="-price">Сначала дороже</option>
            <option value="name">По названию</option>
          </Field>
          <button onClick={() => setParams({})}>Сбросить</button>
        </div>
        {cats.error && <Failure {...cats} />}{" "}
        {brands.error && <Failure {...brands} />}
        <Result result={result}>
          {(data) => (
            <>
              <p className="muted">Найдено: {data.count}</p>
              {data.results.length ? (
                <div className="grid">
                  {data.results.map((p) => (
                    <Card key={p.id} product={p} />
                  ))}
                </div>
              ) : (
                <p className="notice">
                  Ничего не найдено. Измените условия или сбросьте фильтры.
                </p>
              )}
              <nav className="pagination" aria-label="Страницы каталога">
                {Array.from({ length: Math.ceil(data.count / 8) }, (_, i) => (
                  <button
                    key={i}
                    aria-current={page === i + 1 ? "page" : undefined}
                    onClick={() =>
                      setParams((old) => {
                        const p = new URLSearchParams(old);
                        p.set("page", i + 1);
                        return p;
                      })
                    }
                  >
                    {i + 1}
                  </button>
                ))}
              </nav>
            </>
          )}
        </Result>
      </section>
    </>
  );
}
export function ProductPage() {
  const { productId } = useParams(),
    result = useRequest(`/catalog/products/${productId}/`);
  useDocumentTitle(result.data?.name || "Товар");
  return <Result result={result}>{(p) => <Product key={p.id} p={p} />}</Result>;
}
function Product({ p }) {
  const { cart, add } = useShop(),
    [size, setSize] = useState(""),
    [notice, setNotice] = useState("");
  const variant = p.variants.find((v) => String(v.id) === size),
    quantity = cart.find((r) => r.variantId === variant?.id)?.quantity || 0;
  return (
    <>
      <Link to="/">← Каталог</Link>
      <section className="product-detail">
        <div className="photo">
          {p.image ? <img src={p.image} alt={p.name} /> : <span>↗</span>}
        </div>
        <div>
          <p className="eyebrow">
            {p.brand_name} / {p.category_name}
          </p>
          <h1>{p.name}</h1>
          <p>{p.description}</p>
          <h2>{money(p.price)}</h2>
          <Field
            label="Размер (обязательно)"
            value={size}
            onChange={(e) => {
              setSize(e.target.value);
              setNotice("");
            }}
          >
            <option value="">Выберите размер</option>
            {p.variants.map((v) => (
              <option key={v.id} value={v.id} disabled={!v.stock}>
                {v.size} — {v.stock ? `${v.stock} шт.` : "нет в наличии"}
              </option>
            ))}
          </Field>
          <p className="muted">
            Каждый размер имеет отдельный остаток. Нельзя заказать больше
            доступного количества.
          </p>
          <button
            disabled={!variant || quantity >= variant.stock}
            onClick={() => {
              add(p, variant);
              setNotice("Добавлено в корзину");
            }}
          >
            Добавить в корзину
          </button>
          <p role="status">
            {notice}
            {variant && quantity >= variant.stock
              ? " Достигнут доступный остаток."
              : ""}
          </p>
          <Link to="/cart">Перейти в корзину →</Link>
        </div>
      </section>
    </>
  );
}
export function CartPage() {
  useDocumentTitle("Корзина");
  const { cart, setCart, promo, setPromo } = useShop(),
    products = useCartProducts(),
    [input, setInput] = useState(promo);
  const rows = products.data ? cartDetails(cart, products.data) : [],
    subtotal = products.data
      ? rows.reduce((n, r) => n + Number(r.product.price) * r.quantity, 0)
      : null,
    { result, checking, retry } = usePromo(subtotal);
  return (
    <>
      <h1>Корзина</h1>
      {!cart.length ? (
        <div className="notice">
          Корзина пока пуста. <Link to="/">Выбрать экипировку</Link>
        </div>
      ) : (
        <Result result={products}>
          {() => (
            <>
              <p className="notice">
                Размеры резервируются при оформлении. Для каждого размера
                проверяется остаток на сервере.
              </p>
              {rows.map((r) => (
                <article className="cart-row" key={r.variantId}>
                  <div>
                    <Link to={`/products/${r.productId}`}>
                      {r.product.name}
                    </Link>
                    <p>
                      Размер: {r.variant?.size || "больше недоступен"} ·{" "}
                      {money(r.product.price)}
                    </p>
                    {!r.valid && (
                      <p className="error">
                        Недостаточный остаток или размер недоступен. Уменьшите
                        количество или удалите позицию.
                      </p>
                    )}
                  </div>
                  <Field
                    label={`Количество: ${r.product.name}, ${r.variant?.size || "нет размера"}`}
                    type="number"
                    min="1"
                    max={r.variant?.stock || 1}
                    value={r.quantity}
                    onChange={(e) => {
                      const n = Number(e.target.value);
                      if (
                        Number.isInteger(n) &&
                        n > 0 &&
                        n <= (r.variant?.stock || 0)
                      )
                        setCart((old) =>
                          old.map((x) =>
                            x.variantId === r.variantId
                              ? { ...x, quantity: n }
                              : x,
                          ),
                        );
                    }}
                  />
                  <button
                    onClick={() =>
                      setCart((old) =>
                        old.filter((x) => x.variantId !== r.variantId),
                      )
                    }
                  >
                    Удалить
                  </button>
                </article>
              ))}
              <section className="summary">
                <h2>Ваш заказ</h2>
                <p>Сумма: {money(subtotal)}</p>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const code = input.trim().toUpperCase();
                    if (code === promo) retry();
                    else setPromo(code);
                  }}
                >
                  <Field
                    label="Промокод"
                    maxLength="40"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                  />
                  <button disabled={!input.trim() || checking}>
                    Применить
                  </button>
                  {promo && (
                    <button
                      type="button"
                      onClick={() => {
                        setPromo("");
                        setInput("");
                      }}
                    >
                      Убрать промокод
                    </button>
                  )}
                </form>
                {checking && (
                  <p role="status">Проверяем промокод для текущей суммы…</p>
                )}
                {result?.error && (
                  <Failure error={result.error} reload={retry} />
                )}{" "}
                {result && !result.error && (
                  <p role="status">
                    Промокод {promo}: скидка {money(result.discount)} · Итого{" "}
                    {money(result.total)}
                  </p>
                )}
                <strong>
                  К оплате:{" "}
                  {money(result && !result.error ? result.total : subtotal)}
                </strong>
                <p>
                  {rows.every((r) => r.valid) && !checking ? (
                    <Link className="button" to="/checkout">
                      Оформить заказ →
                    </Link>
                  ) : (
                    <span className="error">
                      Для оформления проверьте остатки и промокод.
                    </span>
                  )}
                </p>
              </section>
            </>
          )}
        </Result>
      )}
    </>
  );
}
