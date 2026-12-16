export type Size = 'XS' | 'S' | 'M' | 'L' | 'XL' | 'XXL' | '3XL';

export type Stage =
  | 'Cutting'
  | 'Stitching'
  | 'Hand work'
  | 'Finishing'
  | 'Quality check'
  | 'Set assembly';

export type ProductCategory = 'Kurti' | 'Kurta set' | 'Palazzo set' | 'Dupatta';
export type ProductStatus = 'Active' | 'Draft';

export interface Product {
  id: string;
  name: string;
  sku: string;
  category: ProductCategory;
  fabric: string;
  metersPerPiece: number;
  sizes: Size[];
  stages: Stage[];
  notes?: string;
  status: ProductStatus;
  createdAt: string;
}

export interface FabricLot {
  lot: string;
  fabric: string;
  totalMeters: number;
  metersLeft: number;
  rolls: number;
}

export type BatchStage = Stage | 'Production batch';

export interface Batch {
  id: string;
  productId: string;
  orderId: string;
  lot: string;
  /** Rolls allocated to this batch from its lot. */
  rollsAllocated: number;
  plannedPieces: number;
  /** ISO date, YYYY-MM-DD. */
  due: string;
  currentStage: BatchStage;
  piecesAt: Record<Stage, number>;
  finishedSets: number;
  rework: number;
  rejected: number;
  blockedBy?: string;
}

export type ManagerRole = 'Production manager' | 'Stage supervisor' | 'Store manager';
export type ManagerStatus = 'Active' | 'Invited';

export interface Manager {
  id: string;
  name: string;
  phone: string;
  email?: string;
  role: ManagerRole;
  areas: string[];
  status: ManagerStatus;
  createdAt: string;
}

export type Tone = 'fabric' | 'production' | 'ok' | 'warn' | 'bad' | 'muted';

export interface Alert {
  id: string;
  tone: Extract<Tone, 'fabric' | 'warn' | 'bad'>;
  title: string;
  detail: string;
  batchId?: string;
}
