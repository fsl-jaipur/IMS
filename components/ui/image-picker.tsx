/* eslint-disable @next/next/no-img-element -- local preview of a file the user picked */
'use client';

import { Upload } from 'lucide-react';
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

/** Click-to-upload area for one photo. Once a photo is chosen it fills the area, uncropped. */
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
    <div>
      <label
        htmlFor={id}
        className={cn(
          'group relative flex h-48 w-full cursor-pointer items-center justify-center overflow-hidden rounded-md border border-dashed transition-colors',
          'focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand',
          invalid
            ? 'border-danger bg-danger-50'
            : cn('border-fabric-500 hover:border-fabric-700', preview ? 'bg-surface-50' : 'bg-fabric-50'),
        )}
      >
        {preview ? (
          <>
            <img src={preview} alt={t('Chosen product photo')} className="h-full w-full object-contain" />
            <span className="absolute inset-x-0 bottom-0 bg-toast py-1.5 text-center text-caption text-surface-0 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
              {t('Click to change')}
            </span>
          </>
        ) : (
          <span className="flex flex-col items-center gap-2 text-ink-muted">
            <Upload size={28} strokeWidth={1.8} aria-hidden />
            <span className="text-body">{t('Click to upload')}</span>
            <span className="text-caption font-normal">{t('JPG, PNG or WEBP, up to 5 MB')}</span>
          </span>
        )}
        <input
          id={id}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          onChange={(e) => {
            onChange(e.target.files?.[0] ?? null);
            e.target.value = ''; // so picking the same file again still fires
          }}
        />
      </label>
      {file && (
        <p className="mt-1.5 truncate text-caption font-normal text-ink-muted">
          {file.name} · {(file.size / 1024 / 1024).toFixed(1)} MB
        </p>
      )}
    </div>
  );
};
