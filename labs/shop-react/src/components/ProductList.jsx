import ProductCard from "./ProductCard";
export default function ProductList({ products, ...props }) {
  return (
    <div className="products">
      {products.map((product) => (
        <ProductCard key={product.id} product={product} {...props} />
      ))}
    </div>
  );
}
