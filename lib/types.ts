/* Shapes returned by the EMS backend (see /docs on the backend). */
import type { FabricWidth, ProductCategory } from './garment';

export type Item = 'Top' | 'Bottom' | 'Dupatta';
/**
 * A raw material (fabric) bundle: the three components plus the lining fabrics.
 * Lining fabric is only taken when the product's Top / Bottom has lining, and is cut as part of that set:
 * it never becomes pieces of its own after Cutting.
 */
export type Fabric = Item | 'Top Lining' | 'Bottom Lining';
/** A size from the Sizes list (M, L, XL, XXL and any the Admin adds). Top and Bottom are cut per size; a Dupatta never has one. */
export type Size = string;
/** Parts recorded in Cutting (per size, Dupatta without). Lining parts count only when the style has lining. */
/** Kali: small Top panels. Always counted in sets: 1 set = `kaliPerTop` pieces = one Top. */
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
  productName?: string | null;
  productId: number;
  productCode: string;
  imageUrl: string | null;
  receivedAt: string;
  hasTopLining?: boolean;
  hasBottomLining?: boolean;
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
  /** received − rejected − sent to Cutting − put in stock: the most that can still be sent. */
  availableQuantity?: number;
  /** Bundles in meters; null until someone sets it. */
  fabricWidth?: FabricWidth | null;
  /** Put in stock from the store, in the bundle's unit. */
  movedToStock?: number;
  /** Put in stock when cutting of this fabric was finished. */
  stockFromCutting?: number;
  /** Set: no more sends to Cutting, receipts there or fabric used. */
  cuttingFinishedAt?: string | null;
  bundleNumber: string | null;
  receivedMeters: number;
  rejectedMeters: number;
  rejectionReason: string | null;
  usedMeters: number;
  remainingMeters: number;
  receivedAt: string;
}

/** One bundle in POST /raw-material/:productCode/receive */
export interface ReceiveBundle {
  item: Fabric;
  unit: Unit;
  quantity: number;
  rejectedQuantity?: number;
  reason?: string;
  bundleNumber?: string;
  /** Meters only. */
  fabricWidth?: FabricWidth;
}

/** One line of POST /raw-material/:productCode/send-to-cutting, in the bundle's unit. */
export interface CuttingTransferEntry {
  item: Fabric;
  quantity: number;
}

/** A row of GET /raw-material/:productCode/send-to-cutting */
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

/** Numbers for one item + size in one department (size null = Dupatta): a row of `summary` in GET /:department/:productCode */
export interface DeptRow {
  item: Item;
  size: Size | null;
  received: number;
  assigned: number;
  processed: number;
  rejected: number;
  transferred: number;
  inDepartment: number;
  notYetDone: number;
  doneNotSent: number;
  packedReady: number;
  /** Old entries only: pieces that arrived without a size and were then given out in one. */
  sizedOut?: number;
  /** Sent to another department without work here (part of `transferred`). Missing from an older backend. */
  sentWithoutWork?: number;
  /** Rejected pieces that were renewed (not part of `rejected` any more). */
  renewed?: number;
}

/** A row of `stages` in GET /products/:productCode (Products page) */
export interface StageRow extends DeptRow {
  stage: StageCode;
  stageName: string;
}

/** Pieces the previous department sent: a row of `incoming` in GET /:department/:productCode */
export interface Incoming {
  item: Item;
  size: Size | null;
  sent: number;
  received: number;
  notYetReceived: number;
  /** The department that sent them. Missing from an older backend (then it is the one before). */
  fromStage?: string | null;
}

/** GET /stitching | /job-work | /finishing /:productCode */
export interface DepartmentDetail {
  productCode: string;
  product: Pick<ProductInfo, 'imageUrl' | 'items' | 'sizes' | 'hasKali' | 'kaliPerTop'>;
  summary: DeptRow[];
  incoming: Incoming[];
  /** Stitching and Job Work (Finishing has none). */
  assignments: Assignment[];
  /** Departments the pieces may go to. null = an older backend: only the next one. */
  canSendTo: StageCode[] | null;
}

/** One line of POST /cutting/:productCode/parts: one part in one size. */
export interface CuttingPartEntry {
  part: Part;
  /** Left out for a Dupatta. */
  size?: Size;
  cutQty: number;
  rejectedQty: number;
  reason?: string;
}

/** Body of POST /cutting/:productCode/parts */
export interface CuttingRequest {
  parts: CuttingPartEntry[];
  fabric: { item: Fabric; meters: number }[];
}

/** Parts cut for one product, all sizes together (`parts` in GET /cutting/:productCode, `cuttingParts` in GET /products/:productCode) */
export interface CuttingPart {
  /** The backend may leave it out on the Kali row: the client fills in Top (see normalizeCuttingParts). */
  item: Item;
  part: Part;
  isLining: boolean;
  /** Counts towards a complete set for this style. */
  required: boolean;
  /** Pieces; Kali in sets. */
  cut: number;
  rejected: number;
  isKali?: boolean;
}

/** One line of POST /:stage/:productCode/handover (and receive / complete). No size for a Dupatta. */
export interface QtyEntry {
  item: Item;
  size?: Size | null;
  qty: number;
}

/** One line of POST /:stage/:productCode/reject */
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

/** A row of `assignments` in GET /stitching | /job-work /:productCode */
export interface Assignment {
  assignmentId: number;
  productCode: string;
  stage: StageCode;
  item: Item;
  /** null for a Dupatta. */
  size: Size | null;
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
  /** Job Work: what is done on the pieces (Embroidery, Handwork, …). null on entries from before types existed. */
  jobWorkTypeId?: number | null;
  jobWorkTypeName?: string | null;
  /** More work: these pieces came from this finished assignment. */
  fromAssignmentId?: number | null;
  /** Finished pieces of this assignment that went for more work. */
  reassignedQty?: number;
  /** Finished pieces still here that can go for more work. */
  availableToReassign?: number;
}

/** GET /job-work/types: the kinds of job work, in the order they are offered. */
export interface JobWorkType {
  typeId: number;
  name: string;
}

export type WorkType = 'IN_HOUSE' | 'OUTSOURCE';

/** One row of GET /:department/:productCode/history */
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
  /** Raw material deliveries; "STOCK …" when it came from stock. Only when the backend sends it. */
  bundleNumber?: string | null;
  /** Cutting → Stitching: every line of one handover has the same id. */
  handoverId?: string | null;
  /** Job Work: Embroidery, Handwork, … */
  jobWorkTypeName?: string | null;
  /** Sent on: where to. */
  toStage?: string | null;
  /** Renewed: which rejected piece ("R1042-1"). */
  pieceNo?: string | null;
}

export interface ProductInfo {
  productName?: string | null;
  /** Garment category of the Top / Bottom; null until chosen. Missing from an older backend. */
  topCategory?: ProductCategory | null;
  bottomCategory?: ProductCategory | null;
  productId: number;
  productCode: string;
  imageUrl: string | null;
  receivedAt: string;
  hasTopLining: boolean;
  hasBottomLining: boolean;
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
  hasTopLining?: boolean;
  hasBottomLining?: boolean;
  /** Needs Top; refused once the Top is cut. */
  hasKali?: boolean;
  /** 1–100, required when hasKali. */
  kaliPerTop?: number;
  sizes?: Size[];
  /** null clears it. */
  productName?: string | null;
  /** A category code; null clears it. */
  topCategory?: string | null;
  bottomCategory?: string | null;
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

/* Reports: GET /reports (the list) and GET /reports/{key}. The backend describes the columns. */
export type ReportPeriod = 'week' | 'month' | 'year' | 'custom';
export interface ReportInfo {
  key: string;
  title: string;
  /** Shows the position now; the period changes only its "in the period" table. */
  snapshot: boolean;
  filters: string[];
}
export interface ReportColumn {
  key: string;
  label: string;
  /** number, date, datetime, … ; missing = text. */
  type?: string;
}
export interface ReportSection {
  key: string;
  title: string;
  columns: ReportColumn[];
  rows: Record<string, unknown>[];
  /** Transactions: how many there are, when not all are sent. */
  total?: number;
  truncated?: boolean;
}
export interface ReportResult {
  report: string;
  title: string;
  description?: string;
  snapshot?: boolean;
  period?: { type: string; from: string; to: string; label: string };
  generatedAt?: string;
  summary: { label: string; value: number | string | null; unit?: string }[];
  sections: ReportSection[];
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
  /** Cut pieces still in Cutting, not sent. Missing until the backend sends it; then worked out in lib/dashboard.ts. */
  inCutting?: number;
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
  /** Parts cut and rejected, all sizes together. */
  cutByPart: { item: Item; part: Part; isLining: boolean; cut: number; rejected: number; stylesNeedingIt: number }[];
  /** Complete pieces per item in Cutting. */
  cutSets: { item: Item; sets: number; sent: number; ready: number }[];
  /** Full sets (Top + Bottom of the same size + Dupatta), over all products shown. */
  cutFullSets?: { complete: number; readyToSend: number; sentToStitching: number };
  /** Pieces in production per size (size null = Dupatta, which has no size). */
  bySize: { size: Size | null; inStitching: number; inJobWork: number; inFinishing: number; packed: number }[];
  byStage: StageTotals[];
  tailors: WorkerTotals[];
  jobWorkWorkers: WorkerTotals[];
  rejectionsByStage: { stage: string; pieces: number; meters: number; entries: number }[];
  recentRejections: Rejection[];
  inTransit: InTransit[];
  products: ProductProgress[];
  fabric: { receivedMeters: number; rejectedMeters: number; rejectedPieces?: number; usedMeters: number; remainingMeters: number; bundles: number };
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

/** One line of POST /cutting/:productCode/fabric/receive, in the bundle's unit (unit optional). */
export interface CuttingReceiveEntry {
  item: Fabric;
  quantity: number;
  unit?: Unit;
}

/** Per fabric in GET /cutting/:productCode */
export interface CuttingFabricBalance {
  item: Fabric;
  unit: Unit;
  /** Sent by the Raw material department. */
  sent: number;
  /** Accepted by Cutting. */
  received: number;
  notYetReceived: number;
  /** Set: its leftover went to stock, and no more fabric used can be recorded. Only when the backend sends it. */
  cuttingFinishedAt?: string | null;
}

/** One receipt in GET /cutting/:productCode */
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

/** A row of GET /raw-material/products */
export interface RawMaterialRow {
  productCode: string;
  imageUrl: string | null;
  top: RawMaterialFabric;
  bottom: RawMaterialFabric;
  dupatta: RawMaterialFabric;
  /** Based on the product's own Top, Bottom and Dupatta. */
  status: RawMaterialStatus;
}
