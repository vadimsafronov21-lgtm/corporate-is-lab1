import { money } from '../utils';
export default function ProductCard({ product, quantities, onAdd }) {
  const quantity = quantities.get(product.id) || 0;
  const discount = product.oldPrice ? Math.round((1 - product.price / product.oldPrice) * 100) : 0;
  return <article className="product"><div className="product-image"><img src={product.image} alt={product.title} loading="lazy"/>{discount > 0 && <span className="sale">−{discount}%</span>}</div><div className="product-body"><small>{product.category}</small><h3>{product.title}</h3><p className="product-price">{money(product.price)} {product.oldPrice && <s>{money(product.oldPrice)}</s>}</p><p className={product.stock ? 'availability' : 'unavailable'}>{product.stock ? `В наличии: ${product.stock} шт.` : 'Нет в наличии'}</p><button disabled={quantity >= product.stock} onClick={() => onAdd(product.id)}>{!product.stock ? 'Нет в наличии' : quantity >= product.stock ? 'Весь остаток в корзине' : quantity ? `Добавить ещё · ${quantity} в корзине` : 'В корзину +'}</button></div></article>;
}
