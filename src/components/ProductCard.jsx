import { useState } from 'react';
import { money } from '../utils';
export default function ProductCard({ product }) {
  const [inCart, setInCart] = useState(0);
  const discount = product.oldPrice ? Math.round((1 - product.price / product.oldPrice) * 100) : 0;
  return <article className="product"><div className="product-image"><img src={product.image} alt={product.title}/>{discount > 0 && <span className="sale">−{discount}%</span>}</div><div className="product-body"><small>{product.category}</small><h3>{product.title}</h3><p className="product-price">{money(product.price)} {product.oldPrice && <s>{money(product.oldPrice)}</s>}</p><p>{product.stock ? `В наличии: ${product.stock}` : 'Нет в наличии'}</p><button disabled={inCart >= product.stock} onClick={() => setInCart(n => n + 1)}>{product.stock ? `В корзину${inCart ? ` · ${inCart}` : ''}` : 'Нет в наличии'}</button></div></article>;
}
