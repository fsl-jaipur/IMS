import { useAuthStore } from './auth-store';
import { API_URL } from './constants';
import { serverMessage, translate, type Lang } from './i18n';
import { currentLang } from './i18n/current-lang';
import type {
  AuthUser,
  Bundle,
  CuttingEntry,
  HistoryEntry,
  Overview,
  ProductDetail,
  ProductSummary,
  QtyEntry,
  ReceiveBundle,
  Role,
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

async function request<T>(method: string, path: string, body?: Body, extraHeaders?: Record<string, string>): Promise<T> {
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

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    // Expired or invalid login: clear it, the app shell sends the user to /login.
    if (res.status === 401 && loggedIn) useAuthStore.getState().logout();
    throw new ApiError(res.status, data.error ?? `Request failed (${res.status}).`, data.details);
  }
  return data as T;
}

const get = <T>(path: string) => request<T>('GET', path);
const post = <T>(path: string, body?: Body, headers?: Record<string, string>) => request<T>('POST', path, body, headers);
const patch = <T>(path: string, body: Body) => request<T>('PATCH', path, body);
const put = <T>(path: string, body: Body) => request<T>('PUT', path, body);
const enc = encodeURIComponent;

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
  listProducts: (search?: string) =>
    get<{ total: number; products: ProductSummary[] }>(
      `/products?pageSize=100${search ? `&search=${enc(search)}` : ''}`,
    ),
  getProduct: (productCode: string) => get<ProductDetail>(`/products/${enc(productCode)}`),
  createProduct: (productCode: string, image: File) => {
    const form = new FormData();
    form.append('productCode', productCode);
    form.append('image', image);
    return post<{ product: ProductSummary }>('/products', form);
  },
  replaceProductImage: (productCode: string, image: File) => {
    const form = new FormData();
    form.append('image', image);
    return put<{ productCode: string; imageUrl: string }>(`/products/${enc(productCode)}/image`, form);
  },

  /* raw material (fabric bundles) */
  listRawMaterials: (productCode: string) =>
    get<{ productCode: string; rawMaterials: Bundle[] }>(`/products/${enc(productCode)}/raw-materials`),
  /**
   * Receive up to three bundles in one request. A bundle already received is added to.
   * `requestKey` makes a retried save (double click, flaky network) count only once.
   */
  receiveRawMaterials: (productCode: string, bundles: ReceiveBundle[], requestKey: string) =>
    post<{ productCode: string; rawMaterials: Bundle[] }>(
      `/products/${enc(productCode)}/raw-materials`,
      { bundles },
      { 'Idempotency-Key': requestKey },
    ),

  /* departments */
  /** Pieces cut (and rejected, with a reason) per item + size, with the fabric used. */
  recordCutting: (productCode: string, entries: CuttingEntry[], requestKey: string) =>
    post<unknown>(`/production/${enc(productCode)}/cutting`, { entries }, { 'Idempotency-Key': requestKey }),
  /** Send finished pieces to the next department (stage path: cutting | stitching | hand-job). */
  transferPieces: (productCode: string, stagePath: string, entries: QtyEntry[], requestKey: string) =>
    post<unknown>(`/production/${enc(productCode)}/${stagePath}/transfer`, { entries }, { 'Idempotency-Key': requestKey }),
  history: async (productCode: string, limit = 200) => {
    const r = await get<{ history: HistoryEntry[] }>(`/production/${enc(productCode)}/history?limit=${limit}`);
    return r.history.map((h) => ({ ...h, id: Number(h.id) }));
  },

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

  /* dashboard */
  overview: (productCode?: string | null) =>
    get<Overview>(`/dashboard/overview${productCode ? `?productCode=${enc(productCode)}` : ''}`),
};

/** URL of the live-update stream. Open it with `withCredentials: true` so the login cookie is sent. */
export const LIVE_STREAM_URL = `${API_URL}/dashboard/stream`;
