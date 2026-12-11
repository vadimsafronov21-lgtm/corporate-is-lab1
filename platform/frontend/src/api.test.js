import { test } from "node:test";
import assert from "node:assert/strict";
import { createClient } from "./api.js";
const response = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
test("multipart uploads preserve browser boundary and attached file", async () => {
  const body = new FormData();
  body.append("name", "Shoes");
  body.append("image", new Blob(["image"], { type: "image/png" }), "shoes.png");
  const api = createClient({
    fetcher: async (url, options) => {
      assert.equal(options.body, body);
      assert.equal(options.headers["Content-Type"], undefined);
      return response({ id: 1 });
    },
  });
  assert.equal(
    (await api.request("/staff/products/", { method: "POST", body })).id,
    1,
  );
});
test("public requests forward cancellation and retain field errors", async () => {
  const signal = new AbortController().signal;
  const api = createClient({
    fetcher: async (url, options) => {
      assert.equal(url, "/api/auth/register/");
      assert.equal(options.signal, signal);
      return response({ username: ["Занято"] }, 400);
    },
  });
  await assert.rejects(
    api.request("/auth/register/", { method: "POST", body: {}, signal }),
    (e) => e.status === 400 && e.data.username[0] === "Занято",
  );
});
test("concurrent 401 requests share one refresh and retry once", async () => {
  let tokens = { access: "old", refresh: "refresh" },
    refreshes = 0;
  const api = createClient({
    getTokens: () => tokens,
    setTokens: (t) => {
      tokens = t;
    },
    fetcher: async (url, options) => {
      if (url.endsWith("/refresh/")) {
        refreshes++;
        await new Promise((r) => setTimeout(r, 10));
        return response({ access: "new" });
      }
      return options.headers.Authorization === "Bearer new"
        ? response({ id: 1 })
        : response({}, 401);
    },
  });
  const results = await Promise.all([
    api.request("/auth/me/", { auth: true }),
    api.request("/orders/", { auth: true }),
  ]);
  assert.equal(refreshes, 1);
  assert.equal(results[0].id, 1);
});
test("failed refresh clears credentials without looping", async () => {
  let tokens = { access: "old", refresh: "bad" },
    calls = 0;
  const api = createClient({
    getTokens: () => tokens,
    setTokens: (t) => {
      tokens = t;
    },
    fetcher: async () => {
      calls++;
      return response({ detail: "Expired" }, 401);
    },
  });
  await assert.rejects(api.request("/auth/me/", { auth: true }));
  assert.equal(tokens, null);
  assert.equal(calls, 2);
});
test("transient refresh network failure preserves credentials for retry", async () => {
  let tokens = { access: "old", refresh: "valid" };
  const api = createClient({
    getTokens: () => tokens,
    setTokens: (t) => {
      tokens = t;
    },
    fetcher: async (url) => {
      if (url.endsWith("/refresh/")) throw new TypeError("offline");
      return response({}, 401);
    },
  });
  await assert.rejects(api.request("/auth/me/", { auth: true }), /offline/);
  assert.equal(tokens.refresh, "valid");
});
test("a refresh completing after logout cannot resurrect the session", async () => {
  let tokens = { access: "old", refresh: "valid" };
  const api = createClient({
    getTokens: () => tokens,
    setTokens: (t) => {
      tokens = t;
    },
    fetcher: async (url) => {
      if (url.endsWith("/refresh/")) {
        tokens = null;
        return response({ access: "new" });
      }
      return response({}, 401);
    },
  });
  await assert.rejects(api.request("/auth/me/", { auth: true }));
  assert.equal(tokens, null);
});
test("delayed 401 cannot replay an account A order under account B", async () => {
  let tokens = { access: "A", refresh: "refresh-A" };
  const accountB = { access: "B", refresh: "refresh-B" };
  const calls = [];
  const api = createClient({
    getTokens: () => tokens,
    setTokens: (value) => {
      tokens = value;
    },
    fetcher: async (url, options) => {
      calls.push({ url, authorization: options.headers.Authorization });
      if (calls.length === 1) {
        tokens = accountB;
        return response({}, 401);
      }
      if (url.endsWith("/refresh/")) return response({ access: "A-new" });
      return response({ id: 99 }, 201);
    },
  });
  await assert.rejects(
    api.request("/orders/", {
      auth: true,
      method: "POST",
      body: { items: [{ product_id: 1, quantity: 1 }] },
    }),
    (error) => error.status === 401,
  );
  assert.equal(calls.length, 1);
  assert.equal(tokens, accountB);
});
test("switching accounts while refresh is pending prevents order replay", async () => {
  let tokens = { access: "A", refresh: "refresh-A" };
  const accountB = { access: "B", refresh: "refresh-B" };
  let calls = 0;
  const api = createClient({
    getTokens: () => tokens,
    setTokens: (value) => {
      tokens = value;
    },
    fetcher: async (url) => {
      calls++;
      if (url.endsWith("/refresh/")) {
        tokens = accountB;
        return response({ access: "A-new" });
      }
      return calls === 1 ? response({}, 401) : response({ id: 99 }, 201);
    },
  });
  await assert.rejects(
    api.request("/orders/", {
      auth: true,
      method: "POST",
      body: { items: [{ product_id: 1, quantity: 1 }] },
    }),
    (error) => error.status === 401,
  );
  assert.equal(calls, 2);
  assert.equal(tokens, accountB);
});
test("successful stale account response cannot expose its data to a new account", async () => {
  let tokens = { access: "A", refresh: "refresh-A" };
  const accountB = { access: "B", refresh: "refresh-B" };
  const api = createClient({
    getTokens: () => tokens,
    fetcher: async () => {
      tokens = accountB;
      return response({ username: "A" });
    },
  });
  await assert.rejects(
    api.request("/auth/me/", { auth: true }),
    (error) => error.status === 401,
  );
  assert.equal(tokens, accountB);
});
test("different sessions never share a pending refresh", async () => {
  let tokens = { access: "A", refresh: "refresh-A" },
    releaseA,
    signalStarted;
  const started = new Promise((resolve) => {
    signalStarted = resolve;
  });
  const held = new Promise((resolve) => {
    releaseA = resolve;
  });
  const refreshes = [];
  const api = createClient({
    getTokens: () => tokens,
    setTokens: (value) => {
      tokens = value;
    },
    fetcher: async (url, options) => {
      if (url.endsWith("/refresh/")) {
        const refresh = JSON.parse(options.body).refresh;
        refreshes.push(refresh);
        if (refresh === "refresh-A") {
          signalStarted();
          await held;
          return response({ access: "A-new" });
        }
        return response({ access: "B-new" });
      }
      return options.headers.Authorization === "Bearer B-new"
        ? response({ username: "B" })
        : response({}, 401);
    },
  });
  const a = api.request("/auth/me/", { auth: true });
  await started;
  tokens = { access: "B", refresh: "refresh-B" };
  const b = api.request("/auth/me/", { auth: true });
  // Release the first session after both requests have had time to start.
  await new Promise((resolve) => setTimeout(resolve, 10));
  releaseA();
  const results = await Promise.allSettled([a, b]);
  assert.equal(results[0].status, "rejected");
  assert.equal(results[1].status, "fulfilled");
  assert.equal(results[1].value.username, "B");
  assert.deepEqual(refreshes, ["refresh-A", "refresh-B"]);
});
