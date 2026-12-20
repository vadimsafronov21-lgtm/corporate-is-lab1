import { useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { useShop } from "./useShop";
import { useDocumentTitle } from "./hooks";
import { safeReturn } from "./domain";
import { Field, Failure } from "./ui";
export default function Account({ mode }) {
  return <AccountForm key={mode} mode={mode} />;
}
function AccountForm({ mode }) {
  const { api, user, setUser, login } = useShop(),
    navigate = useNavigate(),
    location = useLocation(),
    profile = mode === "profile",
    register = mode === "register";
  useDocumentTitle(profile ? "Профиль" : register ? "Регистрация" : "Вход");
  const [values, setValues] = useState({
      username: user?.username || "",
      password: "",
      first_name: user?.first_name || "",
      email: user?.email || "",
      phone: user?.phone || "",
    }),
    [errors, setErrors] = useState({}),
    [error, setError] = useState(null),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    lock = useRef(false);
  const change = (key) => (e) =>
    setValues((v) => ({ ...v, [key]: e.target.value }));
  async function submit(e) {
    e.preventDefault();
    if (lock.current) return;
    const next = {};
    if (!profile && !/^[\w.@+-]{3,150}$/.test(values.username))
      next.username = "От 3 до 150 букв, цифр или символов @ . + - _";
    if (!profile && values.password.length < (register ? 8 : 1))
      next.password = register ? "Не меньше 8 символов." : "Введите пароль.";
    if ((register || profile) && !/^\S+@\S+\.\S+$/.test(values.email))
      next.email = "Укажите корректную почту.";
    if (
      (register || profile) &&
      values.phone &&
      !/^\+?[\d\s()-]{10,25}$/.test(values.phone)
    )
      next.phone = "Введите от 10 до 15 цифр телефона.";
    setErrors(next);
    if (Object.keys(next).length) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      if (profile) {
        const me = await api.request("/auth/me/", {
          auth: true,
          method: "PATCH",
          body: {
            first_name: values.first_name,
            email: values.email,
            phone: values.phone,
          },
        });
        setUser(me);
        setMessage("Профиль сохранён");
      } else {
        if (register)
          await api.request("/auth/register/", {
            method: "POST",
            body: values,
          });
        await login({ username: values.username, password: values.password });
        navigate(safeReturn(location.state?.from), { replace: true });
      }
    } catch (err) {
      setError(err);
      setErrors(err.data || {});
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <section className="narrow">
      <p className="eyebrow">ТВОЙ SPORTSHIFT</p>
      <h1>
        {profile
          ? "Личный кабинет"
          : register
            ? "Создать аккаунт"
            : "С возвращением"}
      </h1>
      <form onSubmit={submit}>
        {!profile && (
          <Field
            label="Логин"
            autoComplete="username"
            required
            minLength="3"
            maxLength="150"
            value={values.username}
            onChange={change("username")}
            error={errors.username}
          />
        )}{" "}
        {!profile && (
          <Field
            label="Пароль"
            type="password"
            autoComplete={register ? "new-password" : "current-password"}
            required
            minLength={register ? 8 : 1}
            value={values.password}
            onChange={change("password")}
            error={errors.password}
          />
        )}{" "}
        {(register || profile) && (
          <>
            <Field
              label="Имя"
              maxLength="150"
              value={values.first_name}
              onChange={change("first_name")}
              error={errors.first_name}
            />
            <Field
              label="Электронная почта"
              type="email"
              required
              value={values.email}
              onChange={change("email")}
              error={errors.email}
            />
            <Field
              label="Телефон"
              type="tel"
              value={values.phone}
              onChange={change("phone")}
              error={errors.phone}
            />
          </>
        )}
        {error && <Failure error={error} />}
        <button disabled={busy}>
          {busy
            ? "Сохраняем…"
            : profile
              ? "Сохранить"
              : register
                ? "Зарегистрироваться"
                : "Войти"}
        </button>
        <p role="status">{message}</p>
      </form>
      {profile ? (
        <Link to="/orders">Мои заказы →</Link>
      ) : (
        <Link to={register ? "/login" : "/register"} state={location.state}>
          {register
            ? "Уже есть аккаунт? Войти"
            : "Нет аккаунта? Зарегистрироваться"}
        </Link>
      )}
    </section>
  );
}
