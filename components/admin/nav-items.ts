import { Boxes, ChartColumn, ClipboardList, LayoutDashboard, Shirt, Users, type LucideIcon } from 'lucide-react';
import { DASHBOARD_ROLES, PRODUCT_EDIT_ROLES, STOCK_ROLES } from '@/lib/constants';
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
      { href: '/products', label: 'Products', icon: Shirt, roles: PRODUCT_EDIT_ROLES },
      { href: '/managers', label: 'Managers', icon: Users, roles: ['ADMIN'] },
    ],
  },
  {
    title: 'Factory',
    items: [
      { href: '/production-orders', label: 'Departments', icon: ClipboardList },
      { href: '/stock', label: 'Stock', icon: Boxes, roles: STOCK_ROLES },
      { href: '/reports', label: 'Reports', icon: ChartColumn, roles: DASHBOARD_ROLES },
    ],
  },
];

export const canSee = (item: NavItem, role: Role | undefined): boolean =>
  !item.roles || role === 'ADMIN' || (!!role && item.roles.includes(role));
