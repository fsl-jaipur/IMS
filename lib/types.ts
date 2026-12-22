/* Shapes returned by the EMS backend (see /docs on the backend). */

export type Item = 'Top' | 'Bottom' | 'Dupatta';
/**
 * A raw material (fabric) bundle: the three components plus the lining fabrics.
 * Lining fabric is only taken when the product's Top / Bottom has lining, and is cut as part of that set:
 * it never becomes pieces of its own after Cutting.
 */
export type Fabric = Item | 'Top Lining' | 'Bottom Lining';
/** A size from the Sizes list (M, L, XL, XXL and any the Admin adds). Pieces have no size until Stitching gives them to a tailor. */
export type Size = string;
/** Parts recorded in Cutting (no size). Lining parts count only when the style has lining. */
/** Kali: small Top panels cut in single pieces; `kaliPerTop` of them make one Kali set (one per Top set). */
export type Part = 'Front' | 'Back' | 'Sleeves' | 'Kali' | 'Top lining' | 'Bottom' | 'Bottom lining' | 'Dupatta';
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
  /** The Top has Kali panels; `kaliPerTop` pieces make one Top's Kali set. */
  hasKali?: boolean;
  kaliPerTop?: number | null;
  /** Components the product is made of, e.g. ['Top', 'Bottom']. Missing from an older backend. */
  items?: Item[];
  /** Sizes the product comes in, e.g. ['M', 'L', 'XL']. */
  sizes?: Size[];
  /** Fabric bundles this product takes (components + lining fabrics). Missing from an older backend. */
  fabrics?: Fabric[];
  hasTop?: boolean;
  hasBottom?: boolean;
  hasDupatta?: boolean;
  /** False once an Admin deleted it (only listed with ?status=deleted or all). */
  isActive?: boolean;
  totalCut: number;
  totalRejected: number;
  packedReady: number;
}

/** How a raw material bundle is counted. A bundle keeps the unit of its first delivery. */
export type Unit = 'PIECES' | 'METERS';

export interface Bundle {
  item: Fabric;
  /** Missing from an older backend, which only knew meters. */
  unit?: Unit;
  /** In the bundle's unit. */
  receivedQuantity?: number;
  rejectedQuantity?: number;
  receivedPieces?: number;
  rejectedPieces?: number;
  /** Already sent to Cutting, in the bundle's unit. */
  sentToCutting?: number;
  /** received − rejected − sent to Cutting: the most that can still be sent. */
  availableQuantity?: number;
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
  item: Fabric;
  unit: Unit;
  quantity: number;
  rejectedQuantity?: number;
  reason?: string;
  bundleNumber?: string;
}

/** One line of POST /products/:productCode/send-to-cutting, in the bundle's unit. */
export interface CuttingTransferEntry {
  item: Fabric;
  quantity: number;
}

/** A row of GET /products/:productCode/cutting-transfers */
export interface CuttingTransfer {
  id: number;
  productCode: string;
  item: Fabric;
  quantity: number;
  unit: Unit;
  sentAt: string;
  sentBy: string | null;
  editedAt: string | null;
  editedBy: string | null;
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
  fabric: { item: Fabric; meters: number }[];
}

/** Parts cut for one product (GET /products/:productCode → cuttingParts) */
export interface CuttingPart {
  /** The backend may leave it out on the Kali row: the client fills in Top (see normalizeCuttingParts). */
  item: Item;
  part: Part;
  isLining: boolean;
  /** Counts towards a complete set for this style. */
  required: boolean;
  /** Single pieces. */
  cut: number;
  rejected: number;
  /** Kali row only: pieces per set, whole sets cut and pieces left over. */
  isKali?: boolean;
  perSet?: number;
  sets?: number;
  leftoverPieces?: number;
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
  /** When the pieces were given out (for Outsource: when they were sent to the company). */
  assignedAt: string;
  completedAt: string | null;
  /** Job Work: done in the factory, or sent to an outside company. Missing from an older backend. */
  workType?: WorkType;
  /** Outsource only. */
  companyName?: string | null;
  createdBy?: string | null;
}

export type WorkType = 'IN_HOUSE' | 'OUTSOURCE';

/** One row of GET /production/:productCode/history */
export interface HistoryEntry {
  id: number;
  action: string;
  stage: string;
  /** A fabric (lining included) on raw material entries, else a component. */
  item: Fabric | null;
  size: Size | null;
  /** Cutting only. */
  part?: Part | null;
  qty: number | null;
  meters: number | null;
  reason: string | null;
  worker: string | null;
  by: string;
  at: string;
  /** Set once the entry was corrected. */
  editedAt?: string | null;
  editedBy?: string | null;
  workType?: WorkType | null;
  companyName?: string | null;
}

export interface ProductInfo {
  productId: number;
  productCode: string;
  imageUrl: string | null;
  receivedAt: string;
  topHasLining: boolean;
  bottomHasLining: boolean;
  hasKali?: boolean;
  kaliPerTop?: number | null;
  items?: Item[];
  sizes?: Size[];
  /** Fabric bundles this product takes (components + lining fabrics). Missing from an older backend. */
  fabrics?: Fabric[];
  hasTop?: boolean;
  hasBottom?: boolean;
  hasDupatta?: boolean;
}

/** What PATCH /products/:productCode can change. Send only what changes. */
export interface ProductChanges {
  hasTop?: boolean;
  hasBottom?: boolean;
  hasDupatta?: boolean;
  topHasLining?: boolean;
  bottomHasLining?: boolean;
  /** Needs Top; refused once the Top is cut. */
  hasKali?: boolean;
  /** 1–100, required when hasKali. */
  kaliPerTop?: number;
  sizes?: Size[];
}

/** Which list GET /products returns. deleted and all are Admin only. */
export type ProductListStatus = 'active' | 'deleted' | 'all';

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
  /** Components the product is made of. Missing from an older backend. */
  items?: Item[];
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

/* ---------------- Cutting receives raw material ---------------- */

/** One line of POST /products/:productCode/cutting/receive, in the bundle's unit (unit optional). */
export interface CuttingReceiveEntry {
  item: Fabric;
  quantity: number;
  unit?: Unit;
}

/** Per fabric in GET /products/:productCode/cutting/receive */
export interface CuttingFabricBalance {
  item: Fabric;
  unit: Unit;
  /** Sent by the Raw material department. */
  sent: number;
  /** Accepted by Cutting. */
  received: number;
  notYetReceived: number;
}

/** One receipt in GET /products/:productCode/cutting/receive */
export interface CuttingReceipt {
  id: number;
  item: Fabric;
  quantity: number;
  unit: Unit;
  receivedAt: string;
  receivedBy: string | null;
}

/* ---------------- Raw material overview ---------------- */

export type RawMaterialState = 'RECEIVED' | 'NOT_RECEIVED' | 'NOT_IN_PRODUCT';
export type RawMaterialStatus = 'FULLY_RECEIVED' | 'PARTLY_RECEIVED' | 'PENDING';

export interface RawMaterialFabric {
  state: RawMaterialState;
  quantity: number;
  unit: Unit;
}

/** A row of GET /products/raw-materials */
export interface RawMaterialRow {
  productCode: string;
  imageUrl: string | null;
  top: RawMaterialFabric;
  bottom: RawMaterialFabric;
  dupatta: RawMaterialFabric;
  /** Based on the product's own Top, Bottom and Dupatta. */
  status: RawMaterialStatus;
}

/* ---------------- Kali ---------------- */

/** Kali sets in one department after Cutting (no separate Kali pieces there). */
export interface KaliStage {
  stage: StageCode;
  setsReceived: number;
  setsInDepartment: number;
  setsDone: number;
  setsSent: number;
  /** Finishing. */
  setsPacked?: number;
}

/** `kali` in GET /production/:productCode (null without Kali). */
export interface KaliSummary {
  cutting: { piecesCut: number; setsCut: number; leftoverPieces: number; setsSentToStitching: number };
  byStage: KaliStage[];
}
