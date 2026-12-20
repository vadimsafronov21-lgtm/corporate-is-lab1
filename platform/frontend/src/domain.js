export const money = (value) =>
  new Intl.NumberFormat("ru-RU", { style: "currency", currency: "RUB" }).format(
    value,
  );
export const read = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
};
export const save = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* Storage may be disabled. */
  }
};
export function cleanCart(rows) {
  const seen = new Set();
  return (Array.isArray(rows) ? rows : [])
    .filter((r) => {
      if (
        !Number.isSafeInteger(r?.variantId) ||
        r.variantId < 1 ||
        !Number.isSafeInteger(r.productId) ||
        r.productId < 1 ||
        !Number.isSafeInteger(r.quantity) ||
        r.quantity < 1 ||
        seen.has(r.variantId)
      )
        return false;
      seen.add(r.variantId);
      return true;
    })
    .map(({ variantId, productId, quantity }) => ({
      variantId,
      productId,
      quantity,
    }));
}
export function addVariant(cart, productId, variant) {
  const row = cart.find((r) => r.variantId === variant.id);
  if ((row?.quantity || 0) >= variant.stock) return cart;
  return row
    ? cart.map((r) => (r === row ? { ...r, quantity: r.quantity + 1 } : r))
    : [...cart, { productId, variantId: variant.id, quantity: 1 }];
}
export function safeReturn(value) {
  return typeof value === "string" &&
    value.startsWith("/") &&
    !value.startsWith("//") &&
    !value.includes("\\")
    ? value
    : "/";
}
export function access(user, manager = false) {
  return !user ? "login" : manager && !user.is_manager ? "denied" : "allowed";
}
export function orderTitle(item) {
  const title = item.name || item.product_name;
  const suffix = ` / ${item.size}`;
  return item.size && title?.endsWith(suffix)
    ? title.slice(0, -suffix.length)
    : title;
}
export function checkoutPayload(values, cart, code) {
  return {
    ...values,
    promo_code: code,
    items: cart.map((r) => ({ variant_id: r.variantId, quantity: r.quantity })),
  };
}
export function promoMatches(result, code, subtotal) {
  return result?.code === code && result?.subtotal === subtotal;
}
export const statuses = {
  new: "Новый",
  confirmed: "Подтверждён",
  shipped: "Отправлен",
  done: "Завершён",
  cancelled: "Отменён",
};
