import { test } from "node:test";
import assert from "node:assert/strict";
import { discountFor, validateCheckout, FREE_DELIVERY_FROM } from "./index.js";
import { cartReducer } from "./cartReducer.js";

const valid = {
  name: "Тестовый покупатель",
  phone: "+7 (999) 123-45-67",
  email: "buyer@example.com",
  delivery: "pickup",
  address: "",
  comment: "",
  agree: true,
  promo: "",
};
test("Промокод работает без учёта регистра и пробелов", () => {
  assert.equal(discountFor(4990, " student10 "), 499);
  assert.equal(discountFor(4990, "WRONG"), 0);
});
test("Неверный непустой промокод вызывает ошибку", () => {
  assert.ok(validateCheckout({ ...valid, promo: "WRONG" }).promo);
});
test("Самовывоз не требует адреса", () =>
  assert.deepEqual(validateCheckout(valid), {}));
test("Курьер требует адрес", () =>
  assert.ok(validateCheckout({ ...valid, delivery: "courier" }).address));
test("Телефон, почта, имя и согласие проверяются", () => {
  assert.deepEqual(
    Object.keys(
      validateCheckout({
        ...valid,
        name: "",
        phone: "123",
        email: "bad",
        agree: false,
      }),
    ).sort(),
    ["agree", "email", "name", "phone"],
  );
});
test("Порог бесплатной доставки соответствует заданию", () =>
  assert.equal(FREE_DELIVERY_FROM, 10000));
test("Учебный редьюсер не меняет исходное состояние и ограничивает остаток", () => {
  const initial = Object.freeze([Object.freeze({ productId: 1, quantity: 1 })]);
  const next = cartReducer(initial, { type: "add", productId: 1, stock: 2 });
  assert.equal(initial[0].quantity, 1);
  assert.equal(next[0].quantity, 2);
  assert.equal(
    cartReducer(next, { type: "add", productId: 1, stock: 2 }),
    next,
  );
});
test("Скидка округляется до копеек как Django Decimal HALF_UP", () =>
  assert.equal(discountFor(100.15, "STUDENT10"), 10.02));
