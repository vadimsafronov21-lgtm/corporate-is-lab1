import { test } from "node:test";
import assert from "node:assert/strict";
import {
  access,
  addVariant,
  cleanCart,
  checkoutPayload,
  orderTitle,
  promoMatches,
  safeReturn,
} from "./domain.js";
test("order title separates the size from the saved product name", () => {
  assert.equal(orderTitle({ name: "Sport / M", size: "M" }), "Sport");
  assert.equal(orderTitle({ name: "Sport / M", size: "L" }), "Sport / M");
  assert.equal(orderTitle({ product_name: "Sport", size: "M" }), "Sport");
});
test("cart keeps sizes independently and caps each at its own stock", () => {
  let cart = addVariant([], 1, { id: 5, stock: 1 });
  assert.equal(addVariant(cart, 1, { id: 5, stock: 1 }), cart);
  cart = addVariant(cart, 1, { id: 6, stock: 2 });
  cart = addVariant(cart, 1, { id: 6, stock: 2 });
  assert.deepEqual(cart, [
    { productId: 1, variantId: 5, quantity: 1 },
    { productId: 1, variantId: 6, quantity: 2 },
  ]);
  assert.equal(addVariant(cart, 1, { id: 6, stock: 2 }), cart);
  assert.deepEqual(addVariant([], 1, { id: 7, stock: 0 }), []);
});
test("untrusted persisted cart drops malformed and duplicate variants", () => {
  assert.deepEqual(cleanCart(null), []);
  assert.deepEqual(
    cleanCart([
      { productId: 1, variantId: 2, quantity: 1, price: 0 },
      { productId: 1, variantId: 2, quantity: 3 },
      { productId: 1, variantId: 3, quantity: -1 },
      { productId: 1, quantity: 1 },
      null,
    ]),
    [{ productId: 1, variantId: 2, quantity: 1 }],
  );
});
test("orders send variant quantity without trusted client prices", () => {
  const body = checkoutPayload(
    { name: "Anna" },
    [{ variantId: 5, productId: 1, quantity: 2, price: 1 }],
    "SPORT10",
  );
  assert.deepEqual(body, {
    name: "Anna",
    promo_code: "SPORT10",
    items: [{ variant_id: 5, quantity: 2 }],
  });
});
test("promo response is invalidated as soon as subtotal or code changes", () => {
  const result = { code: "SPORT10", subtotal: 5000, discount: 500 };
  assert.equal(promoMatches(result, "SPORT10", 5000), true);
  assert.equal(promoMatches(result, "SPORT10", 1000), false);
  assert.equal(promoMatches(result, "OTHER", 5000), false);
  assert.equal(promoMatches(null, "SPORT10", 5000), false);
});
test("role guard separates guest buyer and manager", () => {
  assert.equal(access(null, true), "login");
  assert.equal(access({ is_manager: false }, true), "denied");
  assert.equal(access({ is_manager: false }), "allowed");
  assert.equal(access({ is_manager: true }, true), "allowed");
});
test("return location cannot redirect outside this application", () => {
  for (const url of ["//evil.test", "https://evil.test", "/\\evil.test", null])
    assert.equal(safeReturn(url), "/");
  assert.equal(
    safeReturn("/staff/orders?status=new"),
    "/staff/orders?status=new",
  );
});
