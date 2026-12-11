import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useRef,
} from "react";
import * as api from "./api";
import { addProduct, restoreCart } from "./domain";
import type { CartItem, Product, Tokens, User } from "./types";
type State = {
  status: "checking" | "guest" | "authenticated";
  user: User | null;
  authError: string;
  signIn: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  retry: () => void;
  cart: CartItem[];
  loaded: boolean;
  storageError: string;
  add: (p: Product) => void;
  quantity: (id: number, n: number) => void;
  clear: () => void;
};
const Context = createContext<State | null>(null);
export function Provider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<State["status"]>("checking");
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [storageError, setStorageError] = useState("");
  const writes = useRef(Promise.resolve());
  useEffect(() => {
    let alive = true;
    api.onExpired(() => {
      setUser(null);
      setStatus("guest");
    });
    (async () => {
      setStatus("checking");
      setAuthError("");
      try {
        await api.loadTokens();
        const value = await api.request<User>("auth/me/", {}, true);
        if (alive) {
          setUser(value);
          setStatus("authenticated");
        }
      } catch (e) {
        if (alive) {
          if (!(e instanceof api.ApiError && e.status === 401))
            setAuthError(
              e instanceof Error ? e.message : "Не удалось восстановить вход",
            );
          setStatus("guest");
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, [attempt]);
  useEffect(() => {
    AsyncStorage.getItem("shop.cart.v1")
      .then((raw) => {
        setCart(restoreCart(raw));
        setLoaded(true);
      })
      .catch(() =>
        setStorageError(
          "Не удалось прочитать корзину. Перезапустите приложение, чтобы повторить чтение.",
        ),
      );
  }, []);
  useEffect(() => {
    if (!loaded) return;
    writes.current = writes.current
      .then(() => AsyncStorage.setItem("shop.cart.v1", JSON.stringify(cart)))
      .catch(() =>
        setStorageError("Корзина не сохранена: проверьте свободное место."),
      );
  }, [cart, loaded]);
  const value: State = {
    status,
    user,
    authError,
    retry: () => setAttempt((x) => x + 1),
    cart,
    loaded,
    storageError,
    signIn: async (username, password) => {
      const tokens = await api.post<Tokens>("auth/token/", {
        username,
        password,
      });
      await api.saveTokens(tokens);
      const u = await api.request<User>("auth/me/", {}, true);
      setUser(u);
      setAuthError("");
      setStatus("authenticated");
    },
    logout: async () => {
      await api.saveTokens(null);
      setUser(null);
      setStatus("guest");
    },
    add: (p) => {
      if (loaded) setCart((c) => addProduct(c, p));
    },
    quantity: (id, n) => {
      if (loaded)
        setCart((c) =>
          c.flatMap((x) =>
            x.product.id === id
              ? n <= 0 || x.product.stock <= 0
                ? []
                : [{ ...x, quantity: Math.min(n, x.product.stock) }]
              : [x],
          ),
        );
    },
    clear: () => setCart([]),
  };
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useShop() {
  const value = useContext(Context);
  if (!value) throw new Error("Missing shop provider");
  return value;
}
