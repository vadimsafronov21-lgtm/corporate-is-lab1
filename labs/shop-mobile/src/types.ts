export type Product = {
  id: number;
  name: string;
  description: string;
  price: string;
  old_price: string | null;
  stock: number;
  image: string | null;
  category: number;
  category_name: string;
};
export type Category = { id: number; name: string; slug: string };
export type Page<T> = {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
};
export type User = {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
};
export type Tokens = { access: string; refresh: string };
export type CartItem = { product: Product; quantity: number };
export type Order = {
  id: number;
  status: string;
  status_display: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  comment: string;
  promo_code: string;
  subtotal: string;
  discount: string;
  total: string;
  created_at: string;
  items: {
    id: number;
    name: string;
    quantity: number;
    price: string;
    line_total: string;
  }[];
};
export type Checkout = {
  name: string;
  phone: string;
  email: string;
  address: string;
  comment: string;
  promo_code: string;
};
