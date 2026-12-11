import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, ScrollView, Text } from "react-native";
import { request } from "../../api";
import type { Product } from "../../types";
import { money } from "../../domain";
import { useShop } from "../../state";
import { Button, Message, ProductImage, styles } from "../../ui";
export default function Detail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [product, setProduct] = useState<Product | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const { add, loaded, cart } = useShop();
  useEffect(() => {
    let alive = true;
    // Clear the previous remote product when the route or retry changes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setProduct(null);
    setError("");
    request<Product>(`catalog/products/${id}/`)
      .then((p) => {
        if (alive) setProduct(p);
      })
      .catch((e) => {
        if (alive) setError(e.message);
      });
    return () => {
      alive = false;
    };
  }, [id, attempt]);
  if (!product)
    return (
      <>
        <Message error={error} loading={!error} />
        {error ? (
          <Button title="Повторить" onPress={() => setAttempt((x) => x + 1)} />
        ) : null}
      </>
    );
  const n = cart.find((x) => x.product.id === product.id)?.quantity || 0;
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <ProductImage key={product.id} uri={product.image} />
      <Text style={styles.muted}>{product.category_name}</Text>
      <Text style={styles.title}>{product.name}</Text>
      <Text style={styles.heading}>{money(product.price)}</Text>
      {product.old_price ? (
        <Text style={[styles.muted, { textDecorationLine: "line-through" }]}>
          {money(product.old_price)}
        </Text>
      ) : null}
      <Text style={styles.text}>
        {product.description || "Описание пока не добавлено."}
      </Text>
      <Text style={styles.muted}>
        Остаток: {product.stock} · В корзине: {n}
      </Text>
      <Button
        disabled={!loaded || n >= product.stock}
        title={product.stock === 0 ? "Нет в наличии" : "Добавить в корзину"}
        onPress={() => {
          add(product);
          Alert.alert("Добавлено", "Товар в корзине.");
        }}
      />
    </ScrollView>
  );
}
