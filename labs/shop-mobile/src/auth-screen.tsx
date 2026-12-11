import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Text } from "react-native";
import { post, fieldErrors } from "./api";
import { useShop } from "./state";
import { Button, Field, FormScreen, Message, styles } from "./ui";
export default function AuthScreen({
  register = false,
}: {
  register?: boolean;
}) {
  const { next } = useLocalSearchParams<{ next?: string }>();
  const { signIn, status } = useShop();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [email, setEmail] = useState("");
  const [firstName, setFirstName] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (status === "authenticated") {
      if (next === "checkout") router.replace("/checkout");
      else if (router.canGoBack()) router.back();
      else router.replace("/profile");
    }
  }, [status, next]);
  async function submit() {
    setErrors({});
    const local: Record<string, string> = {};
    if (!username.trim()) local.username = "Введите логин";
    if (!password) local.password = "Введите пароль";
    if (register && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      local.email = "Укажите корректную почту";
    if (Object.keys(local).length) {
      setErrors(local);
      return;
    }
    setBusy(true);
    try {
      if (register)
        await post("auth/register/", {
          username: username.trim(),
          password,
          email,
          first_name: firstName,
        });
      await signIn(username.trim(), password);
    } catch (e) {
      setErrors(fieldErrors(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <FormScreen>
      <Text style={styles.title}>
        {register ? "Давайте знакомиться" : "С возвращением"}
      </Text>
      <Text style={styles.muted}>
        Один аккаунт для сайта и мобильного магазина.
      </Text>
      <Field
        label="Логин"
        value={username}
        onChangeText={setUsername}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="ascii-capable"
        textContentType="username"
        autoComplete="username"
        error={errors.username}
      />
      {register ? (
        <>
          <Field
            label="Имя"
            value={firstName}
            onChangeText={setFirstName}
            autoComplete="given-name"
            error={errors.first_name}
          />
          <Field
            label="Почта"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            error={errors.email}
          />
        </>
      ) : null}
      <Field
        label="Пароль"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        keyboardType="ascii-capable"
        autoCapitalize="none"
        autoCorrect={false}
        textContentType={register ? "newPassword" : "password"}
        autoComplete={register ? "new-password" : "current-password"}
        error={errors.password}
      />
      {register ? (
        <Text style={styles.muted}>
          Не менее 8 символов. Избегайте простых паролей и личных данных.
        </Text>
      ) : null}
      {errors.detail || errors.non_field_errors || errors._form ? (
        <Message
          error={errors.detail || errors.non_field_errors || errors._form}
        />
      ) : null}
      <Button
        title={busy ? "Подождите…" : register ? "Создать аккаунт" : "Войти"}
        disabled={busy}
        onPress={submit}
      />
      <Button
        title={register ? "Уже есть аккаунт" : "Зарегистрироваться"}
        disabled={busy}
        onPress={() =>
          router.replace({
            pathname: register ? "/login" : "/register",
            params: { next: next || "" },
          })
        }
      />
    </FormScreen>
  );
}
