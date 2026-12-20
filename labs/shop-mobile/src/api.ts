import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import type { Tokens } from "./types";
import { ApiError, createSessionClient } from "./session-client";
export { ApiError } from "./session-client";
const configured = process.env.EXPO_PUBLIC_API_URL;
export const API_URL = (configured || "http://127.0.0.1:8001/api").replace(
  /\/$/,
  "",
);
let expired: () => void = () => {};
const key = "shop.jwt.v1";
export function onExpired(handler: () => void) {
  expired = handler;
}
const client = createSessionClient({
  send: fetchJSON,
  expired: () => expired(),
  persist: async (value) => {
    if (Platform.OS === "web") return;
    if (value) await SecureStore.setItemAsync(key, JSON.stringify(value));
    else await SecureStore.deleteItemAsync(key);
  },
});
export const saveTokens = client.setTokens;
export async function loadTokens() {
  if (Platform.OS === "web") return;
  const raw = await SecureStore.getItemAsync(key);
  let value: Tokens | null = null;
  try {
    const parsed = JSON.parse(raw || "null");
    if (
      typeof parsed?.access === "string" &&
      typeof parsed?.refresh === "string"
    )
      value = parsed;
  } catch {
    /* Corrupt stored credentials are removed through SecureStore. */
  }
  await saveTokens(value);
}
export function fieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError))
    return { _form: error instanceof Error ? error.message : "Ошибка запроса" };
  return Object.fromEntries(
    Object.entries(error.fields).map(([k, v]) => [
      k,
      Array.isArray(v)
        ? v
            .map((x) => (typeof x === "string" ? x : JSON.stringify(x)))
            .join(" ")
        : typeof v === "string"
          ? v
          : JSON.stringify(v),
    ]),
  );
}
async function fetchJSON(path: string, init: RequestInit = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(`${API_URL}/${path.replace(/^\//, "")}`, {
      ...init,
      signal: controller.signal,
      headers: { "Content-Type": "application/json", ...init.headers },
    });
    const text = await response.text();
    let data;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      throw new Error(
        `Сервер вернул не JSON (HTTP ${response.status}). Проверьте EXPO_PUBLIC_API_URL и ALLOWED_HOSTS.`,
      );
    }
    if (!response.ok)
      throw new ApiError(
        response.status,
        data || { detail: `HTTP ${response.status}` },
      );
    return data;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (
      error instanceof Error &&
      (error.name === "AbortError" || error instanceof TypeError)
    )
      throw new Error(
        `Сервер ${API_URL} недоступен. Проверьте Wi-Fi, адрес и запуск Django на 0.0.0.0:8001.`,
      );
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
export const request = client.request;
export const post = <T>(path: string, body: unknown, auth = false) =>
  request<T>(path, { method: "POST", body: JSON.stringify(body) }, auth);
