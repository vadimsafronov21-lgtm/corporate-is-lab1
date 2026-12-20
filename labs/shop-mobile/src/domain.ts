import type { CartItem, Checkout, Product } from "./types.ts";
export const money = (value: string | number) =>
  `${Number(value).toLocaleString("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₽`;
export function restoreCart(raw: string | null): CartItem[] {
  try {
    const data: unknown = JSON.parse(raw || "[]");
    if (!Array.isArray(data)) return [];
    const seen = new Set<number>();
    return data.filter((item): item is CartItem => {
      const p = item?.product;
      if (
        !p ||
        !Number.isInteger(p.id) ||
        p.id < 1 ||
        seen.has(p.id) ||
        typeof p.name !== "string" ||
        typeof p.price !== "string" ||
        !Number.isFinite(Number(p.price)) ||
        Number(p.price) < 0 ||
        !Number.isInteger(p.stock) ||
        p.stock < 0 ||
        !Number.isInteger(item.quantity) ||
        item.quantity < 1
      )
        return false;
      seen.add(p.id);
      return true;
    });
  } catch {
    return [];
  }
}
export function addProduct(cart: CartItem[], product: Product): CartItem[] {
  const found = cart.find((x) => x.product.id === product.id);
  if (product.stock <= (found?.quantity || 0)) return cart;
  return found
    ? cart.map((x) =>
        x.product.id === product.id ? { product, quantity: x.quantity + 1 } : x,
      )
    : [...cart, { product, quantity: 1 }];
}
export function checkoutErrors(values: Checkout): Record<string, string> {
  const errors: Record<string, string> = {};
  if (values.name.trim().length < 2)
    errors.name = "Введите имя (не менее 2 символов).";
  const digits = values.phone.replace(/\D/g, "");
  if (digits.length < 10 || digits.length > 15)
    errors.phone = "Укажите телефон: от 10 до 15 цифр.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email))
    errors.email = "Укажите корректную почту.";
  if (!values.address.trim()) errors.address = "Введите адрес или «Самовывоз».";
  return errors;
}
