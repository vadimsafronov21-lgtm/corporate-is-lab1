import assert from "node:assert/strict";
import { test } from "node:test";
import { addProduct, checkoutErrors, restoreCart } from "../src/domain.ts";
import type { Product } from "../src/types.ts";
const product: Product = {
  id: 1,
  name: "Ноутбук",
  description: "",
  price: "1234.56",
  old_price: null,
  stock: 2,
  image: null,
  category: 1,
  category_name: "Техника",
};
test("cart survives JSON storage and rejects corrupt, duplicate and invalid entries", () => {
  const items = addProduct([], product);
  assert.deepEqual(restoreCart(JSON.stringify(items)), items);
  assert.deepEqual(restoreCart("{broken"), []);
  assert.deepEqual(restoreCart('{"items":[]}'), []);
  assert.equal(
    restoreCart(
      JSON.stringify([
        ...items,
        ...items,
        { product, quantity: -1 },
        { product: { ...product, id: 2, price: "bad" }, quantity: 1 },
      ]),
    ).length,
    1,
  );
});
test("adding updates quantity once and respects available stock", () => {
  let items = addProduct([], product);
  items = addProduct(items, product);
  assert.equal(items[0].quantity, 2);
  assert.equal(addProduct(items, product), items);
  assert.deepEqual(addProduct([], { ...product, stock: 0 }), []);
  assert.equal(addProduct(items, { ...product, id: 2 }).length, 2);
});
test("checkout validates recipient, phone, email and delivery before requesting an order", () => {
  const valid = {
    name: "Иван",
    phone: "+7 (999) 123-45-67",
    email: "buyer@example.com",
    address: "Самовывоз",
    comment: "",
    promo_code: "STUDENT10",
  };
  assert.deepEqual(checkoutErrors(valid), {});
  assert.deepEqual(
    Object.keys(
      checkoutErrors({
        ...valid,
        name: " ",
        phone: "123",
        email: "invalid",
        address: " ",
      }),
    ).sort(),
    ["address", "email", "name", "phone"],
  );
  assert.ok(checkoutErrors({ ...valid, phone: "1".repeat(16) }).phone);
});
