import { Link } from "react-router";
import { money } from "../utils";
export default function ProductCard({ product, quantities, onAdd }) {
  const quantity = quantities.get(product.id) || 0;
  const discount = product.old_price
    ? Math.round((1 - product.price / product.old_price) * 100)
    : 0;
  return (
    <article className="product">
      <div className="product-image">
        <img
          src={product.image || "/no-image.svg"}
          alt={product.name}
          loading="lazy"
        />
        {discount > 0 && <span className="sale">−{discount}%</span>}
      </div>
      <div className="product-body">
        <small>{product.category_name}</small>
        <h3>
          <Link to={`/products/${product.id}`}>{product.name}</Link>
        </h3>
        <p className="product-price">
          {money(product.price)}{" "}
          {product.old_price && <s>{money(product.old_price)}</s>}
        </p>
        <p className={product.stock ? "availability" : "unavailable"}>
          {product.stock ? `В наличии: ${product.stock} шт.` : "Нет в наличии"}
        </p>
        <button
          disabled={quantity >= product.stock}
          onClick={() => onAdd(product.id)}
        >
          {!product.stock
            ? "Нет в наличии"
            : quantity >= product.stock
              ? "Весь остаток в корзине"
              : quantity
                ? `Добавить ещё · ${quantity} в корзине`
                : "В корзину +"}
        </button>
      </div>
    </article>
  );
}
