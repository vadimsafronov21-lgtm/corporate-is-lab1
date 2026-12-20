export function readJSON(raw, fallback) {
  try {
    return JSON.parse(raw) ?? fallback;
  } catch {
    return fallback;
  }
}
export function readCart(raw) {
  const rows = readJSON(raw, []),
    seen = new Set();
  return (Array.isArray(rows) ? rows : [])
    .filter((row) => {
      if (
        !row ||
        !Number.isSafeInteger(row.productId) ||
        row.productId < 1 ||
        !Number.isSafeInteger(row.quantity) ||
        row.quantity < 1 ||
        seen.has(row.productId)
      )
        return false;
      seen.add(row.productId);
      return true;
    })
    .map(({ productId, quantity }) => ({ productId, quantity }));
}
export function parseFilters(search) {
  const q = new URLSearchParams(search),
    page = Number(q.get("page"));
  return {
    query: q.get("search") || "",
    category: /^[1-9]\d*$/.test(q.get("category")) ? q.get("category") : "",
    inStock: q.get("in_stock") === "true",
    sort: ["price", "-price", "name"].includes(q.get("ordering"))
      ? q.get("ordering")
      : "default",
    page: Number.isSafeInteger(page) && page > 0 ? page : 1,
  };
}
export function filterParams(f) {
  const q = new URLSearchParams();
  if (f.query) q.set("search", f.query);
  if (f.category) q.set("category", f.category);
  if (f.inStock) q.set("in_stock", "true");
  if (f.sort !== "default") q.set("ordering", f.sort);
  if (f.page > 1) q.set("page", f.page);
  return q;
}
export function remember(ids, id) {
  return [
    id,
    ...(Array.isArray(ids) ? ids : []).filter(
      (value) => Number.isSafeInteger(value) && value > 0 && value !== id,
    ),
  ].slice(0, 4);
}
export function orderPayload(v, cart) {
  return {
    name: v.name,
    phone: v.phone,
    email: v.email,
    address: v.delivery === "pickup" ? "Самовывоз" : v.address,
    comment: v.comment || "",
    promo_code: (v.promo || "").trim().toUpperCase(),
    items: cart.map((row) => ({
      product_id: row.productId,
      quantity: row.quantity,
    })),
  };
}
export function storageGet(store, key) {
  try {
    return store.getItem(key);
  } catch {
    return null;
  }
}
export function storageSet(store, key, value) {
  try {
    store.setItem(key, JSON.stringify(value));
  } catch {
    /* Private/full storage: keep current session usable. */
  }
}
