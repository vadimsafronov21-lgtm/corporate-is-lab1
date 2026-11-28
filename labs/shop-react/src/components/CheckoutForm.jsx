import { useState } from "react";
import { money, discountFor, validateCheckout } from "../utils";
const initial = {
  name: "",
  phone: "",
  email: "",
  delivery: "pickup",
  address: "",
  comment: "",
  agree: false,
  promo: "",
};
export default function CheckoutForm({ total, disabled, onPlaceOrder, user }) {
  const [values, setValues] = useState(() => ({
    ...initial,
    name: [user?.first_name, user?.last_name].filter(Boolean).join(" "),
    email: user?.email || "",
  }));
  const [submitted, setSubmitted] = useState(false),
    [pending, setPending] = useState(false),
    [serverError, setServerError] = useState(null);
  const clientErrors = submitted ? validateCheckout(values) : {};
  const errors = { ...serverError?.data, ...clientErrors };
  const discount = discountFor(total, values.promo);
  const update = (key, value) => {
    setValues((previous) => ({ ...previous, [key]: value }));
    setServerError(null);
  };
  const field = (key, label, type = "text") => {
    const error = errors[key] || (key === "promo" ? errors.promo_code : null);
    return (
      <label>
        {label}
        <input
          type={type}
          value={values[key]}
          onChange={(e) => update(key, e.target.value)}
          aria-invalid={!!error}
          aria-describedby={error ? `error-${key}` : undefined}
        />
        {error && (
          <span className="field-error" id={`error-${key}`}>
            {Array.isArray(error) ? error.join(" ") : error}
          </span>
        )}
      </label>
    );
  };
  async function submit(event) {
    event.preventDefault();
    setSubmitted(true);
    if (disabled || pending || Object.keys(validateCheckout(values)).length)
      return;
    setPending(true);
    setServerError(null);
    try {
      await onPlaceOrder(values);
    } catch (error) {
      setServerError(error);
    } finally {
      setPending(false);
    }
  }
  return (
    <section className="section" id="checkout">
      <span className="eyebrow">Последний шаг</span>
      <h2>Оформление заказа</h2>
      <form className="checkout" noValidate onSubmit={submit}>
        <div className="form-grid">
          {field("name", "Имя получателя")}
          {field("phone", "Телефон", "tel")}
          {field("email", "Электронная почта", "email")}
          {field("promo", "Промокод")}
        </div>
        <fieldset>
          <legend>Способ получения</legend>
          <label className="check">
            <input
              type="radio"
              name="delivery"
              value="pickup"
              checked={values.delivery === "pickup"}
              onChange={() => update("delivery", "pickup")}
            />
            Самовывоз
          </label>
          <label className="check">
            <input
              type="radio"
              name="delivery"
              value="courier"
              checked={values.delivery === "courier"}
              onChange={() => update("delivery", "courier")}
            />
            Курьер
          </label>
        </fieldset>
        {values.delivery === "courier" && field("address", "Адрес доставки")}
        <label>
          Комментарий
          <textarea
            rows="3"
            value={values.comment}
            onChange={(e) => update("comment", e.target.value)}
          />
          {errors.comment && (
            <span className="field-error">{String(errors.comment)}</span>
          )}
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={values.agree}
            onChange={(e) => update("agree", e.target.checked)}
          />
          Согласен на обработку данных для оформления заказа
        </label>
        {errors.agree && <span className="field-error">{errors.agree}</span>}
        {serverError && (
          <div className="field-error" role="alert">
            <p>{serverError.message}</p>
            {errors.items && <p>{JSON.stringify(errors.items)}</p>}
            {errors.non_field_errors && (
              <p>{String(errors.non_field_errors)}</p>
            )}
          </div>
        )}
        <div className="order-total">
          <div>
            <p>Скидка: {money(discount)}</p>
            <strong>К оплате: {money(total - discount)}</strong>
            <small>
              STUDENT10 даёт скидку 10%. Окончательные остатки и сумму проверит
              магазин.
            </small>
          </div>
          <button disabled={disabled || pending} type="submit">
            {pending ? "Оформляем…" : "Подтвердить заказ →"}
          </button>
        </div>
        {disabled && (
          <p className="muted">Для оформления добавьте товары в корзину.</p>
        )}
      </form>
    </section>
  );
}
