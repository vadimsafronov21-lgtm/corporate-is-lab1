import { router } from "expo-router";
import { Alert, FlatList, Pressable, Text, View } from "react-native";
import { useShop } from "../../state";
import { money } from "../../domain";
import { Button, Message, styles } from "../../ui";
export default function Cart() {
  const { cart, loaded, quantity, status, storageError } = useShop();
  if (!loaded) return <Message error={storageError} loading={!storageError} />;
  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={styles.content}
      data={cart}
      keyExtractor={(x) => String(x.product.id)}
      ItemSeparatorComponent={() => <View style={styles.separator} />}
      ListHeaderComponent={
        <>
          <Text style={styles.title}>Ваша корзина</Text>
          {storageError ? <Message error={storageError} /> : null}
        </>
      }
      ListEmptyComponent={
        <View style={styles.card}>
          <Text style={styles.text}>Пока пусто. Начните с каталога.</Text>
          <Button title="В каталог" onPress={() => router.navigate("/")} />
        </View>
      }
      renderItem={({ item }) => (
        <View style={styles.card}>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push(`/product/${item.product.id}`)}
          >
            <Text style={styles.heading}>{item.product.name}</Text>
          </Pressable>
          <Text style={styles.text}>
            {money(item.product.price)} × {item.quantity}
          </Text>
          <View style={styles.row}>
            <Button
              title="−"
              onPress={() => quantity(item.product.id, item.quantity - 1)}
            />
            <Text accessibilityLabel="Количество" style={styles.heading}>
              {item.quantity}
            </Text>
            <Button
              title="+"
              disabled={item.quantity >= item.product.stock}
              onPress={() => quantity(item.product.id, item.quantity + 1)}
            />
            <Button
              title="Удалить"
              onPress={() =>
                Alert.alert("Удалить товар?", item.product.name, [
                  { text: "Оставить", style: "cancel" },
                  {
                    text: "Удалить",
                    style: "destructive",
                    onPress: () => quantity(item.product.id, 0),
                  },
                ])
              }
            />
          </View>
        </View>
      )}
      ListFooterComponent={
        cart.length ? (
          <View style={[styles.card, { marginTop: 16 }]}>
            <Text style={styles.heading}>
              Итого:{" "}
              {money(
                cart.reduce(
                  (sum, x) =>
                    sum +
                    Math.round(Number(x.product.price) * 100) * x.quantity,
                  0,
                ) / 100,
              )}
            </Text>
            <Text style={styles.muted}>
              Окончательная сумма и остатки проверяются сервером.
            </Text>
            <Button
              title={
                status === "authenticated"
                  ? "Оформить заказ"
                  : "Войти и оформить"
              }
              onPress={() =>
                router.push(
                  status === "authenticated"
                    ? "/checkout"
                    : { pathname: "/login", params: { next: "checkout" } },
                )
              }
            />
          </View>
        ) : undefined
      }
    />
  );
}
