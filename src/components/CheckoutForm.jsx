import { useState } from 'react';
import { money, discountFor, validateCheckout } from '../utils';
const initial = { name:'', phone:'', email:'', delivery:'pickup', address:'', comment:'', agree:false, promo:'' };
export default function CheckoutForm({ total, disabled, onPlaceOrder }) {
  const [values, setValues] = useState(initial);
  const [submitted, setSubmitted] = useState(false);
  const errors = submitted ? validateCheckout(values) : {};
  const discount = discountFor(total, values.promo);
  const update = (key, value) => setValues(previous => ({ ...previous, [key]: value }));
  const field = (key, label, type = 'text') => <label>{label}<input type={type} value={values[key]} onChange={e => update(key,e.target.value)} aria-invalid={!!errors[key]} aria-describedby={errors[key] ? `error-${key}` : undefined}/>{errors[key] && <span className="field-error" id={`error-${key}`}>{errors[key]}</span>}</label>;
  function submit(event) {
    event.preventDefault();
    setSubmitted(true);
    if (disabled || Object.keys(validateCheckout(values)).length) return;
    onPlaceOrder(values);
    setValues(initial);
    setSubmitted(false);
  }
  return <section className="section" id="checkout"><span className="eyebrow">Последний шаг</span><h2>Оформление заказа</h2><form className="checkout" noValidate onSubmit={submit}><div className="form-grid">{field('name','Имя получателя')}{field('phone','Телефон','tel')}{field('email','Электронная почта','email')}{field('promo','Промокод')}</div><fieldset><legend>Способ получения</legend><label className="check"><input type="radio" name="delivery" value="pickup" checked={values.delivery === 'pickup'} onChange={() => update('delivery','pickup')}/>Самовывоз</label><label className="check"><input type="radio" name="delivery" value="courier" checked={values.delivery === 'courier'} onChange={() => update('delivery','courier')}/>Курьер</label></fieldset>{values.delivery === 'courier' && field('address','Адрес доставки')}<label>Комментарий<textarea rows="3" value={values.comment} onChange={e => update('comment',e.target.value)}/></label><label className="check"><input type="checkbox" checked={values.agree} onChange={e => update('agree',e.target.checked)}/>Согласен на обработку данных для оформления заказа</label>{errors.agree && <span className="field-error">{errors.agree}</span>}<div className="order-total"><div><p>Скидка: {money(discount)}</p><strong>К оплате: {money(total-discount)}</strong><small>STUDENT10 даёт скидку 10%. Это учебная форма без отправки данных на сервер.</small></div><button disabled={disabled} type="submit">Подтвердить заказ →</button></div>{disabled && <p className="muted">Для оформления добавьте товары в корзину.</p>}</form></section>;
}
