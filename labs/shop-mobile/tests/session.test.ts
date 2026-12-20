import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ApiError,
  createSessionClient,
  SessionChangedError,
} from "../src/session-client.ts";
import type { Tokens } from "../src/types.ts";
const A: Tokens = { access: "a", refresh: "ra" },
  B: Tokens = { access: "b", refresh: "rb" };
function deferred<T>() {
  let resolve!: (value: T) => void, reject!: (error: unknown) => void;
  const promise = new Promise<T>((a, b) => {
    resolve = a;
    reject = b;
  });
  return { promise, resolve, reject };
}
test("delayed old-account 401 never replays an order under the new account", async () => {
  const reply = deferred<unknown>();
  const calls: string[] = [];
  const c = createSessionClient({
    persist: async () => {},
    expired: () => {},
    send: async (path) => {
      calls.push(path);
      return path === "orders/" ? reply.promise : { access: "b2" };
    },
  });
  await c.setTokens(A);
  const request = c.request(
    "orders/",
    { method: "POST", body: "private A order" },
    true,
  );
  await c.setTokens(B);
  reply.reject(new ApiError(401, {}));
  await assert.rejects(request, SessionChangedError);
  assert.deepEqual(calls, ["orders/"]);
  assert.equal(c.getTokens(), B);
});
test("old refresh rejection cannot clear or expire a new login", async () => {
  const reply = deferred<unknown>();
  const entered = deferred<void>();
  let expired = 0;
  const c = createSessionClient({
    persist: async () => {},
    expired: () => {
      expired++;
    },
    send: async (path) => {
      if (path === "auth/token/refresh/") {
        entered.resolve();
        return reply.promise;
      }
      throw new ApiError(401, {});
    },
  });
  await c.setTokens(A);
  const request = c.request("orders/", {}, true);
  await entered.promise;
  await c.setTokens(B);
  reply.reject(new ApiError(401, {}));
  await assert.rejects(request);
  assert.equal(c.getTokens(), B);
  assert.equal(expired, 0);
});
test("logout blocks old pending requests from refreshing or replaying", async () => {
  const reply = deferred<unknown>();
  let calls = 0;
  const c = createSessionClient({
    persist: async () => {},
    expired: () => {},
    send: async () => {
      calls++;
      return reply.promise;
    },
  });
  await c.setTokens(A);
  const request = c.request("orders/", {}, true);
  await c.setTokens(null);
  reply.reject(new ApiError(401, {}));
  await assert.rejects(request, SessionChangedError);
  assert.equal(calls, 1);
  assert.equal(c.getTokens(), null);
});
test("concurrent 401s in one session share refresh and capture its Bearer token", async () => {
  const reply = deferred<unknown>();
  const entered = deferred<void>();
  let refreshes = 0;
  const c = createSessionClient({
    persist: async () => {},
    expired: () => {},
    send: async (path, init) => {
      if (path === "auth/token/refresh/") {
        refreshes++;
        entered.resolve();
        return reply.promise;
      }
      if ((init.headers as Record<string, string>).Authorization === "Bearer a")
        throw new ApiError(401, {});
      return "ok";
    },
  });
  await c.setTokens(A);
  const one = c.request("orders/", {}, true),
    two = c.request("auth/me/", {}, true);
  await entered.promise;
  reply.resolve({ access: "a2" });
  assert.deepEqual(await Promise.all([one, two]), ["ok", "ok"]);
  assert.equal(refreshes, 1);
});

test("same-account delayed 401 reuses refreshed credentials; successful old responses remain valid", async () => {
  const slow401 = deferred<unknown>(),
    slowOK = deferred<unknown>();
  let refreshes = 0;
  const c = createSessionClient({
    persist: async () => {},
    expired: () => {},
    send: async (path, init) => {
      if (path === "auth/token/refresh/") {
        refreshes++;
        return { access: "a2" };
      }
      if (
        (init.headers as Record<string, string>).Authorization === "Bearer a"
      ) {
        if (path === "slow401") return slow401.promise;
        if (path === "slowOK") return slowOK.promise;
        throw new ApiError(401, {});
      }
      return "ok";
    },
  });
  await c.setTokens(A);
  const delayed = c.request("slow401", {}, true),
    successful = c.request("slowOK", {}, true);
  assert.equal(await c.request("first", {}, true), "ok");
  slow401.reject(new ApiError(401, {}));
  slowOK.resolve("late success");
  assert.equal(await delayed, "ok");
  assert.equal(await successful, "late success");
  assert.equal(refreshes, 1);
});
