import { useEffect, useRef, useState } from "react";
import { createClient } from "./api";
import { ShopContext } from "./ShopContext";
import { readCart, readJSON, storageGet, storageSet } from "./utils/store";
export function ShopProvider({ children }) {
  const [cart, setCart] = useState(() =>
    readCart(storageGet(localStorage, "technomarket-cart")),
  );
  const [tokens, setTokenState] = useState(() => {
    const t = readJSON(storageGet(localStorage, "technomarket-tokens"), null);
    return typeof t?.access === "string" && typeof t?.refresh === "string"
      ? t
      : null;
  });
  const tokenRef = useRef(tokens);
  const [user, setUser] = useState(null),
    [checking, setChecking] = useState(!!tokens),
    [authError, setAuthError] = useState(null),
    [attempt, setAttempt] = useState(0);
  function saveTokens(value) {
    tokenRef.current = value;
    setTokenState(value);
    storageSet(localStorage, "technomarket-tokens", value);
    if (!value) {
      setUser(null);
      setChecking(false);
      setAuthError(null);
    }
  }
  // Factory captures token accessors; it never reads the ref while rendering.
  // oxlint-disable-next-line react/refs
  const [api] = useState(() =>
    createClient({
      base: import.meta.env.VITE_API_URL || "/api",
      getTokens: () => tokenRef.current,
      setTokens: saveTokens,
    }),
  );
  useEffect(() => {
    storageSet(localStorage, "technomarket-cart", cart);
  }, [cart]);
  useEffect(() => {
    const controller = new AbortController();
    if (tokens)
      api
        .request("/auth/me/", { auth: true, signal: controller.signal })
        .then((data) => {
          if (!controller.signal.aborted && tokenRef.current) {
            setUser(data);
            setAuthError(null);
          }
        })
        .catch((error) => {
          if (!controller.signal.aborted && error.name !== "AbortError")
            setAuthError(error);
        })
        .finally(() => {
          if (!controller.signal.aborted) setChecking(false);
        });
    return () => {
      controller.abort();
    };
  }, [api, tokens, attempt]);
  async function login(values) {
    const t = await api.request("/auth/token/", {
      method: "POST",
      body: values,
    });
    saveTokens(t);
    const me = await api.request("/auth/me/", { auth: true });
    if (tokenRef.current?.refresh === t.refresh) {
      setUser(me);
      setAuthError(null);
    }
    return me;
  }
  const [catalogStats, setCatalogStats] = useState(null);
  const [prices, setPrices] = useState({});
  const cartIds = cart.map((row) => row.productId).join(",");
  useEffect(() => {
    const controller = new AbortController();
    api
      .request("/catalog/products/", { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setCatalogStats(data);
      })
      .catch(() => {});
    Promise.all(
      cartIds
        .split(",")
        .filter(Boolean)
        .map((id) =>
          api
            .request(`/catalog/products/${id}/`, { signal: controller.signal })
            .catch((error) => {
              if (error.status === 404) return { id: Number(id), price: 0 };
              throw error;
            }),
        ),
    )
      .then((products) => {
        if (!controller.signal.aborted)
          setPrices(
            Object.fromEntries(
              products.map((product) => [product.id, Number(product.price)]),
            ),
          );
      })
      .catch(() => {});
    return () => controller.abort();
  }, [api, cartIds]);
  const cartTotal = cart.every((row) => prices[row.productId] !== undefined)
    ? cart.reduce((sum, row) => sum + prices[row.productId] * row.quantity, 0)
    : null;
  function add(product) {
    setPrices((old) => ({ ...old, [product.id]: Number(product.price) }));
    setCart((old) => {
      const found = old.find((row) => row.productId === product.id);
      if ((found?.quantity || 0) >= product.stock) return old;
      return found
        ? old.map((row) =>
            row === found ? { ...row, quantity: row.quantity + 1 } : row,
          )
        : [...old, { productId: product.id, quantity: 1 }];
    });
  }
  return (
    <ShopContext.Provider
      value={{
        api,
        catalogStats,
        cartTotal,
        cart,
        setCart,
        add,
        user,
        setUser,
        checking,
        authError,
        retryAuth: () => {
          setAuthError(null);
          setChecking(true);
          setAttempt((v) => v + 1);
        },
        login,
        logout: () => saveTokens(null),
      }}
    >
      {children}
    </ShopContext.Provider>
  );
}
