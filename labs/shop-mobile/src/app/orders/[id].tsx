import { useLocalSearchParams, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, ScrollView, Text, View } from "react-native";
import { post, request } from "../../api";
import type { Order } from "../../types";
import { money } from "../../domain";
import { Button, Message, styles } from "../../ui";
export default function OrderDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      setError("");
      request<Order>(`orders/${id}/`, {}, true)
        .then((o) => {
          if (alive) setOrder(o);
        })
        .catch((e) => {
          if (alive) setError(e.message);
        });
      return () => {
        alive = false;
      };
      // The retry counter deliberately invalidates this focused request.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [id, attempt]),
  );
  async function cancel() {
    setBusy(true);
    setError("");
    try {
      const data = await post<Order>(`orders/${id}/cancel/`, {}, true);
      setOrder(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка отмены");
    } finally {
      setBusy(false);
    }
  }
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {error ? (
        <>
          <Message error={error} />
          <Button title="Обновить" onPress={() => setAttempt((x) => x + 1)} />
        </>
      ) : null}
      {!order && !error ? <Message loading /> : null}
      {order ? (
        <>
          <Text style={styles.title}>Заказ №{order.id}</Text>
          <Text style={styles.heading}>{order.status_display}</Text>
          <Text style={styles.muted}>
            {new Date(order.created_at).toLocaleString("ru-RU")}
          </Text>
          {order.items.map((x) => (
            <View key={x.id} style={styles.card}>
              <Text style={styles.heading}>{x.name}</Text>
              <Text style={styles.text}>
                {x.quantity} × {money(x.price)} = {money(x.line_total)}
              </Text>
            </View>
          ))}
          <Text style={styles.text}>Товары: {money(order.subtotal)}</Text>
          <Text style={styles.text}>Скидка: {money(order.discount)}</Text>
          <Text style={styles.heading}>Итого: {money(order.total)}</Text>
          <Text style={styles.text}>
            {order.name}
            {"\n"}
            {order.phone}
            {"\n"}
            {order.email}
            {"\n"}
            {order.address}
          </Text>
          {order.comment ? (
            <Text style={styles.text}>{order.comment}</Text>
          ) : null}
          {order.status === "new" ? (
            <Button
              title={busy ? "Отменяем…" : "Отменить заказ"}
              disabled={busy}
              onPress={() =>
                Alert.alert("Отменить заказ?", "Товары вернутся на склад.", [
                  { text: "Оставить", style: "cancel" },
                  {
                    text: "Отменить заказ",
                    style: "destructive",
                    onPress: cancel,
                  },
                ])
              }
            />
          ) : null}
        </>
      ) : null}
    </ScrollView>
  );
}
