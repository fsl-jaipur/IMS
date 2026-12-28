import { currentLang } from './i18n/current-lang';

/** Digits stay Latin (0-9) in both languages, as is usual in Indian business software. */
const LOCALE = 'en-IN';
/** Month and weekday names follow the chosen language. */
const dateLocale = () => (currentLang() === 'hi' ? 'hi-IN' : 'en-GB');

export const formatNumber = (value: number): string => value.toLocaleString(LOCALE);

/** "2.5 m". `decimals`: averages per piece have up to 3. */
export const formatMeters = (value: number, decimals = 2): string =>
  `${value.toLocaleString(LOCALE, { maximumFractionDigits: decimals })} ${currentLang() === 'hi' ? 'मी' : 'm'}`;

/** "120 m" or "200 pcs", for a raw material quantity in its unit. */
export const formatQuantity = (value: number, unit: 'PIECES' | 'METERS'): string =>
  unit === 'METERS'
    ? formatMeters(value)
    : `${value.toLocaleString(LOCALE, { maximumFractionDigits: 0 })} ${currentLang() === 'hi' ? 'पीस' : 'pcs'}`;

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
  parseIsoDate(iso).toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short' });

/** "16 Dec, 14:05" in the chosen language, for entries in a log. */
export const formatDateTime = (iso: string): string =>
  new Date(iso).toLocaleString(dateLocale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false });

/**
 * Report dates are Indian time written as an ISO string ("2026-12-05T15:42:00.000Z" means 15:42 in India),
 * so the digits are shown as they are, whatever the time zone: "5 Dec 2026, 15:42".
 */
export const formatReportDate = (iso: string, withTime: boolean): string => {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(iso);
  if (!m) return iso;
  const day = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))).toLocaleDateString(dateLocale(), {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
  return withTime && m[4] ? `${day}, ${m[4]}:${m[5]}` : day;
};

/** "December 2026" for any day of the month. */
export const formatMonth = (iso: string): string =>
  parseIsoDate(iso).toLocaleDateString(dateLocale(), { month: 'long', year: 'numeric' });

/** "14:05" in the chosen language. */
export const formatTime = (iso: string): string =>
  new Date(iso).toLocaleTimeString(dateLocale(), { hour: '2-digit', minute: '2-digit', hour12: false });

/** "Wednesday, 16 December 2026". */
export const formatLongDate = (date: Date): string =>
  date.toLocaleDateString(dateLocale(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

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

