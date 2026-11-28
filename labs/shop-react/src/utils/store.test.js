import { test } from "node:test";
import assert from "node:assert/strict";
import {
  readCart,
  parseFilters,
  filterParams,
  remember,
  orderPayload,
} from "./store.js";
test("corrupt storage and invalid cart rows never break startup", () => {
  assert.deepEqual(readCart("{"), []);
  assert.deepEqual(
    readCart(
      JSON.stringify([
        { productId: 1, quantity: 2 },
        { productId: 1, quantity: 3 },
        { productId: 2, quantity: -1 },
        { productId: "bad", quantity: 2 },
      ]),
    ),
    [{ productId: 1, quantity: 2 }],
  );
});
test("query values are normalized and canonicalized", () => {
  const f = parseFilters(
    "?page=abc&category=no&ordering=evil&in_stock=false&search=mouse",
  );
  assert.equal(f.page, 1);
  assert.equal(f.category, "");
  assert.equal(f.sort, "default");
  assert.equal(f.inStock, false);
  assert.equal(
    filterParams({ ...f, sort: "name", page: 2 }).toString(),
    "search=mouse&ordering=name&page=2",
  );
});
test("recent items are unique and limited to four", () =>
  assert.deepEqual(remember([1, 2, 3, 4], 3), [3, 1, 2, 4]));
test("order payload excludes browser prices and translates pickup", () => {
  const payload = orderPayload(
    { name: "A", delivery: "pickup", promo: "student10" },
    [{ productId: 2, quantity: 3, price: 1 }],
  );
  assert.deepEqual(payload.items, [{ product_id: 2, quantity: 3 }]);
  assert.equal(payload.address, "Самовывоз");
  assert.equal(payload.promo_code, "STUDENT10");
});
import { precheckStock } from "./stock.js";
test("stock precheck loads every row even beyond first catalog page and rejects shortages", async () => {
  const calls = [];
  const api = {
    request: async (path) => {
      calls.push(path);
      return path.includes("/99/")
        ? { id: 99, name: "SSD", stock: 1 }
        : { id: 1, name: "Mouse", stock: 3 };
    },
  };
  await assert.rejects(
    precheckStock(api, [
      { productId: 1, quantity: 1 },
      { productId: 99, quantity: 2 },
    ]),
    (error) => error.data.items[0].includes("SSD: осталось 1"),
  );
  assert.deepEqual(calls, ["/catalog/products/1/", "/catalog/products/99/"]);
});
test("removed products block order and network failure propagates", async () => {
  await assert.rejects(
    precheckStock(
      {
        request: async () => {
          const e = new Error();
          e.status = 404;
          throw e;
        },
      },
      [{ productId: 3, quantity: 1 }],
    ),
    /осталось 0/,
  );
  await assert.rejects(
    precheckStock(
      {
        request: async () => {
          throw new Error("offline");
        },
      },
      [{ productId: 3, quantity: 1 }],
    ),
    /offline/,
  );
});
