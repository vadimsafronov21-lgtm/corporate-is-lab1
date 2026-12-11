import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Provider, useShop } from "../state";
import { Message, colors } from "../ui";
function Navigator() {
  const { status } = useShop();
  if (status === "checking") return <Message loading />;
  return (
    <Stack
      screenOptions={{
        headerTintColor: colors.ink,
        contentStyle: { backgroundColor: colors.paper },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="product/[id]" options={{ title: "Товар" }} />
      <Stack.Screen
        name="login"
        options={{ presentation: "modal", title: "Вход" }}
      />
      <Stack.Screen
        name="register"
        options={{ presentation: "modal", title: "Регистрация" }}
      />
      <Stack.Protected guard={status === "authenticated"}>
        <Stack.Screen
          name="checkout"
          options={{ title: "Оформление заказа" }}
        />
        <Stack.Screen name="orders/[id]" options={{ title: "Заказ" }} />
      </Stack.Protected>
    </Stack>
  );
}
export default function Layout() {
  return (
    <SafeAreaProvider>
      <Provider>
        <StatusBar style="dark" />
        <Navigator />
      </Provider>
    </SafeAreaProvider>
  );
}
