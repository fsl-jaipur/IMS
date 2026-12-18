import { ChartColumn, ClipboardList, Layers, LayoutDashboard, Ruler, Shirt, Users, type LucideIcon } from 'lucide-react';
import { DASHBOARD_ROLES } from '@/lib/constants';
import type { Role } from '@/lib/types';

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Roles that see this item; leave out for everyone. ADMIN always sees everything. */
  roles?: Role[];
}

export const NAV_SECTIONS: { title: string; items: NavItem[] }[] = [
  {
    title: 'Admin',
    items: [
      { href: '/', label: 'Dashboard', icon: LayoutDashboard, roles: DASHBOARD_ROLES },
      { href: '/products', label: 'Products', icon: Shirt },
      { href: '/managers', label: 'Managers', icon: Users, roles: ['ADMIN'] },
      { href: '/sizes', label: 'Sizes', icon: Ruler, roles: ['ADMIN'] },
    ],
  },
  {
    title: 'Factory',
    items: [
      { href: '/fabric-rolls', label: 'Raw material', icon: Layers, roles: DASHBOARD_ROLES },
      { href: '/production-orders', label: 'Departments', icon: ClipboardList },
      { href: '/reports', label: 'Reports', icon: ChartColumn },
    ],
  },
];

export const canSee = (item: NavItem, role: Role | undefined): boolean =>
  !item.roles || role === 'ADMIN' || (!!role && item.roles.includes(role));
