/* eslint-disable @next/next/no-img-element -- local preview of a file the user picked */
'use client';

import { ImagePlus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { cn } from '@/lib/cn';
import { useT } from '@/lib/i18n';

interface ImagePickerProps {
  id: string;
  file: File | null;
  invalid?: boolean;
  describedBy?: string;
  onChange: (file: File | null) => void;
}

/** File input for one photo, with a preview of the chosen image. */
export const ImagePicker = ({ id, file, invalid, describedBy, onChange }: ImagePickerProps) => {
  const [preview, setPreview] = useState<string | null>(null);
  const t = useT();

  useEffect(() => {
    if (!file) return setPreview(null);
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return (
    <div
      className={cn(
        'flex items-center gap-4 rounded-md border border-dashed p-3',
        invalid ? 'border-danger' : 'border-border-strong',
      )}
    >
      {preview ? (
        <img src={preview} alt={t('Chosen product photo')} className="h-20 w-20 shrink-0 rounded-md border border-border object-cover" />
      ) : (
        <span aria-hidden className="flex h-20 w-20 shrink-0 items-center justify-center rounded-md bg-surface-100 text-ink-muted">
          <ImagePlus size={24} strokeWidth={1.6} />
        </span>
      )}
      <div className="min-w-0">
        <label
          htmlFor={id}
          className="inline-flex h-8 cursor-pointer items-center rounded-md border border-border bg-surface-0 px-3 text-label text-ink hover:bg-surface-100"
        >
          {file ? t('Choose another photo') : t('Choose photo')}
        </label>
        <input
          id={id}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          onChange={(e) => onChange(e.target.files?.[0] ?? null)}
        />
        <p className="mt-1.5 truncate text-caption font-normal text-ink-muted">
          {file ? `${file.name} · ${(file.size / 1024 / 1024).toFixed(1)} MB` : t('JPG, PNG or WEBP, up to 5 MB')}
        </p>
      </div>
    </div>
  );
};
