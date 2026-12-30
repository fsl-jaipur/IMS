import { useAuthStore } from './auth-store';
import { API_URL, FABRICS } from './constants';
import { readCutting } from './cutting';
import type { DeptConfig } from './departments';
import { readProductPage, type DepartmentLists, type ListPath } from './product-lists';
import { readFinishingSets } from './finishing';
import { readCategories, type CategoryBody, type FabricWidth, type GarmentCategory } from './garment';
import { readSendTo } from './moves';
import { readRejections, type RejectionEntry } from './renewals';
import { fileNameOf, readReport } from './reports';
import {
  readProductStock,
  readStockEntry,
  readStockPage,
  type LeftoverSource,
  type ProductStock,
  type PurchaseBody,
  type StockEntryDetail,
  type StockFilters,
  type StockPage,
} from './stock';
import { serverMessage, translate, type Lang } from './i18n';
import { currentLang } from './i18n/current-lang';
import type {
  Assignment,
  AuthUser,
  Bundle,
  CuttingPart,
  CuttingReceiveEntry,
  CuttingRequest,
  CuttingTransfer,
  CuttingTransferEntry,
  DepartmentDetail,
  Employee,
  EmployeeType,
  Fabric,
  HistoryEntry,
  Item,
  JobWorkType,
  Overview,
  ProductChanges,
  ProductDetail,
  ProductInfo,
  ProductListStatus,
  ProductSummary,
  QtyEntry,
  RawMaterialRow,
  ReceiveBundle,
  RejectEntry,
  ReportInfo,
  ReportResult,
  Role,
  Size,
  SizeRow,
  StageCode,
  User,
} from './types';

/** Error with the backend's plain-language message (e.g. "Only 8 pieces are waiting to be assigned."). */
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: { field: string; message: string }[],
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

const UNREACHABLE = 'Could not reach the server. Check that the backend is running.';

/**
 * Turns an error into one line for a toast or form message, in the chosen language
 * (or the language given: the login page always passes 'en').
 */
export const errorMessage = (err: unknown, lang: Lang = currentLang()): string => {
  if (err instanceof ApiError) {
    const first = err.details?.[0];
    const main = serverMessage(err.message, lang);
    return first ? `${main} ${serverMessage(first.message, lang)}` : main;
  }
  return translate(lang, UNREACHABLE);
};

type Body = Record<string, unknown> | FormData;

/** SQL Server BIGINT ids arrive as strings; the app compares them as numbers. */
const normalizeUser = (u: User): User => ({ ...u, userId: Number(u.userId) });
/**
 * Gives the Kali row the fields every other part row has: it belongs to the Top and counts towards a
 * complete Top. Its numbers are sets, one per Top.
 */
const normalizeCuttingParts = (parts: Partial<CuttingPart>[] | undefined): CuttingPart[] =>
  (parts ?? []).map((p) => {
    const kali = p.part === 'Kali' || Boolean(p.isKali);
    return {
      ...p,
      part: p.part!,
      item: p.item ?? 'Top',
      isLining: Boolean(p.isLining),
      required: p.required ?? kali,
      cut: Number(p.cut) || 0,
      rejected: Number(p.rejected) || 0,
      ...(kali ? { isKali: true } : {}),
    };
  });

const normalizeFabricCell = (f: RawMaterialRow['top'] | undefined): RawMaterialRow['top'] => ({
  state: f?.state ?? 'NOT_IN_PRODUCT',
  quantity: Number(f?.quantity) || 0,
  unit: f?.unit ?? 'METERS',
});
const normalizeRawRow = (r: RawMaterialRow): RawMaterialRow => ({
  ...r,
  top: normalizeFabricCell(r.top),
  bottom: normalizeFabricCell(r.bottom),
  dupatta: normalizeFabricCell(r.dupatta),
});
const normalizeSize = (s: SizeRow): SizeRow => ({
  ...s,
  sizeId: Number(s.sizeId),
  isActive: Boolean(s.isActive),
  piecesInProduction: Number(s.piecesInProduction) || 0,
});

/** Sends the request and returns the answer, or throws the backend's message. */
async function send(method: string, path: string, body?: Body, extraHeaders?: Record<string, string>): Promise<Response> {
  const loggedIn = Boolean(useAuthStore.getState().user);
  const headers: Record<string, string> = { ...extraHeaders };
  if (body && !(body instanceof FormData)) headers['Content-Type'] = 'application/json';

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      // Sends the backend's httpOnly login cookie (and lets the login response set it).
      credentials: 'include',
      body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, UNREACHABLE);
  }

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    // Expired or invalid login: clear it, the app shell sends the user to /login.
    if (res.status === 401 && loggedIn) useAuthStore.getState().logout();
    throw new ApiError(res.status, data.error ?? `Request failed (${res.status}).`, data.details);
  }
  return res;
}

async function request<T>(method: string, path: string, body?: Body, extraHeaders?: Record<string, string>): Promise<T> {
  const res = await send(method, path, body, extraHeaders);
  return (await res.json().catch(() => ({}))) as T;
}

const get = <T>(path: string) => request<T>('GET', path);
const post = <T>(path: string, body?: Body, headers?: Record<string, string>) => request<T>('POST', path, body, headers);
const patch = <T>(path: string, body: Body) => request<T>('PATCH', path, body);
const put = <T>(path: string, body: Body) => request<T>('PUT', path, body);
const del = <T>(path: string, body?: Body) => request<T>('DELETE', path, body);
const enc = encodeURIComponent;
const STOCK_UNREADABLE = 'The server sent stock this app cannot read.';
/** The backend's largest page for GET /products. */
const PRODUCTS_PAGE_SIZE = 100;

type DeptPath = DeptConfig['path'];
const DEPARTMENT_CODE: Record<DeptPath, StageCode> = { stitching: 'STITCHING', 'job-work': 'JOB_WORK', finishing: 'FINISHING' };
/** Job Work: the kind of work, and the finished assignment the pieces come from (more work on the same pieces). */
export interface JobWorkExtras {
  jobWorkTypeId?: number;
  fromAssignmentId?: number;
  /** Renewed pieces chosen for this work. Left out: new pieces go first, then the oldest renewed ones. */
  rejectedPieceIds?: number[];
}
/** Where pieces go. Left out on an older backend: to the next department. */
export interface MoveTo {
  toDepartment?: StageCode;
  /** false = nobody worked on them here. */
  workDone?: boolean;
  reason?: string;
}
export interface OutsourceBody extends JobWorkExtras {
  item: string;
  size?: string;
  companyName: string;
  qty: number;
}
const departmentHistory = async (stagePath: string, productCode: string, limit: number): Promise<HistoryEntry[]> => {
  const r = await get<{ history?: HistoryEntry[] } | HistoryEntry[]>(`/${stagePath}/${enc(productCode)}/history?limit=${limit}`);
  const rows = Array.isArray(r) ? r : r.history;
  // Say so instead of showing an empty log.
  if (!Array.isArray(rows)) throw new ApiError(0, 'The server sent a history this app cannot read.');
  return rows.map((h) => ({ ...h, id: Number(h.id) }));
};

export const api = {
  /* auth */
  /** The backend sets the login cookie; the body's token is not kept anywhere. */
  login: async (email: string, password: string) => {
    const r = await post<{ user: AuthUser }>('/auth/login', { email, password });
    return { ...r.user, userId: Number(r.user.userId) };
  },
  /** Clears the login cookie on the backend. */
  logout: () => post<unknown>('/auth/logout'),
  me: async () => {
    const r = await get<{ user: AuthUser }>('/auth/me');
    return { ...r.user, userId: Number(r.user.userId) };
  },

  /* products */
  /**
   * Every product: the backend sends at most 100 per page, so the other pages are fetched too.
   * `status` deleted / all is Admin only.
   */
  listProducts: async (search?: string, status: ProductListStatus = 'active') => {
    const query = (page: number) =>
      `/products?page=${page}&pageSize=${PRODUCTS_PAGE_SIZE}&status=${status}${search ? `&search=${enc(search)}` : ''}`;
    type Page = { total: number; products: ProductSummary[] };
    const first = await get<Page>(query(1));
    const pages = Math.ceil(first.total / PRODUCTS_PAGE_SIZE);
    if (pages <= 1) return first;
    const rest = await Promise.all(Array.from({ length: pages - 1 }, (_, i) => get<Page>(query(i + 2))));
    return { total: first.total, products: [first, ...rest].flatMap((p) => p.products) };
  },
  /** A department's own list: only products that have reached it, with its own totals. */
  departmentProducts: async <P extends ListPath>(path: P): Promise<DepartmentLists[P][]> => {
    const page = async (n: number) => {
      const r = readProductPage(path, await get<unknown>(`/${path}/products?page=${n}&pageSize=${PRODUCTS_PAGE_SIZE}`));
      if (!r) throw new ApiError(0, 'The server sent a product list this app cannot read.');
      return r;
    };
    const first = await page(1);
    const pages = Math.ceil(first.total / PRODUCTS_PAGE_SIZE);
    const rest = await Promise.all(Array.from({ length: Math.max(0, pages - 1) }, (_, i) => page(i + 2)));
    return [first, ...rest].flatMap((p) => p.products);
  },
  getProduct: async (productCode: string) => {
    const r = await get<ProductDetail>(`/products/${enc(productCode)}`);
    return { ...r, cuttingParts: normalizeCuttingParts(r.cuttingParts) };
  },
  /** Components (with lining for Top / Bottom) and the sizes the product comes in. */
  createProduct: (
    productCode: string,
    image: File,
    items: Item[],
    lining: { hasTopLining: boolean; hasBottomLining: boolean },
    sizes: Size[],
    kali: { hasKali: boolean; kaliPerTop?: number } = { hasKali: false },
    extra: { topCategory?: string; bottomCategory?: string; productName?: string } = {},
  ) => {
    const form = new FormData();
    form.append('productCode', productCode);
    form.append('image', image);
    // Multipart fields are text: hasTop / hasBottom / hasDupatta = 'true' | 'false'.
    form.append('hasTop', String(items.includes('Top')));
    form.append('hasBottom', String(items.includes('Bottom')));
    form.append('hasDupatta', String(items.includes('Dupatta')));
    form.append('hasTopLining', String(lining.hasTopLining));
    form.append('hasBottomLining', String(lining.hasBottomLining));
    form.append('hasKali', String(kali.hasKali));
    if (kali.hasKali && kali.kaliPerTop) form.append('kaliPerTop', String(kali.kaliPerTop));
    if (extra.topCategory) form.append('topCategory', extra.topCategory);
    if (extra.bottomCategory) form.append('bottomCategory', extra.bottomCategory);
    if (extra.productName) form.append('productName', extra.productName);
    form.append('sizes', JSON.stringify(sizes));
    return post<{ product: ProductSummary }>('/products', form);
  },
  /**
   * Change components, lining or sizes. The backend refuses (409) removing a component or size
   * that already has pieces, and changing lining once that component is cut.
   */
  updateProduct: async (productCode: string, changes: ProductChanges) => {
    const r = await patch<{ product: ProductInfo; cuttingParts: CuttingPart[] }>(`/products/${enc(productCode)}`, { ...changes });
    return { ...r, cuttingParts: normalizeCuttingParts(r.cuttingParts) };
  },
  /** Admin only. Sets the product inactive; nothing is erased. */
  deleteProduct: (productCode: string) => del<unknown>(`/products/${enc(productCode)}`),
  /** Admin only. Undoes deleteProduct. */
  restoreProduct: (productCode: string) => post<unknown>(`/products/${enc(productCode)}/restore`),
  replaceProductImage: (productCode: string, image: File) => {
    const form = new FormData();
    form.append('image', image);
    return put<{ productCode: string; imageUrl: string }>(`/products/${enc(productCode)}/image`, form);
  },

  /* raw material (fabric bundles) */
  /** The product's bundles, and the fabrics it takes (Top Lining / Bottom Lining included). */
  rawMaterial: async (productCode: string) => {
    const r = await get<{ product?: { fabrics?: Fabric[] }; rawMaterials?: Bundle[] }>(`/raw-material/${enc(productCode)}`);
    if (!Array.isArray(r.product?.fabrics) || !Array.isArray(r.rawMaterials)) {
      throw new ApiError(0, 'The server sent raw material this app cannot read.');
    }
    // In the app's order: each lining right after its item.
    const takes = r.product.fabrics;
    return { fabrics: FABRICS.filter((f) => takes.includes(f)), rawMaterials: r.rawMaterials };
  },
  /**
   * Receive up to three bundles in one request, each in pieces or meters. A bundle already received is
   * added to, and keeps the unit of its first delivery.
   * `requestKey` makes a retried save (double click, flaky network) count only once.
   */
  receiveRawMaterials: (productCode: string, bundles: ReceiveBundle[], requestKey: string) =>
    post<unknown>(
      `/raw-material/${enc(productCode)}/receive`,
      { bundles },
      { 'Idempotency-Key': requestKey },
    ),
  /** Set or correct the width of the Top fabric in meters. It changes only the estimates in Cutting. */
  setFabricWidth: (productCode: string, item: 'Top', fabricWidth: FabricWidth) =>
    put<unknown>(`/raw-material/${enc(productCode)}/fabric-width`, { item, fabricWidth }),
  /** Give raw material to Cutting: one line per component, in the bundle's unit, up to what is available. */
  sendToCutting: (productCode: string, transfers: CuttingTransferEntry[], requestKey: string) =>
    post<unknown>(`/raw-material/${enc(productCode)}/send-to-cutting`, { transfers }, { 'Idempotency-Key': requestKey }),
  /**
   * Raw material per product (Top, Bottom, Dupatta and a status). The backend pages it;
   * every page is fetched so the screen can filter and count.
   */
  rawMaterialOverview: async (search?: string) => {
    const query = (page: number) =>
      `/raw-material/products?page=${page}&pageSize=${PRODUCTS_PAGE_SIZE}${search ? `&search=${enc(search)}` : ''}`;
    type Page = { total?: number; products?: RawMaterialRow[]; rows?: RawMaterialRow[]; items?: RawMaterialRow[] };
    const rowsOf = (p: Page) => p.products ?? p.rows ?? p.items ?? [];
    const first = await get<Page>(query(1));
    const pages = Math.ceil(Number(first.total ?? 0) / PRODUCTS_PAGE_SIZE);
    if (pages <= 1) return rowsOf(first).map(normalizeRawRow);
    const rest = await Promise.all(Array.from({ length: pages - 1 }, (_, i) => get<Page>(query(i + 2))));
    return [first, ...rest].flatMap(rowsOf).map(normalizeRawRow);
  },
  /** Cutting accepts fabric the store sent (Cutting manager / Admin). Refused above what was sent. */
  receiveAtCutting: (productCode: string, entries: CuttingReceiveEntry[], requestKey: string) =>
    post<unknown>(`/cutting/${enc(productCode)}/fabric/receive`, { entries }, { 'Idempotency-Key': requestKey }),
  /** Everything sent to Cutting for a product, newest first. */
  listCuttingTransfers: async (productCode: string) => {
    const r = await get<{ transfers: CuttingTransfer[] }>(`/raw-material/${enc(productCode)}/send-to-cutting`);
    return r.transfers.map((x) => ({ ...x, id: Number(x.id), quantity: Number(x.quantity) }));
  },

  /* departments */
  /** Cutting: parts per size, complete sets, and the fabric received. An answer in another shape is an error, never zeros. */
  cutting: async (productCode: string) => {
    const detail = readCutting(await get<unknown>(`/cutting/${enc(productCode)}`));
    if (!detail) throw new ApiError(0, 'The server sent cutting numbers this app cannot read.');
    return detail;
  },
  /** Stitching, Job Work or Finishing: its own numbers, what is on its way to it, and its workers' assignments. */
  department: async (stagePath: DeptPath, productCode: string): Promise<DepartmentDetail> => {
    const r = await get<Omit<DepartmentDetail, 'assignments' | 'canSendTo'> & { assignments?: Assignment[]; canSendTo?: unknown }>(`/${stagePath}/${enc(productCode)}`);
    return {
      ...r,
      incoming: r.incoming ?? [],
      canSendTo: readSendTo(r.canSendTo, DEPARTMENT_CODE[stagePath]),
      assignments: (r.assignments ?? []).map((a) => ({
        ...a,
        assignmentId: Number(a.assignmentId),
        employeeId: a.employeeId == null ? null : Number(a.employeeId),
        workType: a.workType ?? ('IN_HOUSE' as const),
        fromAssignmentId: a.fromAssignmentId == null ? null : Number(a.fromAssignmentId),
      })),
    };
  },
  /** Parts cut (and rejected, with a reason) per size, and the fabric used per bundle. */
  recordCutting: (productCode: string, body: CuttingRequest, requestKey: string) =>
    post<unknown>(`/cutting/${enc(productCode)}/parts`, { ...body }, { 'Idempotency-Key': requestKey }),
  /** Send pieces on: to the next department, or to the one in `to`. */
  transferPieces: (productCode: string, stagePath: string, entries: QtyEntry[], requestKey: string, to: MoveTo = {}) =>
    post<unknown>(`/${stagePath}/${enc(productCode)}/handover`, { ...to, entries }, { 'Idempotency-Key': requestKey }),
  /** Receive pieces another department sent. `from` when the backend says who sent them. */
  receivePieces: (productCode: string, stagePath: string, entries: QtyEntry[], requestKey: string, from: StageCode | null = null) =>
    post<unknown>(`/${stagePath}/${enc(productCode)}/receive`, { ...(from ? { fromDepartment: from } : {}), entries }, { 'Idempotency-Key': requestKey }),
  /** Reject pieces that are not with a worker, each line with a reason. */
  rejectPieces: (productCode: string, stagePath: string, entries: RejectEntry[], requestKey: string) =>
    post<unknown>(`/${stagePath}/${enc(productCode)}/reject`, { entries }, { 'Idempotency-Key': requestKey }),
  /** Every rejected piece of a department. null when the backend cannot renew pieces yet. */
  rejections: async (stagePath: string, productCode: string): Promise<RejectionEntry[] | null> => {
    try {
      const list = readRejections(await get<unknown>(`/${stagePath}/${enc(productCode)}/rejections`));
      if (!list) throw new ApiError(0, 'The server sent rejected pieces this app cannot read.');
      return list;
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) return null;
      throw e;
    }
  },
  /** These rejected pieces are good again; work goes on in the same department. */
  renewPieces: (productCode: string, stagePath: string, body: { pieceIds: number[]; note?: string }, requestKey: string) =>
    post<unknown>(`/${stagePath}/${enc(productCode)}/rejections/renew`, body, { 'Idempotency-Key': requestKey }),
  /** Undo a renew, as long as nobody used the piece. */
  cancelRenew: (productCode: string, stagePath: string, pieceIds: number[], requestKey: string) =>
    post<unknown>(`/${stagePath}/${enc(productCode)}/rejections/renew/cancel`, { pieceIds }, { 'Idempotency-Key': requestKey }),
  /** Finishing: mark pieces finished and packed. */
  completePieces: (productCode: string, entries: QtyEntry[], requestKey: string) =>
    post<unknown>(`/finishing/${enc(productCode)}/complete`, { entries }, { 'Idempotency-Key': requestKey }),
  /** Finishing: sets that can be formed and are formed per size, and bundles. */
  finishingSets: async (productCode: string) => {
    const sets = readFinishingSets(await get<unknown>(`/finishing/${enc(productCode)}/sets`));
    if (!sets) throw new ApiError(0, 'The server sent set numbers this app cannot read.');
    return sets;
  },
  /** Finishing: form sets (1 Top + 1 Bottom of a size + 1 Dupatta). */
  formSets: (productCode: string, entries: { size: Size; quantity: number }[], requestKey: string) =>
    post<unknown>(`/finishing/${enc(productCode)}/sets`, { entries }, { 'Idempotency-Key': requestKey }),
  /** Finishing: pack bundles (1 set of every size). */
  packBundles: (productCode: string, count: number, requestKey: string) =>
    post<unknown>(`/finishing/${enc(productCode)}/bundles`, { count }, { 'Idempotency-Key': requestKey }),
  /** Give pieces to a worker (Stitching needs a tailor; Job Work may leave the worker empty). */
  assignPieces: (
    productCode: string,
    stagePath: string,
    body: { item: string; size?: string; employeeId?: number; qty: number } & JobWorkExtras,
    requestKey: string,
  ) => post<unknown>(`/${stagePath}/${enc(productCode)}/assignments`, { ...body }, { 'Idempotency-Key': requestKey }),
  /** Job Work, Outsource: pieces of one item and size sent to an outside company. */
  outsourcePieces: (productCode: string, body: OutsourceBody, requestKey: string) =>
    post<unknown>(`/job-work/${enc(productCode)}/outsource`, { ...body }, { 'Idempotency-Key': requestKey }),
  /**
   * Correct a recorded entry (send the new value, not the difference; 0 cancels it).
   * `path` comes from correctionPath() in lib/corrections.ts.
   */
  /** Takes a whole handover back from Stitching. Refused (409) once Stitching received any of it. */
  cancelHandover: (productCode: string, handoverId: string) => del<unknown>(`/cutting/${enc(productCode)}/handover/batch/${enc(handoverId)}`),
  correctEntry: (path: string, body: Record<string, unknown>) => put<unknown>(path, body),
  /** Add finished and/or rejected pieces to a worker's assignment (they are added to the totals, not replaced). */
  recordWork: (
    productCode: string,
    stagePath: string,
    assignmentId: number,
    body: { completedQty: number; rejectedQty: number; reason?: string },
    requestKey: string,
  ) => post<unknown>(`/${stagePath}/${enc(productCode)}/assignments/${assignmentId}/progress`, body, { 'Idempotency-Key': requestKey }),
  listEmployees: async (type: EmployeeType) => {
    const r = await get<{ employees: Employee[] }>(`/employees?type=${type}`);
    return r.employees.map((e) => ({ ...e, employeeId: Number(e.employeeId), isActive: Boolean(e.isActive) }));
  },
  /** Kinds of job work (Embroidery, Handwork, …). null when the backend does not have them yet. */
  jobWorkTypes: async (): Promise<JobWorkType[] | null> => {
    try {
      const r = await get<{ types?: JobWorkType[] }>('/job-work/types');
      if (!Array.isArray(r.types)) throw new ApiError(0, 'The server sent job work types this app cannot read.');
      return r.types.map((x) => ({ typeId: Number(x.typeId), name: x.name }));
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) return null;
      throw e;
    }
  },
  createJobWorkType: async (name: string): Promise<JobWorkType> => {
    const { type } = await post<{ type: JobWorkType }>('/job-work/types', { name });
    return { typeId: Number(type.typeId), name: type.name };
  },
  createEmployee: async (body: { employeeName: string; employeeCode?: string; employeeType: EmployeeType }) => {
    const r = await post<{ employee: Employee }>('/employees', body);
    return { ...r.employee, employeeId: Number(r.employee.employeeId) };
  },
  /** One department's own entries, newest first. Their ids are the ones correctEntry() needs. */
  departmentHistory: (stagePath: string, productCode: string, limit = 200) => departmentHistory(stagePath, productCode, limit),

  /* users (Managers screen) */
  listUsers: async () => {
    const r = await get<{ users: User[] }>('/users');
    return r.users.map(normalizeUser);
  },
  createUser: async (body: { fullName: string; email: string; phone?: string; password: string; role: Role }) =>
    normalizeUser((await post<{ user: User }>('/users', body)).user),
  updateUser: async (
    id: number,
    body: Partial<{ fullName: string; phone: string; password: string; role: Role; isActive: boolean }>,
  ) => normalizeUser((await patch<{ user: User }>(`/users/${id}`, body)).user),

  /* sizes */
  listSizes: async () => {
    const r = await get<{ sizes: SizeRow[] }>('/sizes');
    return r.sizes.map(normalizeSize);
  },
  createSize: async (name: string) => normalizeSize((await post<{ size: SizeRow }>('/sizes', { name })).size),
  setSizeShown: async (sizeId: number, isActive: boolean) =>
    normalizeSize((await patch<{ size: SizeRow }>(`/sizes/${sizeId}`, { isActive })).size),

  /* garment categories */
  /** Categories with their average meters per piece. null when the backend does not have them yet. */
  garmentCategories: async (withInactive = false): Promise<GarmentCategory[] | null> => {
    try {
      const list = readCategories(await get<unknown>(`/garment-categories${withInactive ? '?includeInactive=true' : ''}`));
      if (!list) throw new ApiError(0, 'The server sent garment categories this app cannot read.');
      return list;
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) return null;
      throw e;
    }
  },
  /** Admin only. The backend makes the code from the name. */
  createGarmentCategory: ({ item, name, averages }: CategoryBody) =>
    post<unknown>('/garment-categories', { item, name, ...Object.fromEntries(Object.entries(averages).filter(([, v]) => v !== null)) }),
  /** Admin only. Takes the full new state; null leaves an average without a value. */
  updateGarmentCategory: (categoryId: number, sortOrder: number, { name, isActive, averages }: CategoryBody) =>
    put<unknown>(`/garment-categories/${categoryId}`, { name, sortOrder, isActive, ...averages }),

  /* stock of leftover and purchased fabric (Admin and Account manager) */
  /** Every entry that matches the filters, newest first. null when the backend has no stock yet. */
  stock: async (f: StockFilters): Promise<StockPage | null> => {
    const page = async (n: number) => {
      const q = new URLSearchParams({ page: String(n), pageSize: String(PRODUCTS_PAGE_SIZE) });
      if (f.search) q.set('search', f.search);
      if (f.item) q.set('materialType', f.item);
      if (f.source) q.set('source', f.source);
      if (f.withUsed) q.set('includeUsed', 'true');
      const r = readStockPage(await get<unknown>(`/stock?${q.toString()}`));
      if (!r) throw new ApiError(0, STOCK_UNREADABLE);
      return r;
    };
    try {
      const first = await page(1);
      const pages = Math.ceil(first.total / PRODUCTS_PAGE_SIZE);
      const rest = await Promise.all(Array.from({ length: Math.max(0, pages - 1) }, (_, i) => page(i + 2)));
      return { ...first, entries: [first, ...rest].flatMap((p) => p.entries) };
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) return null;
      throw e;
    }
  },
  /** One product: its stock per fabric, what can still go to stock, and what it gave away. */
  productStock: async (productCode: string): Promise<ProductStock> => {
    const r = readProductStock(await get<unknown>(`/stock/${enc(productCode)}`));
    if (!r) throw new ApiError(0, STOCK_UNREADABLE);
    return r;
  },
  /** CUTTING finishes cutting of that fabric. Leave `quantity` out for meters: the backend works out the rest. */
  addToStock: (productCode: string, body: { materialType: Fabric; source: LeftoverSource; quantity?: number; note?: string }, requestKey: string) =>
    post<unknown>(`/stock/${enc(productCode)}/entries`, body, { 'Idempotency-Key': requestKey }),
  /** Purchased fabric, without a product. */
  addPurchase: (body: PurchaseBody, requestKey: string) => post<unknown>('/stock/entries', { ...body }, { 'Idempotency-Key': requestKey }),
  /** One entry, and the products that got fabric from it. */
  stockEntry: async (stockEntryId: number): Promise<StockEntryDetail> => {
    const r = readStockEntry(await get<unknown>(`/stock/entries/${stockEntryId}`));
    if (!r) throw new ApiError(0, STOCK_UNREADABLE);
    return r;
  },
  /** Back to the store, or cutting opens again; a purchase is deleted. Refused once some of it was given away. */
  cancelStockEntry: (stockEntryId: number) => del<unknown>(`/stock/entries/${stockEntryId}`),
  /** The other product gets it as a delivery. The oldest stock goes first. */
  giveStock: (productCode: string, body: { targetProductCode: string; materialType: Fabric; quantity: number; note?: string }, requestKey: string) =>
    post<unknown>(`/stock/${enc(productCode)}/allocations`, body, { 'Idempotency-Key': requestKey }),
  /** The same from one entry only: purchased fabric has no product to give it from. */
  giveStockEntry: (stockEntryId: number, body: { targetProductCode: string; quantity: number; note?: string }, requestKey: string) =>
    post<unknown>(`/stock/entries/${stockEntryId}/allocations`, body, { 'Idempotency-Key': requestKey }),
  /** Takes given stock back. Refused (409) once it left the other product's store. */
  cancelGift: (allocationId: string, reason: string) => del<unknown>(`/stock/allocations/${enc(allocationId)}`, reason ? { reason } : undefined),

  /* dashboard */
  overview: (productCode?: string | null) =>
    get<Overview>(`/dashboard/overview${productCode ? `?productCode=${enc(productCode)}` : ''}`),

  /* reports (Admin only) */
  /** Report types and the filters each one takes. */
  reportList: async (): Promise<ReportInfo[]> => {
    const r = await get<{ reports?: ReportInfo[] }>('/reports');
    if (!Array.isArray(r.reports)) throw new ApiError(0, 'The server sent a report this app cannot read.');
    return r.reports.map((x) => ({ ...x, snapshot: Boolean(x.snapshot), filters: x.filters ?? [] }));
  },
  runReport: async (key: string, params: URLSearchParams): Promise<ReportResult> => {
    const report = readReport(await get<unknown>(`/reports/${enc(key)}?${params.toString()}`));
    if (!report) throw new ApiError(0, 'The server sent a report this app cannot read.');
    return report;
  },
  /** The same report as an Excel or PDF file, made by the backend (up to 50,000 entries). */
  reportFile: async (key: string, params: URLSearchParams, format: 'xlsx' | 'pdf'): Promise<{ blob: Blob; name: string }> => {
    const p = new URLSearchParams(params);
    p.set('format', format);
    const res = await send('GET', `/reports/${enc(key)}?${p.toString()}`);
    const span = p.get('from') ? `${p.get('from')}_${p.get('to')}` : `${p.get('period')}_${p.get('date')}`;
    return { blob: await res.blob(), name: fileNameOf(res.headers.get('Content-Disposition'), `${key}_${span}.${format}`) };
  },
};

/** URL of the live-update stream. Open it with `withCredentials: true` so the login cookie is sent. */
export const LIVE_STREAM_URL = `${API_URL}/dashboard/stream`;
