import type { Item, Role, Size, StageCode } from './types';

/**
 * Base path for API calls. Requests stay on this app's own origin and next.config.mjs forwards them
 * to the backend (NEXT_PUBLIC_API_URL), so the backend's login cookie is first-party.
 */
export const API_URL = '/api';

export const ITEMS: Item[] = ['Top', 'Bottom', 'Dupatta'];
export const SIZES: Size[] = ['M', 'ML', 'XL', 'XXL'];

export const STAGES: { code: StageCode; name: string }[] = [
  { code: 'CUTTING', name: 'Cutting' },
  { code: 'STITCHING', name: 'Stitching' },
  { code: 'HAND_JOB', name: 'Hand Job' },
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
  'HAND_JOB_MANAGER',
  'FINISHING_MANAGER',
];

export const ROLE_LABEL: Record<Role, string> = {
  ADMIN: 'Admin',
  ACCOUNT_MANAGER: 'Account manager',
  CUTTING_MANAGER: 'Cutting manager',
  STITCHING_MANAGER: 'Stitching manager',
  HAND_JOB_MANAGER: 'Hand job manager',
  FINISHING_MANAGER: 'Finishing manager',
};

export const ROLE_HELP: Record<Role, string> = {
  ADMIN: 'Full access: dashboard, products, logins and every department.',
  ACCOUNT_MANAGER: 'Registers products, receives raw material and sees the dashboard.',
  CUTTING_MANAGER: 'Records pieces cut per size, rejections, and sends pieces to Stitching.',
  STITCHING_MANAGER: 'Receives cut pieces, assigns them to tailors and sends them to Hand Job.',
  HAND_JOB_MANAGER: 'Receives stitched pieces, records hand work and sends them to Finishing.',
  FINISHING_MANAGER: 'Receives pieces, marks them finished and packed, records rejections.',
};

/** The department each manager role runs. */
export const ROLE_STAGE: Partial<Record<Role, StageCode>> = {
  CUTTING_MANAGER: 'CUTTING',
  STITCHING_MANAGER: 'STITCHING',
  HAND_JOB_MANAGER: 'HAND_JOB',
  FINISHING_MANAGER: 'FINISHING',
};

/** Roles that can open the dashboard (matches the backend). */
export const DASHBOARD_ROLES: Role[] = ['ADMIN', 'ACCOUNT_MANAGER'];
/** Roles that can register products and upload images. */
export const PRODUCT_EDIT_ROLES: Role[] = ['ADMIN', 'ACCOUNT_MANAGER'];

/** A fabric bundle with less than this many meters left is flagged. */
export const LOW_FABRIC_METERS = 20;

export const AUTH_STORAGE_KEY = 'ems-auth-v1';
export const TOAST_MS = 3000;
export const UNDO_TOAST_MS = 4000;
export const HIGHLIGHT_MS = 2400;
/** Wait this long after a live update before reloading, so a burst of saves causes one reload. */
export const LIVE_RELOAD_DEBOUNCE_MS = 400;
