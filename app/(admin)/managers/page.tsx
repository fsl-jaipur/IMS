import type { Metadata } from 'next';
import { ManagersView } from './_components/managers-view';

export const metadata: Metadata = { title: 'Managers' };

export default function ManagersPage() {
  return <ManagersView />;
}
