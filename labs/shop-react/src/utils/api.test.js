import { test } from "node:test";
import assert from "node:assert/strict";
import { createClient } from "../api.js";
const response = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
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
