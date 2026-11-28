import { money } from "../utils";
export default function Header({
  shopName,
  totalProducts,
  availableProducts,
  cartCount = 0,
  cartTotal = 0,
}) {
  return (
    <header className="header">
      <nav className="container nav">
        <a className="brand" href="#catalog">
          <span className="brand-icon">т</span>
          {shopName}
          <small>ТЕХНИКА ДЛЯ КАЖДОГО ДНЯ</small>
        </a>
        <a href="#catalog">Каталог</a>
        <span className="header-count">
          {totalProducts} товаров · {availableProducts} в наличии
        </span>
        <a className="cart-link" href="#cart">
          Корзина <span>{cartCount}</span>
          <strong>{money(cartTotal)}</strong>
        </a>
      </nav>
    </header>
  );
}
