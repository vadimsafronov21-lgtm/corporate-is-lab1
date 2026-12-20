/** Recheck cart products individually because the catalog is paginated. */
export async function precheckStock(api, cart) {
  const fresh = await Promise.all(
    cart.map((row) =>
      api.request(`/catalog/products/${row.productId}/`).catch((error) => {
        if (error.status === 404)
          return {
            id: row.productId,
            name: `Товар №${row.productId}`,
            stock: 0,
          };
        throw error;
      }),
    ),
  );
  const shortages = fresh.filter(
    (p) => p.stock < cart.find((r) => r.productId === p.id).quantity,
  );
  if (shortages.length) {
    const error = new Error(
      shortages.map((p) => `${p.name}: осталось ${p.stock} шт.`).join("; "),
    );
    error.data = { items: [error.message] };
    throw error;
  }
  return fresh;
}
