import { ChartColumn, ClipboardList, Layers, LayoutDashboard, Shirt, Users, type LucideIcon } from 'lucide-react';

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export const NAV_SECTIONS: { title: string; items: NavItem[] }[] = [
  {
    title: 'Admin',
    items: [
      { href: '/', label: 'Dashboard', icon: LayoutDashboard },
      { href: '/products', label: 'Products', icon: Shirt },
      { href: '/managers', label: 'Managers', icon: Users },
    ],
  },
  {
    title: 'Factory',
    items: [
      { href: '/fabric-rolls', label: 'Fabric & rolls', icon: Layers },
      { href: '/production-orders', label: 'Production orders', icon: ClipboardList },
      { href: '/reports', label: 'Reports', icon: ChartColumn },
    ],
  },
];
