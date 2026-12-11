import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { FlatList, Text, View } from "react-native";
import { request } from "../../api";
import type { Order } from "../../types";
import { money } from "../../domain";
import { useShop } from "../../state";
import { Button, Message, styles } from "../../ui";
export default function Profile() {
  const { user, status, logout, authError, retry } = useShop();
  const [orders, setOrders] = useState<Order[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const load = useCallback(() => {
    let alive = true;
    if (status !== "authenticated") {
      setOrders([]);
      return () => {};
    }
    setBusy(true);
    setError("");
    request<Order[]>("orders/", {}, true)
      .then((data) => {
        if (alive) setOrders(data);
      })
      .catch((e) => {
        if (alive) setError(e.message);
      })
      .finally(() => {
        if (alive) setBusy(false);
      });
    return () => {
      alive = false;
    };
  }, [status]);
  useFocusEffect(load);
  if (status !== "authenticated")
    return (
      <View style={[styles.screen, styles.content]}>
        <Text style={styles.title}>Ваш профиль</Text>
        <Text style={styles.text}>Войдите, чтобы увидеть свои заказы.</Text>
        {authError ? (
          <>
            <Message error={authError} />
            <Button title="Восстановить вход" onPress={retry} />
          </>
        ) : null}
        <Button title="Войти" onPress={() => router.push("/login")} />
        <Button title="Регистрация" onPress={() => router.push("/register")} />
      </View>
    );
  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={styles.content}
      data={orders}
      keyExtractor={(x) => String(x.id)}
      refreshing={busy}
      onRefresh={load}
      ItemSeparatorComponent={() => <View style={styles.separator} />}
      ListHeaderComponent={
        <View style={{ gap: 14, marginBottom: 16 }}>
          <Text style={styles.title}>{user?.first_name || user?.username}</Text>
          <Text style={styles.text}>{user?.email}</Text>
          <Button
            title="Выйти"
            onPress={() => logout().catch((e) => setError(e.message))}
          />
          <Text style={styles.heading}>Мои заказы</Text>
          {error ? (
            <>
              <Message error={error} />
              <Button title="Повторить" onPress={load} />
            </>
          ) : null}
        </View>
      }
      ListEmptyComponent={
        !busy && !error ? (
          <Text style={styles.text}>Заказов пока нет.</Text>
        ) : undefined
      }
      renderItem={({ item }) => (
        <View style={styles.card}>
          <Text style={styles.heading}>
            №{item.id} · {money(item.total)}
          </Text>
          <Text style={styles.text}>{item.status_display}</Text>
          <Text style={styles.muted}>
            {new Date(item.created_at).toLocaleString("ru-RU")}
          </Text>
          <Button
            title="Открыть заказ"
            onPress={() => router.push(`/orders/${item.id}`)}
          />
        </View>
      )}
    />
  );
}
