import type { SizeRow } from './types';

/**
 * Same rules as the backend (POST /sizes): up to 10 letters, numbers, space, + or -, not already shown.
 * Returns an English message key, or null when the name is fine.
 */
export const checkSizeName = (raw: string, existing: Pick<SizeRow, 'name' | 'isActive'>[]): string | null => {
  const name = raw.trim().toUpperCase();
  if (!name) return 'Enter the size';
  if (name.length > 10) return 'Keep the size under 10 characters';
  if (!/^[A-Z0-9][A-Z0-9 +-]*$/.test(name)) return 'A size can use letters, numbers, space, + and - only';
  if (existing.some((s) => s.isActive && s.name.toUpperCase() === name)) return 'This size already exists';
  return null;
};
