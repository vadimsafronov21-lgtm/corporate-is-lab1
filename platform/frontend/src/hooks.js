import { useEffect, useState } from "react";
import { useShop } from "./useShop";
export function useRequest(path, auth = false) {
  const { api } = useShop(),
    [version, setVersion] = useState(0),
    [state, setState] = useState({ data: null, error: null, loading: true });
  useEffect(() => {
    const controller = new AbortController();

    // A new external request starts a new loading state.
    // oxlint-disable-next-line react/set-state-in-effect
    setState({ data: null, error: null, loading: true });
    api
      .request(path, { auth, signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted)
          setState({ data, error: null, loading: false });
      })
      .catch((error) => {
        if (!controller.signal.aborted && error.name !== "AbortError")
          setState({ data: null, error, loading: false });
      });
    return () => {
      controller.abort();
    };
  }, [path, auth, version, api]);
  return { ...state, reload: () => setVersion((v) => v + 1) };
}
export function useDocumentTitle(title) {
  const { cart } = useShop();
  const count = cart.reduce((n, row) => n + row.quantity, 0);
  useEffect(() => {
    document.title = `${title} — SPORTSHIFT${count ? ` (${count})` : ""}`;
  }, [title, count]);
}
export function useDebounce(value, delay = 350) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}
