import { Link } from "react-router";
import { money, FREE_DELIVERY_FROM } from "../utils";
export default function Cart({
  rows,
  total,
  onSetQuantity,
  onRemove,
  onClear,
}) {
  return (
    <section className="section" id="cart">
      <div className="section-title">
        <div>
          <span className="eyebrow">Ваш выбор</span>
          <h2>Корзина</h2>
        </div>
        {rows.length > 0 && (
          <button className="secondary" onClick={onClear}>
            Очистить
          </button>
        )}
      </div>
      {rows.length === 0 ? (
        <div className="empty">
          Корзина пока пуста. Выберите товары в каталоге.
        </div>
      ) : (
        <div className="cart-panel">
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Товар</th>
                  <th>Цена</th>
                  <th>Количество</th>
                  <th>Сумма</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ product, quantity }) => (
                  <tr key={product.id}>
                    <td>
                      <strong>{product.name}</strong>
                    </td>
                    <td>{money(product.price)}</td>
                    <td>
                      <div className="quantity">
                        <button
                          aria-label={`Уменьшить ${product.name}`}
                          onClick={() =>
                            quantity === 1
                              ? onRemove(product.id)
                              : onSetQuantity(product.id, quantity - 1)
                          }
                        >
                          −
                        </button>
                        <input
                          aria-label={`Количество ${product.name}`}
                          type="number"
                          min="1"
                          max={product.stock}
                          value={quantity}
                          onChange={(e) =>
                            onSetQuantity(product.id, e.target.value)
                          }
                        />
                        <button
                          disabled={quantity >= product.stock}
                          aria-label={`Увеличить ${product.name}`}
                          onClick={() =>
                            onSetQuantity(product.id, quantity + 1)
                          }
                        >
                          +
                        </button>
                      </div>
                    </td>
                    <td>{money(product.price * quantity)}</td>
                    <td>
                      <button
                        className="text-button"
                        onClick={() => onRemove(product.id)}
                      >
                        Удалить
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="cart-summary">
            <div>
              <strong>Итого: {money(total)}</strong>
              <p>
                {total < FREE_DELIVERY_FROM
                  ? `До бесплатной доставки осталось ${money(FREE_DELIVERY_FROM - total)}`
                  : "Доставка бесплатно"}
              </p>
            </div>
            <Link className="button" to="/checkout">
              К оформлению →
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}
