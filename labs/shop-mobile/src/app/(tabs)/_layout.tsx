import { Tabs } from "expo-router";
import { Text } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useShop } from "../../state";
import { colors } from "../../ui";
export default function Layout() {
  const { bottom } = useSafeAreaInsets();
  const { cart } = useShop();
  const count = cart.reduce((n, x) => n + x.quantity, 0);
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.green,
        headerTintColor: colors.ink,
        tabBarStyle: { height: 64 + bottom, paddingBottom: 8 + bottom },
        tabBarLabelStyle: { fontSize: 12 },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: "Каталог", tabBarIcon: () => <Text>▦</Text> }}
      />
      <Tabs.Screen
        name="cart"
        options={{
          title: "Корзина",
          tabBarBadge: count || undefined,
          tabBarIcon: () => <Text>▣</Text>,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{ title: "Профиль", tabBarIcon: () => <Text>●</Text> }}
      />
    </Tabs>
  );
}
