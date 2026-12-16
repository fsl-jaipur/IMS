const LOCALE = 'en-IN';

export const formatNumber = (value: number): string => value.toLocaleString(LOCALE);

export const formatMeters = (value: number): string =>
  `${value.toLocaleString(LOCALE, { maximumFractionDigits: 1 })} m`;

/** "9829041122" → "98290 41122". Leaves anything that is not 10 digits as it is. */
export const formatPhone = (phone: string): string => {
  const digits = phone.replace(/\D/g, '');
  return digits.length === 10 ? `${digits.slice(0, 5)} ${digits.slice(5)}` : phone;
};

const parseIsoDate = (iso: string): Date => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
};

/** "2026-12-16" → "16 Dec". */
export const formatShortDate = (iso: string): string =>
  parseIsoDate(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

/** "Wednesday, 16 December 2026". */
export const formatLongDate = (date: Date): string =>
  date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

export const toIsoDate = (date: Date): string => {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${m}-${d}`;
};

/** Whole days from `today` to `iso` (negative when overdue). */
export const daysUntil = (iso: string, today: Date): number => {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  return Math.round((parseIsoDate(iso).getTime() - start) / 86_400_000);
};

export const initials = (name: string): string =>
  name
    .split(/[\s-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

export const plural = (n: number, one: string, many = `${one}s`): string => (n === 1 ? one : many);
