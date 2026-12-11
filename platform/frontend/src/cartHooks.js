import { useEffect, useState } from "react";
import { useShop } from "./useShop";
import { promoMatches } from "./domain";
export function useCartProducts() {
  const { api, cart } = useShop(),
    [version, setVersion] = useState(0),
    [state, setState] = useState({ data: null, loading: true, error: null });
  const ids = [...new Set(cart.map((r) => r.productId))].sort().join(",");
  useEffect(() => {
    const c = new AbortController();
    // Reset request state when the set of cart product IDs changes.
    // oxlint-disable-next-line react/set-state-in-effect
    setState({ data: null, loading: true, error: null });
    Promise.all(
      ids
        .split(",")
        .filter(Boolean)
        .map((id) =>
          api
            .request(`/catalog/products/${id}/`, { signal: c.signal })
            .catch((e) => {
              if (e.status === 404)
                return {
                  id: Number(id),
                  name: "Товар удалён",
                  price: 0,
                  variants: [],
                };
              throw e;
            }),
        ),
    )
      .then((data) => {
        if (!c.signal.aborted) setState({ data, loading: false, error: null });
      })
      .catch((error) => {
        if (!c.signal.aborted) setState({ data: null, loading: false, error });
      });
    return () => c.abort();
  }, [api, ids, version]);
  return { ...state, reload: () => setVersion((v) => v + 1) };
}
export function cartDetails(cart, products) {
  return cart.map((row) => {
    const product = products.find((p) => p.id === row.productId),
      variant = product?.variants.find((v) => v.id === row.variantId);
    return {
      ...row,
      product,
      variant,
      valid: !!variant && row.quantity <= variant.stock,
    };
  });
}
export function usePromo(subtotal) {
  const { api, promo, user } = useShop(),
    [result, setResult] = useState(null),
    [attempt, setAttempt] = useState(0);
  const session = user?.id ?? null;
  useEffect(() => {
    if (!promo || subtotal === null) return;
    const c = new AbortController();
    api
      .request("/promo/check/", {
        method: "POST",
        auth: session !== null,
        body: { code: promo, subtotal },
        signal: c.signal,
      })
      .then((data) => {
        if (!c.signal.aborted)
          setResult({ ...data, code: promo, subtotal, session });
      })
      .catch((error) => {
        if (!c.signal.aborted)
          setResult({ code: promo, subtotal, session, error });
      });
    return () => c.abort();
  }, [api, promo, subtotal, attempt, session]);
  return {
    result:
      promoMatches(result, promo, subtotal) && result.session === session
        ? result
        : null,
    checking:
      !!promo &&
      subtotal !== null &&
      (!promoMatches(result, promo, subtotal) || result?.session !== session),
    retry: () => setAttempt((v) => v + 1),
  };
}
