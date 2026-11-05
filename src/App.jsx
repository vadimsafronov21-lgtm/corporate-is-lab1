import { useState } from 'react';
import Header from './components/Header';
import Footer from './components/Footer';
import ProductList from './components/ProductList';
import Cart from './components/Cart';
import Filters from './components/Filters';
import CheckoutForm from './components/CheckoutForm';
import { products } from './data/products';
import { discountFor, money, initialFilters } from './utils';
import './App.css';

export default function App() {
  const [year] = useState(() => new Date().getFullYear());
  const [catalog, setCatalog] = useState(products);
  const [cart, setCart] = useState([]);
  const [filters, setFilters] = useState(initialFilters);
  const [lastOrder, setLastOrder] = useState(null);
  const byId = new Map(catalog.map(product => [product.id, product]));
  const quantities = new Map(cart.map(row => [row.productId, row.quantity]));
  const rows = cart.map(row => ({ ...row, product: byId.get(row.productId) }));
  const total = rows.reduce((sum,row) => sum + row.product.price * row.quantity, 0);
  const count = cart.reduce((sum,row) => sum + row.quantity, 0);
  const categories = [...new Set(catalog.map(product => product.category))];
  let filtered = catalog.filter(product => product.title.toLocaleLowerCase('ru').includes(filters.query.trim().toLocaleLowerCase('ru')) && (!filters.category || product.category === filters.category) && (!filters.inStock || product.stock > 0));
  const sorters = { price:(a,b) => a.price-b.price, '-price':(a,b) => b.price-a.price, title:(a,b) => a.title.localeCompare(b.title,'ru') };
  if (sorters[filters.sort]) filtered = filtered.toSorted(sorters[filters.sort]);
  function add(productId) {
    setCart(previous => {
      const product = byId.get(productId);
      const existing = previous.find(row => row.productId === productId);
      if (!product || !product.stock || (existing?.quantity || 0) >= product.stock) return previous;
      return existing ? previous.map(row => row.productId === productId ? { ...row, quantity:row.quantity+1 } : row) : [...previous, { productId, quantity:1 }];
    });
  }
  function setQuantity(productId, value) {
    const numeric = Number(value);
    const quantity = Math.min(byId.get(productId).stock, Math.max(1, Number.isFinite(numeric) ? Math.floor(numeric) : 1));
    setCart(previous => previous.map(row => row.productId === productId ? { ...row, quantity } : row));
  }
  const remove = productId => setCart(previous => previous.filter(row => row.productId !== productId));
  const reset = () => setFilters(initialFilters);
  function placeOrder(customer) {
    const discount = discountFor(total,customer.promo);
    const order = { id:Date.now(), customer, items:rows.map(({ product,quantity }) => ({ productId:product.id, title:product.title, price:product.price, quantity })), subtotal:total, discount, total:total-discount };
    console.log('Заказ оформлен:',order);
    setLastOrder(order);
    setCatalog(previous => previous.map(product => ({ ...product, stock:product.stock-(quantities.get(product.id) || 0) })));
    setCart([]);
  }
  return <><Header shopName="ТехноМаркет" totalProducts={catalog.length} availableProducts={catalog.filter(product => product.stock > 0).length} cartCount={count} cartTotal={total}/><main className="container"><section className="hero"><div><span className="eyebrow">Для работы, учёбы и вдохновения</span><h1>Технологии.<br/>Ближе к тебе.</h1><p>Всё для удобного рабочего места — от первого ноутбука до деталей, которые делают день лучше.</p><a className="button" href="#catalog">Выбрать своё →</a><span className="hero-note">−10% по STUDENT10</span></div><div className="hero-art"><img src="/products/laptop.svg" alt="Ноутбук Study Pro"/><span>УЧИСЬ. СОЗДАВАЙ. ДВИГАЙСЯ.</span></div></section><section id="catalog" className="section"><span className="eyebrow">Твой следующий апгрейд</span><h2>Выбирай под свои задачи</h2><Filters value={filters} onChange={setFilters} categories={categories} onReset={reset}/><p className="muted">Найдено {filtered.length} из {catalog.length}</p>{filtered.length ? <ProductList products={filtered} quantities={quantities} onAdd={add}/> : <div className="empty"><h3>Ничего не найдено</h3><button className="secondary" onClick={reset}>Сбросить фильтры</button></div>}</section>{lastOrder && <div className="success" role="status">Заказ №{lastOrder.id} оформлен на {money(lastOrder.total)}. Спасибо! Корзина очищена.</div>}<Cart rows={rows} total={total} onSetQuantity={setQuantity} onRemove={remove} onClear={() => setCart([])}/><CheckoutForm total={total} disabled={rows.length === 0} onPlaceOrder={placeOrder}/></main><Footer shopName="ТехноМаркет" year={year}/></>;
}

