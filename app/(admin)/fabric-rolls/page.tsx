import { redirect } from 'next/navigation';

/** Raw material is now the first tab of Departments; old links and bookmarks land there. */
export default function RawMaterialPage() {
  redirect('/production-orders?dept=raw-material');
}
