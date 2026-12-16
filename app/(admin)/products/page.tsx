import type { Metadata } from 'next';
import { ProductsView } from './_components/products-view';

export const metadata: Metadata = { title: 'Products' };

export default function ProductsPage() {
  return <ProductsView />;
}
