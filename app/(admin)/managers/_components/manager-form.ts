import { z } from 'zod';
import { ALL_STAGES_AREA, STAGES, STORE_AREAS } from '@/lib/constants';
import type { Manager, ManagerRole } from '@/lib/types';

export interface ManagerFormValues {
  name: string;
  phone: string;
  email: string;
  role: ManagerRole;
  areas: string[];
  sendLink: boolean;
}

export type ManagerFormErrors = Partial<Record<keyof ManagerFormValues, string>>;

/** The "Looks after" options for each role. */
export const areaOptions = (role: ManagerRole): string[] => {
  if (role === 'Production manager') return [ALL_STAGES_AREA];
  if (role === 'Store manager') return STORE_AREAS;
  return STAGES;
};

/** Keeps only the areas valid for the new role. A Production manager always has "All stages". */
export const areasForRole = (role: ManagerRole, current: string[]): string[] => {
  if (role === 'Production manager') return [ALL_STAGES_AREA];
  const options = areaOptions(role);
  return options.filter((o) => current.includes(o));
};

export const emptyManagerForm = (): ManagerFormValues => ({
  name: '',
  phone: '',
  email: '',
  role: 'Stage supervisor',
  areas: [],
  sendLink: true,
});

export const managerToForm = (m: Manager): ManagerFormValues => ({
  name: m.name,
  phone: m.phone,
  email: m.email ?? '',
  role: m.role,
  areas: [...m.areas],
  sendLink: false,
});

const managerSchema = (takenPhones: Set<string>) =>
  z.object({
    name: z.string().trim().min(1, 'Enter the full name').max(60, 'Keep the name under 60 characters'),
    phone: z
      .string()
      .regex(/^\d{10}$/, 'Enter a 10-digit mobile number')
      .regex(/^[6-9]/, 'Indian mobile numbers start with 6, 7, 8 or 9')
      .refine((p) => !takenPhones.has(p), 'Another manager already uses this number'),
    email: z.union([z.literal(''), z.string().trim().email('Enter a valid email, or leave it blank')]),
    role: z.enum(['Production manager', 'Stage supervisor', 'Store manager']),
    areas: z.array(z.string()).min(1, 'Choose at least one area'),
    sendLink: z.boolean(),
  });

export type ParsedManager = z.infer<ReturnType<typeof managerSchema>>;

export const validateManager = (
  values: ManagerFormValues,
  takenPhones: Set<string>,
): { data: ParsedManager; errors: null } | { data: null; errors: ManagerFormErrors } => {
  const result = managerSchema(takenPhones).safeParse(values);
  if (result.success) return { data: result.data, errors: null };
  const errors: ManagerFormErrors = {};
  for (const issue of result.error.issues) {
    const key = issue.path[0] as keyof ManagerFormValues;
    errors[key] ??= issue.message;
  }
  return { data: null, errors };
};

export const MANAGER_FIELD_ORDER: (keyof ManagerFormValues)[] = ['name', 'phone', 'email', 'role', 'areas'];
