export class ApiError extends Error {
  constructor(status, data) {
    super(
      typeof data?.detail === "string"
        ? data.detail
        : status === 404
          ? "Не найдено."
          : "Не удалось выполнить запрос. Проверьте данные и повторите.",
    );
    this.status = status;
    this.data = data;
  }
}
export function createClient({
  base = "/api",
  fetcher = (...args) => fetch(...args),
  getTokens = () => null,
  setTokens = () => {},
} = {}) {
  const refreshes = new Map();
  async function request(
    path,
    { body, auth = false, ...options } = {},
    retried = false,
  ) {
    const credentials = getTokens();
    const multipart =
      typeof FormData !== "undefined" && body instanceof FormData;
    const response = await fetcher(base.replace(/\/$/, "") + path, {
      ...options,
      headers: {
        ...(body !== undefined && !multipart
          ? { "Content-Type": "application/json" }
          : {}),
        ...(auth && credentials?.access
          ? { Authorization: `Bearer ${credentials.access}` }
          : {}),
        ...options.headers,
      },
      ...(body !== undefined
        ? { body: multipart ? body : JSON.stringify(body) }
        : {}),
    });
    const data =
      response.status === 204
        ? null
        : await response
            .json()
            .catch(() => ({ detail: "Сервер вернул некорректный ответ." }));
    // A response belongs to the session that sent it. Never refresh, clear,
    // or replay its request after logout or an account switch.
    if (auth && credentials?.refresh !== getTokens()?.refresh) {
      throw new ApiError(401, {
        detail: "Сессия изменилась. Повторите действие после входа.",
      });
    }
    if (response.status === 401 && auth && !retried && credentials?.refresh) {
      let refreshing = refreshes.get(credentials.refresh);
      if (!refreshing) {
        refreshing = (async () => {
          try {
            const fresh = await request("/auth/token/refresh/", {
              method: "POST",
              body: { refresh: credentials.refresh },
            });
            const next = { ...credentials, ...fresh };
            if (getTokens()?.refresh === credentials.refresh) setTokens(next);
            return next;
          } catch (error) {
            if (
              [400, 401].includes(error.status) &&
              getTokens()?.refresh === credentials.refresh
            )
              setTokens(null);
            throw error;
          } finally {
            refreshes.delete(credentials.refresh);
          }
        })();
        refreshes.set(credentials.refresh, refreshing);
      }
      const refreshed = await refreshing;
      if (!getTokens() || getTokens().refresh !== refreshed.refresh) {
        throw new ApiError(401, {
          detail: "Сессия изменилась. Повторите действие после входа.",
        });
      }
      return request(path, { ...options, body, auth }, true);
    }
    if (!response.ok) {
      if (response.status === 401 && auth) setTokens(null);
      throw new ApiError(response.status, data);
    }
    return data;
  }
  return { request };
}
