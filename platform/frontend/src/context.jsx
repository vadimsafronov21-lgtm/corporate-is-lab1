import { useEffect, useRef, useState } from "react";
import { createClient } from "./api";
import { ShopContext } from "./ShopContext";
import { read, save, cleanCart, addVariant } from "./domain";
export function ShopProvider({ children }) {
  const [cart, setCart] = useState(() => cleanCart(read("sport-cart", [])));
  const [promo, setPromo] = useState(() => {
    const p = read("sport-promo", "");
    return typeof p === "string" ? p : "";
  });
  const [tokens, setTokenState] = useState(() => {
    const t = read("sport-tokens", null);
    return t?.access && t?.refresh ? t : null;
  });
  const tokenRef = useRef(tokens);
  const [user, setUser] = useState(null),
    [checking, setChecking] = useState(!!tokens),
    [authError, setAuthError] = useState(null),
    [attempt, setAttempt] = useState(0);
  function saveTokens(value) {
    tokenRef.current = value;
    setTokenState(value);
    save("sport-tokens", value);
    if (!value) {
      setUser(null);
      setChecking(false);
      setAuthError(null);
    }
  }
  // Token accessors are only evaluated by async requests.
  // oxlint-disable-next-line react/refs
  const [api] = useState(() =>
    createClient({
      base: import.meta.env.VITE_API_URL || "/api",
      getTokens: () => tokenRef.current,
      setTokens: saveTokens,
    }),
  );
  useEffect(() => save("sport-cart", cart), [cart]);
  useEffect(() => save("sport-promo", promo), [promo]);
  useEffect(() => {
    const c = new AbortController();
    if (tokens)
      api
        .request("/auth/me/", { auth: true, signal: c.signal })
        .then((data) => {
          if (!c.signal.aborted) {
            setUser(data);
            setAuthError(null);
          }
        })
        .catch((e) => {
          if (!c.signal.aborted) setAuthError(e);
        })
        .finally(() => {
          if (!c.signal.aborted) setChecking(false);
        });
    return () => c.abort();
  }, [api, tokens, attempt]);
  async function login(values) {
    const t = await api.request("/auth/token/", {
      method: "POST",
      body: values,
    });
    saveTokens(t);
    setChecking(true);
    return t;
  }
  return (
    <ShopContext.Provider
      value={{
        api,
        cart,
        setCart,
        promo,
        setPromo,
        user,
        setUser,
        checking,
        authError,
        login,
        logout: () => saveTokens(null),
        retryAuth: () => {
          setChecking(true);
          setAttempt((v) => v + 1);
        },
        add: (p, v) => setCart((old) => addVariant(old, p.id, v)),
      }}
    >
      {children}
    </ShopContext.Provider>
  );
}
