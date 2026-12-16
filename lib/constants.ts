import type { ManagerRole, ProductCategory, Size, Stage } from './types';

export const SIZES: Size[] = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'];
export const DEFAULT_SIZES: Size[] = ['S', 'M', 'L', 'XL', 'XXL'];

export const STAGES: Stage[] = [
  'Cutting',
  'Stitching',
  'Hand work',
  'Finishing',
  'Quality check',
  'Set assembly',
];
export const LOCKED_STAGES: Stage[] = ['Cutting', 'Stitching', 'Quality check', 'Set assembly'];
export const DEFAULT_STAGES: Stage[] = STAGES.filter((s) => s !== 'Hand work');

export const CATEGORIES: ProductCategory[] = ['Kurti', 'Kurta set', 'Palazzo set', 'Dupatta'];
export const CATEGORY_FILTERS: ProductCategory[] = ['Kurti', 'Kurta set', 'Palazzo set'];

export const SKU_PREFIX: Record<ProductCategory, string> = {
  Kurti: 'KT',
  'Kurta set': 'KS',
  'Palazzo set': 'PS',
  Dupatta: 'DP',
};

export const DEFAULT_METERS_PER_PIECE = 2.5;
export const LOW_STOCK_METERS = 200;
export const FABRIC_PLANNING_STEPS = [
  'Fabric inward',
  'Roll registration',
  'Production order',
  'Production batch',
] as const;

export const ROLES: ManagerRole[] = ['Production manager', 'Stage supervisor', 'Store manager'];
export const ROLE_HELP: Record<ManagerRole, string> = {
  'Production manager': 'Sees and updates every stage, plans batches and approves rework.',
  'Stage supervisor': 'Records good, rejected and rework pieces for the stages they look after.',
  'Store manager': 'Receives fabric lots, registers rolls and books finished sets into stock.',
};
export const ALL_STAGES_AREA = 'All stages';
export const STORE_AREAS = ['Fabric inward', 'Finished goods'];

export const STORAGE_KEY = 'kurta-ims-demo-v1';
export const TOAST_MS = 3000;
export const UNDO_TOAST_MS = 4000;
export const HIGHLIGHT_MS = 2400;
