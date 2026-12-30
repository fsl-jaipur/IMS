import type { Fabric, Item, Part, Role, StageCode } from './types';

/**
 * Base path for API calls. Requests stay on this app's own origin and next.config.mjs forwards them
 * to the backend (NEXT_PUBLIC_API_URL), so the backend's login cookie is first-party.
 */
export const API_URL = '/api';

export const ITEMS: Item[] = ['Top', 'Bottom', 'Dupatta'];
/** Top and Bottom are counted per size from Cutting on. A Dupatta has no size in any department. */
export const itemHasSize = (item: Item): boolean => item !== 'Dupatta';
/** Every fabric bundle, in screen order: each lining fabric right after its component. */
export const FABRICS: Fabric[] = ['Top', 'Top Lining', 'Bottom', 'Bottom Lining', 'Dupatta'];
/** The component a lining fabric belongs to (Top Lining → Top). */
export const LINING_OF: Partial<Record<Fabric, Item>> = { 'Top Lining': 'Top', 'Bottom Lining': 'Bottom' };

/** Parts cut for each item. A complete set needs one of each; a lining part only when the style has lining. */
export const PARTS: { part: Part; item: Item; lining: boolean }[] = [
  { part: 'Front', item: 'Top', lining: false },
  { part: 'Back', item: 'Top', lining: false },
  { part: 'Sleeves', item: 'Top', lining: false },
  // Only when the product has Kali; counted in sets (1 set = `kaliPerTop` pieces = one Top).
  { part: 'Kali', item: 'Top', lining: false },
  { part: 'Top lining', item: 'Top', lining: true },
  { part: 'Bottom', item: 'Bottom', lining: false },
  { part: 'Bottom lining', item: 'Bottom', lining: true },
  { part: 'Dupatta', item: 'Dupatta', lining: false },
];

export const STAGES: { code: StageCode; name: string }[] = [
  { code: 'CUTTING', name: 'Cutting' },
  { code: 'STITCHING', name: 'Stitching' },
  { code: 'JOB_WORK', name: 'Job Work' },
  { code: 'FINISHING', name: 'Finishing' },
];
export const STAGE_NAME: Record<StageCode, string> = Object.fromEntries(
  STAGES.map((s) => [s.code, s.name]),
) as Record<StageCode, string>;

export const ROLES: Role[] = [
  'ADMIN',
  'ACCOUNT_MANAGER',
  'CUTTING_MANAGER',
  'STITCHING_MANAGER',
  'JOB_WORK_MANAGER',
  'FINISHING_MANAGER',
];

export const ROLE_LABEL: Record<Role, string> = {
  ADMIN: 'Admin',
  ACCOUNT_MANAGER: 'Account manager',
  CUTTING_MANAGER: 'Cutting manager',
  STITCHING_MANAGER: 'Stitching manager',
  JOB_WORK_MANAGER: 'Job work manager',
  FINISHING_MANAGER: 'Finishing manager',
};

export const ROLE_HELP: Record<Role, string> = {
  ADMIN: 'Full access: dashboard, products, logins and every department.',
  ACCOUNT_MANAGER: 'Registers products, receives raw material, sends it to Cutting and looks after the stock.',
  CUTTING_MANAGER: 'Records the parts cut, rejections, and sends complete sets to Stitching.',
  STITCHING_MANAGER: 'Receives cut sets, gives them to tailors by size and sends them to Job Work.',
  JOB_WORK_MANAGER: 'Receives stitched pieces, records job work and sends them to Finishing.',
  FINISHING_MANAGER: 'Receives pieces, marks them finished and packed, records rejections.',
};

/** The department each manager role runs. */
export const ROLE_STAGE: Partial<Record<Role, StageCode>> = {
  CUTTING_MANAGER: 'CUTTING',
  STITCHING_MANAGER: 'STITCHING',
  JOB_WORK_MANAGER: 'JOB_WORK',
  FINISHING_MANAGER: 'FINISHING',
};

/** Dashboard and Reports show every department's numbers, so only an Admin opens them. */
export const DASHBOARD_ROLES: Role[] = ['ADMIN'];
/** Roles that can open the live stream (backend rule); others refresh by hand. */
export const LIVE_ROLES: Role[] = ['ADMIN', 'ACCOUNT_MANAGER'];
/** Roles that put leftover fabric in stock and give it to another product (backend rule). */
export const STOCK_ROLES: Role[] = ['ADMIN', 'ACCOUNT_MANAGER'];
/** Roles that can register products and upload images. */
export const PRODUCT_EDIT_ROLES: Role[] = ['ADMIN', 'ACCOUNT_MANAGER'];

/** A fabric bundle with less than this many meters left is flagged. */
export const LOW_FABRIC_METERS = 20;

export const AUTH_STORAGE_KEY = 'ems-auth-v1';
/** Set when a login is ended because its role no longer exists; the login page shows a note once. */
export const RELOGIN_FLAG_KEY = 'ems-relogin';
/** True for a role this app knows. A login from before a role was renamed (HAND_JOB_MANAGER, HAND_WORK_MANAGER) is not. */
export const isKnownRole = (role: string | undefined): role is Role => !!role && (ROLES as string[]).includes(role);
export const TOAST_MS = 3000;
export const UNDO_TOAST_MS = 4000;
export const HIGHLIGHT_MS = 2400;
/** Wait this long after a live update before reloading, so a burst of saves causes one reload. */
export const LIVE_RELOAD_DEBOUNCE_MS = 400;
