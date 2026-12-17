/* Shapes returned by the EMS backend (see /docs on the backend). */

export type Item = 'Top' | 'Bottom' | 'Dupatta';
export type Size = 'M' | 'ML' | 'XL' | 'XXL';
export type StageCode = 'CUTTING' | 'STITCHING' | 'HAND_JOB' | 'FINISHING';

export type Role =
  | 'ADMIN'
  | 'ACCOUNT_MANAGER'
  | 'CUTTING_MANAGER'
  | 'STITCHING_MANAGER'
  | 'HAND_JOB_MANAGER'
  | 'FINISHING_MANAGER';

export interface AuthUser {
  userId: number;
  email: string;
  fullName: string;
  role: Role;
}

export interface User {
  userId: number;
  fullName: string;
  email: string;
  phone: string | null;
  role: Role;
  isActive: boolean;
  createdAt: string;
}

/** Row of GET /products */
export interface ProductSummary {
  productId: number;
  productCode: string;
  imageUrl: string | null;
  receivedAt: string;
  totalCut: number;
  totalRejected: number;
  packedReady: number;
}

export interface Bundle {
  item: Item;
  bundleNumber: string | null;
  receivedMeters: number;
  rejectedMeters: number;
  rejectionReason: string | null;
  usedMeters: number;
  remainingMeters: number;
  receivedAt: string;
}

/** One bundle in POST /products/:productCode/raw-materials */
export interface ReceiveBundle {
  item: Item;
  meters: number;
  rejectedMeters?: number;
  reason?: string;
  bundleNumber?: string;
}

/** Numbers for one product + department + item + size */
export interface StageRow {
  stage: StageCode;
  stageName: string;
  item: Item;
  size: Size;
  received: number;
  assigned: number;
  processed: number;
  rejected: number;
  transferred: number;
  inDepartment: number;
  notYetDone: number;
  doneNotSent: number;
  packedReady: number;
  /** Fabric used by this entry (Cutting only). */
  materialUsedMeters?: number | null;
}

/** One line of POST /production/:productCode/cutting */
export interface CuttingEntry {
  item: Item;
  size: Size;
  cutQty: number;
  rejectedQty: number;
  reason?: string;
  materialUsedMeters?: number;
}

/** One line of POST /production/:productCode/:stage/transfer (and receive / complete) */
export interface QtyEntry {
  item: Item;
  size: Size;
  qty: number;
}

/** One row of GET /production/:productCode/history */
export interface HistoryEntry {
  id: number;
  action: string;
  stage: string;
  item: Item | null;
  size: Size | null;
  qty: number | null;
  meters: number | null;
  reason: string | null;
  worker: string | null;
  by: string;
  at: string;
}

/** GET /products/:productCode */
export interface ProductDetail {
  product: { productId: number; productCode: string; imageUrl: string | null; receivedAt: string };
  rawMaterials: Bundle[];
  stages: StageRow[];
}

export interface StageTotals {
  stage: StageCode;
  stageName: string;
  received: number;
  assigned: number;
  completed: number;
  rejected: number;
  sentOn: number;
  inDepartment: number;
  waitingOrInProgress: number;
  doneNotSent: number;
  packedReady: number;
}

export interface WorkerTotals {
  employeeId: number | null;
  employeeName: string;
  employeeCode?: string | null;
  assigned: number;
  completed: number;
  rejected: number;
  open: number;
}

export interface Rejection {
  productCode: string;
  stage: string;
  item: string | null;
  size: string | null;
  pieces: number | null;
  meters: number | null;
  reason: string;
  worker: string | null;
  by: string;
  at: string;
}

export interface InTransit {
  productCode: string;
  fromStage: string;
  toStage: string | null;
  item: Item;
  size: Size;
  pieces: number;
}

export interface ProductProgress {
  productCode: string;
  imageUrl: string | null;
  receivedAt: string;
  cut: number;
  inStitching: number;
  inHandJob: number;
  inFinishing: number;
  rejected: number;
  packedReady: number;
  lastUpdate: string | null;
}

export interface OverviewBundle extends Omit<Bundle, 'rejectionReason'> {
  productCode: string;
}

/** GET /dashboard/overview */
export interface Overview {
  generatedAt: string;
  productCode: string | null;
  totals: { totalCut: number; inProduction: number; totalRejected: number; packedReady: number };
  cutBySize: { size: Size; cut: number; top: number; bottom: number; dupatta: number; rejected: number }[];
  byStage: StageTotals[];
  tailors: WorkerTotals[];
  handJobWorkers: WorkerTotals[];
  rejectionsByStage: { stage: string; pieces: number; meters: number; entries: number }[];
  recentRejections: Rejection[];
  inTransit: InTransit[];
  products: ProductProgress[];
  fabric: { receivedMeters: number; rejectedMeters: number; usedMeters: number; remainingMeters: number; bundles: number };
  bundles: OverviewBundle[];
}

export type Tone = 'fabric' | 'production' | 'ok' | 'warn' | 'bad' | 'muted';

export interface Alert {
  id: string;
  tone: Extract<Tone, 'fabric' | 'warn' | 'bad'>;
  title: string;
  detail: string;
  productCode?: string;
}
