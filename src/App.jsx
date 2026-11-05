import Header from './components/Header';
import Footer from './components/Footer';
import ProductList from './components/ProductList';
import { products } from './data/products';
import './App.css';
export default function App() {
  return <><Header shopName="ТехноМаркет" totalProducts={products.length} availableProducts={products.filter(p => p.stock > 0).length}/><main className="container" id="catalog"><h1>Техника для работы и жизни</h1><ProductList products={products.toSorted((a,b) => a.price - b.price)}/></main><Footer shopName="ТехноМаркет" year={new Date().getFullYear()}/></>;
}
