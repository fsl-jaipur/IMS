'use client';

/* eslint-disable @next/next/no-img-element -- Cloudinary already serves resized images; next/image would need extra domain config */
import { X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/cn';
import { initials } from '@/lib/format';
import { useT } from '@/lib/i18n';

const SIZES = { sm: 'h-9 w-9', md: 'h-12 w-12', lg: 'h-40 w-40' } as const;

/** Cloudinary URL with a transformation added (the original upload when it is not a Cloudinary link). */
const withTransform = (src: string, tx: string) =>
  src.includes('/image/upload/') ? src.replace('/image/upload/', `/image/upload/${tx}/`) : src;

/**
 * Square thumbnail of a product photo from Cloudinary, or its initials when there is no photo.
 * A click opens the whole photo, large, in a pop-up (on every page; `zoomable={false}` turns it off).
 * The click does not reach a clickable row or card around the photo.
 */
export const ProductImage = ({
  src,
  code,
  size = 'sm',
  zoomable = true,
}: {
  src: string | null | undefined;
  code: string;
  size?: keyof typeof SIZES;
  zoomable?: boolean;
}) => {
  const t = useT();
  const [open, setOpen] = useState(false);
  if (!src) {
    return (
      <span
        aria-hidden
        className={cn('flex shrink-0 items-center justify-center rounded-md bg-fabric-50 text-caption text-fabric-700', SIZES[size])}
      >
        {initials(code)}
      </span>
    );
  }
  // Ask Cloudinary for a small square crop instead of the full upload.
  const px = size === 'lg' ? 320 : size === 'md' ? 96 : 72;
  const thumb = withTransform(src, `c_fill,w_${px},h_${px},q_auto,f_auto`);
  const img = (
    <img
      src={thumb}
      alt={size === 'lg' && !zoomable ? t('Photo of {code}', { code }) : ''}
      loading="lazy"
      className={cn('shrink-0 rounded-md border border-border bg-surface-100 object-cover', SIZES[size])}
    />
  );
  if (!zoomable) return img;
  // A span, so the pop-up's clicks (React sends them through the portal) stop here too.
  return (
    <span className="inline-flex shrink-0" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        onKeyDown={(e) => e.stopPropagation()}
        aria-label={t('Enlarge photo of {code}', { code })}
        title={t('Enlarge photo of {code}', { code })}
        className="shrink-0 cursor-zoom-in rounded-md transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-production-700 focus-visible:ring-offset-2"
      >
        {img}
      </button>
      {open && <PhotoLightbox src={src} code={code} onClose={() => setOpen(false)} />}
    </span>
  );
};

/** The whole photo over the page. Esc, a click outside the photo or the close button closes it. */
const PhotoLightbox = ({ src, code, onClose }: { src: string; code: string; onClose: () => void }) => {
  const t = useT();
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus();
    // Capture phase, so Esc closes only the photo and not a drawer it was opened from.
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current();
      } else if (event.key === 'Tab') {
        // The close button is the only control: keep focus on it.
        event.preventDefault();
        closeRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    const wasLocked = document.body.classList.contains('overflow-hidden');
    document.body.classList.add('overflow-hidden');
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      if (!wasLocked) document.body.classList.remove('overflow-hidden');
      previous?.focus();
    };
  }, []);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('Photo of {code}', { code })}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 animate-fade-in p-4 sm:p-8"
      onClick={onClose}
    >
      <button
        ref={closeRef}
        type="button"
        onClick={onClose}
        aria-label={t('Close')}
        title={t('Close')}
        className="absolute right-4 top-4 inline-flex h-10 w-10 items-center justify-center rounded-full bg-surface-0 text-ink shadow-md hover:bg-surface-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black"
      >
        <X aria-hidden size={20} strokeWidth={1.8} />
      </button>
      <figure className="flex max-h-full max-w-full flex-col items-center gap-3" onClick={(e) => e.stopPropagation()}>
        <img
          src={withTransform(src, 'c_limit,w_1600,h_1600,q_auto,f_auto')}
          alt={t('Photo of {code}', { code })}
          className="max-h-[calc(100vh-8rem)] max-w-full rounded-md bg-surface-0 object-contain shadow-lg"
        />
        <figcaption className="text-label font-semibold text-white">{code}</figcaption>
      </figure>
    </div>,
    document.body,
  );
};
