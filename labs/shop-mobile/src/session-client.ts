import type { Tokens } from "./types.ts";
export class ApiError extends Error {
  status: number;
  fields: Record<string, unknown>;
  constructor(status: number, fields: Record<string, unknown>) {
    super(
      typeof fields.detail === "string"
        ? fields.detail
        : Array.isArray(fields.non_field_errors)
          ? fields.non_field_errors.join(" ")
          : "Проверьте данные запроса.",
    );
    this.status = status;
    this.fields = fields;
  }
}
export class SessionChangedError extends Error {
  constructor() {
    super("Аккаунт изменился. Повторите действие в текущем аккаунте.");
  }
}
type Options = {
  send: (path: string, init: RequestInit) => Promise<unknown>;
  persist: (tokens: Tokens | null) => Promise<void>;
  expired: () => void;
};

export function createSessionClient({ send, persist, expired }: Options) {
  // Identity represents one login, not an access-token revision.
  type Session = { tokens: Tokens | null };
  let session: Session = { tokens: null };
  let writes = Promise.resolve();
  const refreshing = new Map<Session, Promise<Session>>();
  function write(current: Session, value: Tokens | null) {
    const pending = writes.then(() => {
      if (session === current && current.tokens === value)
        return persist(value);
    });
    writes = pending.catch(() => {});
    return pending;
  }
  async function setTokens(value: Tokens | null) {
    const previous = session;
    const next: Session = { tokens: value };
    session = next; // Invalidate the previous login immediately, before disk I/O.
    try {
      await write(next, value);
    } catch (e) {
      if (session === next) session = previous;
      throw e;
    }
  }
  async function refresh(current: Session): Promise<Session> {
    if (session !== current) throw new SessionChangedError();
    const old = current.tokens;
    if (!old) throw new ApiError(401, { detail: "Войдите снова." });
    try {
      const value = (await send("auth/token/refresh/", {
        method: "POST",
        body: JSON.stringify({ refresh: old.refresh }),
      })) as { access: string };
      if (session !== current) throw new SessionChangedError();
      const updated = { ...old, access: value.access };
      current.tokens = updated;
      try {
        await write(current, updated);
      } catch (e) {
        if (session === current && current.tokens === updated)
          current.tokens = old;
        throw e;
      }
      if (session !== current) throw new SessionChangedError();
      return current;
    } catch (e) {
      if (
        session === current &&
        e instanceof ApiError &&
        (e.status === 400 || e.status === 401)
      ) {
        const clearing = setTokens(null);
        const cleared = session;
        await clearing;
        if (session === cleared) expired();
      }
      throw e;
    }
  }
  async function request<T>(
    path: string,
    init: RequestInit = {},
    auth = false,
  ): Promise<T> {
    const current = session;
    const initial = current.tokens;
    const run = (credentials: Tokens | null) =>
      send(path, {
        ...init,
        headers: {
          ...init.headers,
          ...(auth && credentials
            ? { Authorization: `Bearer ${credentials.access}` }
            : {}),
        },
      }) as Promise<T>;
    try {
      const result = await run(initial);
      if (auth && session !== current) throw new SessionChangedError();
      return result;
    } catch (e) {
      if (auth && session !== current) throw new SessionChangedError();
      if (!auth || !(e instanceof ApiError) || e.status !== 401) throw e;
      // A late 401 may arrive after another request already refreshed this login.
      if (current.tokens === initial) {
        let pending = refreshing.get(current);
        if (!pending) {
          pending = refresh(current).finally(() => {
            refreshing.delete(current);
          });
          refreshing.set(current, pending);
        }
        await pending;
      } else {
        // If persistence is still pending, share its result before replaying.
        const pending = refreshing.get(current);
        if (pending) await pending;
      }
      if (session !== current) throw new SessionChangedError();
      const result = await run(current.tokens);
      if (session !== current) throw new SessionChangedError();
      return result;
    }
  }
  return { setTokens, request, getTokens: () => session.tokens };
}
