export const FREE_DELIVERY_FROM = 10000;
export const initialFilters = {
  query: "",
  category: "",
  inStock: false,
  sort: "default",
};
export const money = (value) =>
  new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    maximumFractionDigits: 2,
  }).format(value);
export const discountFor = (total, code) =>
  code.trim().toUpperCase() === "STUDENT10"
    ? Math.round(Math.round(total * 100) / 10) / 100
    : 0;
export function validateCheckout(values) {
  const errors = {};
  if (values.name.trim().length < 2)
    errors.name = "Укажите имя: не меньше двух символов.";
  const digits = values.phone.replace(/\D/g, "");
  if (digits.length < 10 || digits.length > 15)
    errors.phone = "Введите телефон: от 10 до 15 цифр.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email))
    errors.email = "Укажите корректную почту.";
  if (values.delivery === "courier" && values.address.trim().length < 5)
    errors.address = "Укажите адрес доставки.";
  if (values.promo.trim() && values.promo.trim().toUpperCase() !== "STUDENT10")
    errors.promo = "Промокод не найден.";
  if (!values.agree) errors.agree = "Подтвердите согласие на обработку данных.";
  return errors;
}
