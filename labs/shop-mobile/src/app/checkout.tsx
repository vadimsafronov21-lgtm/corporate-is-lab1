import { router } from "expo-router";
import { useState } from "react";
import { Text } from "react-native";
import { post, fieldErrors } from "../api";
import { checkoutErrors, money } from "../domain";
import { useShop } from "../state";
import type { Checkout, Order } from "../types";
import { Button, Field, FormScreen, Message, styles } from "../ui";
export default function CheckoutScreen() {
  const { cart, loaded, user, clear } = useShop();
  const [values, setValues] = useState<Checkout>({
    name: [user?.first_name, user?.last_name].filter(Boolean).join(" "),
    phone: "",
    email: user?.email || "",
    address: "Самовывоз",
    comment: "",
    promo_code: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const edit = (key: keyof Checkout) => (value: string) =>
    setValues((v) => ({ ...v, [key]: value }));
  async function submit() {
    if (busy) return;
    const local = checkoutErrors(values);
    setErrors(local);
    if (Object.keys(local).length) return;
    setBusy(true);
    try {
      const order = await post<Order>(
        "orders/",
        {
          ...values,
          items: cart.map((x) => ({
            product_id: x.product.id,
            quantity: x.quantity,
          })),
        },
        true,
      );
      clear();
      router.replace(`/orders/${order.id}`);
    } catch (e) {
      setErrors(fieldErrors(e));
    } finally {
      setBusy(false);
    }
  }
  if (!loaded) return <Message loading />;
  if (!cart.length)
    return (
      <FormScreen>
        <Text style={styles.text}>Корзина пуста.</Text>
        <Button title="В каталог" onPress={() => router.replace("/")} />
      </FormScreen>
    );
  return (
    <FormScreen>
      <Text style={styles.title}>Последний шаг</Text>
      <Text style={styles.text}>
        {cart.reduce((n, x) => n + x.quantity, 0)} шт. ·{" "}
        {money(
          cart.reduce(
            (n, x) =>
              n + Math.round(Number(x.product.price) * 100) * x.quantity,
            0,
          ) / 100,
        )}
      </Text>
      <Text style={styles.muted}>
        Цена и доступность уточняются при оформлении. STUDENT10 даёт скидку 10%.
      </Text>
      <Field
        label="Получатель"
        value={values.name}
        onChangeText={edit("name")}
        error={errors.name}
        autoComplete="name"
        maxLength={150}
      />
      <Field
        label="Телефон"
        value={values.phone}
        onChangeText={edit("phone")}
        error={errors.phone}
        keyboardType="phone-pad"
        autoComplete="tel"
        maxLength={30}
      />
      <Field
        label="Почта"
        value={values.email}
        onChangeText={edit("email")}
        error={errors.email}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
      />
      <Field
        label="Адрес / самовывоз"
        value={values.address}
        onChangeText={edit("address")}
        error={errors.address}
        maxLength={300}
      />
      <Field
        label="Промокод"
        value={values.promo_code}
        onChangeText={edit("promo_code")}
        error={errors.promo_code}
        autoCapitalize="characters"
        maxLength={40}
      />
      <Field
        label="Комментарий"
        value={values.comment}
        onChangeText={edit("comment")}
        error={errors.comment}
        multiline
        maxLength={5000}
      />
      {errors.items ||
      errors.detail ||
      errors.non_field_errors ||
      errors._form ? (
        <Message
          error={
            errors.items ||
            errors.detail ||
            errors.non_field_errors ||
            errors._form
          }
        />
      ) : null}
      <Button
        disabled={busy}
        title={busy ? "Оформляем…" : "Подтвердить заказ"}
        onPress={submit}
      />
    </FormScreen>
  );
}
