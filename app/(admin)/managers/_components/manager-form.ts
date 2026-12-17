import { z } from 'zod';
import { ROLES } from '@/lib/constants';
import type { Role, User } from '@/lib/types';

export interface ManagerFormValues {
  fullName: string;
  email: string;
  phone: string;
  role: Role;
  password: string;
}

export type ManagerFormErrors = Partial<Record<keyof ManagerFormValues, string>>;

export const emptyManagerForm = (): ManagerFormValues => ({
  fullName: '',
  email: '',
  phone: '',
  role: 'CUTTING_MANAGER',
  password: '',
});

export const managerToForm = (u: User): ManagerFormValues => ({
  fullName: u.fullName,
  email: u.email,
  phone: u.phone ?? '',
  role: u.role,
  password: '',
});

/** Same rules as the backend. A password is required for a new login and optional when editing. */
const managerSchema = (takenEmails: Set<string>, isNew: boolean) =>
  z.object({
    fullName: z.string().trim().min(2, 'Enter the full name').max(150, 'Keep the name under 150 characters'),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email('Enter a valid email; it is used to log in')
      .max(200, 'Keep the email under 200 characters')
      .refine((e) => !takenEmails.has(e), 'Another login already uses this email'),
    phone: z.union([
      z.literal(''),
      z
        .string()
        .regex(/^\d{10}$/, 'Enter a 10-digit mobile number, or leave it blank')
        .regex(/^[6-9]/, 'Indian mobile numbers start with 6, 7, 8 or 9'),
    ]),
    role: z.enum(ROLES as [Role, ...Role[]]),
    password: isNew
      ? z.string().min(8, 'Use at least 8 characters')
      : z.union([z.literal(''), z.string().min(8, 'Use at least 8 characters, or leave it blank')]),
  });

export type ParsedManager = z.infer<ReturnType<typeof managerSchema>>;

export const validateManager = (
  values: ManagerFormValues,
  takenEmails: Set<string>,
  isNew: boolean,
): { data: ParsedManager; errors: null } | { data: null; errors: ManagerFormErrors } => {
  const result = managerSchema(takenEmails, isNew).safeParse(values);
  if (result.success) return { data: result.data, errors: null };
  const errors: ManagerFormErrors = {};
  for (const issue of result.error.issues) {
    const key = issue.path[0] as keyof ManagerFormValues;
    errors[key] ??= issue.message;
  }
  return { data: null, errors };
};

export const MANAGER_FIELD_ORDER: (keyof ManagerFormValues)[] = ['fullName', 'email', 'phone', 'role', 'password'];
