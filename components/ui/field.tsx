import {
  forwardRef,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { cn } from '@/lib/cn';
import { useT } from '@/lib/i18n';

interface FieldProps {
  id: string;
  label: string;
  required?: boolean;
  optional?: boolean;
  help?: ReactNode;
  error?: string;
  children: ReactNode;
}

/** ids for aria-describedby on the control inside a Field. */
export const describedBy = (id: string, help?: unknown, error?: string): string | undefined =>
  [help ? `${id}-help` : '', error ? `${id}-error` : ''].filter(Boolean).join(' ') || undefined;

export const Field = ({ id, label, required, optional, help, error, children }: FieldProps) => {
  const t = useT();
  return (
  <div className="flex flex-col gap-1.5">
    <label htmlFor={id} className="text-label text-ink">
      {label}
      {required && <span className="text-danger"> *</span>}
      {optional && <span className="font-normal text-ink-muted"> ({t('optional')})</span>}
    </label>
    {children}
    {help && (
      <p id={`${id}-help`} className="text-caption font-normal text-ink-muted">
        {help}
      </p>
    )}
    {error && (
      <p id={`${id}-error`} className="text-caption text-danger">
        {error}
      </p>
    )}
  </div>
  );
};

interface GroupProps {
  legend: string;
  required?: boolean;
  help?: ReactNode;
  error?: string;
  id: string;
  children: ReactNode;
}

/** A labelled group of chips or checkboxes. */
export const FieldGroup = ({ legend, required, help, error, id, children }: GroupProps) => (
  <fieldset className="flex flex-col gap-2" aria-describedby={describedBy(id, help, error)}>
    <legend className="mb-1.5 text-label text-ink">
      {legend}
      {required && <span className="text-danger"> *</span>}
    </legend>
    <div className="flex flex-wrap gap-2">{children}</div>
    {help && (
      <p id={`${id}-help`} className="text-caption font-normal text-ink-muted">
        {help}
      </p>
    )}
    {error && (
      <p id={`${id}-error`} className="text-caption text-danger">
        {error}
      </p>
    )}
  </fieldset>
);

const control = (invalid?: boolean) =>
  cn(
    'w-full rounded-md border bg-surface-0 px-3 text-body text-ink placeholder:text-ink-muted',
    // One solid focus ring on the border itself, instead of the global outline floating 2px outside it.
    'focus:outline-none focus-visible:outline-none focus:ring-1',
    invalid ? 'border-danger focus:ring-danger' : 'border-border-strong focus:border-brand focus:ring-brand',
  );

interface ControlProps {
  invalid?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & ControlProps>(
  ({ invalid, className, ...props }, ref) => (
    <input
      ref={ref}
      aria-invalid={invalid || undefined}
      className={cn(control(invalid), 'h-9', className)}
      {...props}
    />
  ),
);
Input.displayName = 'Input';

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & ControlProps>(
  ({ invalid, className, ...props }, ref) => (
    <select
      ref={ref}
      aria-invalid={invalid || undefined}
      className={cn(control(invalid), 'h-9 pr-8', className)}
      {...props}
    />
  ),
);
Select.displayName = 'Select';

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement> & ControlProps
>(({ invalid, className, ...props }, ref) => (
  <textarea
    ref={ref}
    aria-invalid={invalid || undefined}
    className={cn(control(invalid), 'min-h-[88px] py-2', className)}
    {...props}
  />
));
Textarea.displayName = 'Textarea';

interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: string;
  help?: string;
}

export const Checkbox = ({ id, label, help, ...props }: CheckboxProps) => (
  <div className="flex items-start gap-2.5">
    <input
      id={id}
      type="checkbox"
      className="mt-0.5 h-4 w-4 shrink-0 rounded-sm border-border-strong accent-brand"
      aria-describedby={help ? `${id}-help` : undefined}
      {...props}
    />
    <div>
      <label htmlFor={id} className="text-body text-ink">
        {label}
      </label>
      {help && (
        <p id={`${id}-help`} className="text-caption font-normal text-ink-muted">
          {help}
        </p>
      )}
    </div>
  </div>
);
