/* Shapes returned by the EMS backend (see /docs on the backend). */

export type Item = 'Top' | 'Bottom' | 'Dupatta';
/** A size from the Sizes list (M, L, XL, XXL and any the Admin adds). Pieces have no size until Stitching gives them to a tailor. */
export type Size = string;
/** Parts recorded in Cutting (no size). Lining parts count only when the style has lining. */
export type Part = 'Front' | 'Back' | 'Sleeves' | 'Top lining' | 'Bottom' | 'Bottom lining' | 'Dupatta';
export type StageCode = 'CUTTING' | 'STITCHING' | 'JOB_WORK' | 'FINISHING';

export type Role =
  | 'ADMIN'
  | 'ACCOUNT_MANAGER'
  | 'CUTTING_MANAGER'
  | 'STITCHING_MANAGER'
  | 'JOB_WORK_MANAGER'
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
  topHasLining?: boolean;
  bottomHasLining?: boolean;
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

/** Numbers for one product + department + item + size (size null = no size yet: Cutting, Stitching before a tailor) */
export interface StageRow {
  stage: StageCode;
  stageName: string;
  item: Item;
  size: Size | null;
  received: number;
  assigned: number;
  processed: number;
  rejected: number;
  transferred: number;
  /** Stitching, no-size row: pieces moved into a size when given to a tailor. */
  sizedOut?: number;
  inDepartment: number;
  notYetDone: number;
  doneNotSent: number;
  packedReady: number;
  /** Fabric used by this entry (Cutting only). */
  materialUsedMeters?: number | null;
}

/** One part line of POST /production/:productCode/cutting */
export interface CuttingPartEntry {
  part: Part;
  cutQty: number;
  rejectedQty: number;
  reason?: string;
}

/** Body of POST /production/:productCode/cutting */
export interface CuttingRequest {
  parts: CuttingPartEntry[];
  fabric: { item: Item; meters: number }[];
}

/** Parts cut for one product (GET /products/:productCode → cuttingParts) */
export interface CuttingPart {
  item: Item;
  part: Part;
  isLining: boolean;
  /** Counts towards a complete set for this style. */
  required: boolean;
  cut: number;
  rejected: number;
}

/** One line of POST /production/:productCode/:stage/transfer (and receive / complete). No size in Cutting and Stitching receive. */
export interface QtyEntry {
  item: Item;
  size?: Size | null;
  qty: number;
}

/** One line of POST /production/:productCode/:stage/reject */
export interface RejectEntry extends QtyEntry {
  reason: string;
}

export type EmployeeType = 'TAILOR' | 'JOB_WORKER' | 'OTHER';

/** GET /employees */
export interface Employee {
  employeeId: number;
  employeeName: string;
  employeeCode: string | null;
  employeeType: EmployeeType;
  isActive: boolean;
}

/** GET /production/:productCode/:stage/assignments (Stitching and Job Work) */
export interface Assignment {
  assignmentId: number;
  productCode: string;
  stage: StageCode;
  item: Item;
  size: Size;
  employeeId: number | null;
  employeeName: string | null;
  employeeCode: string | null;
  assignedQty: number;
  completedQty: number;
  rejectedQty: number;
  openQty: number;
  status: string;
  assignedAt: string;
  completedAt: string | null;
}

/** One row of GET /production/:productCode/history */
export interface HistoryEntry {
  id: number;
  action: string;
  stage: string;
  item: Item | null;
  size: Size | null;
  /** Cutting only. */
  part?: Part | null;
  qty: number | null;
  meters: number | null;
  reason: string | null;
  worker: string | null;
  by: string;
  at: string;
}

export interface ProductInfo {
  productId: number;
  productCode: string;
  imageUrl: string | null;
  receivedAt: string;
  topHasLining: boolean;
  bottomHasLining: boolean;
}

/** GET /products/:productCode */
export interface ProductDetail {
  product: ProductInfo;
  rawMaterials: Bundle[];
  stages: StageRow[];
  cuttingParts: CuttingPart[];
}

/** GET /sizes */
export interface SizeRow {
  sizeId: number;
  name: Size;
  isActive: boolean;
  sortOrder: number | null;
  piecesInProduction: number;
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
  part?: string | null;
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
  size: Size | null;
  pieces: number;
}

export interface ProductProgress {
  productCode: string;
  imageUrl: string | null;
  receivedAt: string;
  cut: number;
  inStitching: number;
  inJobWork: number;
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
  /** Parts cut and rejected (Cutting has no sizes). */
  cutByPart: { item: Item; part: Part; isLining: boolean; cut: number; rejected: number; stylesNeedingIt: number }[];
  /** Complete sets per item in Cutting. */
  cutSets: { item: Item; sets: number; sent: number; ready: number }[];
  /** Pieces in production per size (size null = in Stitching, not given to a tailor yet). */
  bySize: { size: Size | null; inStitching: number; inJobWork: number; inFinishing: number; packed: number }[];
  byStage: StageTotals[];
  tailors: WorkerTotals[];
  jobWorkWorkers: WorkerTotals[];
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
