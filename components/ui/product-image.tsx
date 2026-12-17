/* eslint-disable @next/next/no-img-element -- Cloudinary already serves resized images; next/image would need extra domain config */
import { cn } from '@/lib/cn';
import { initials } from '@/lib/format';
import { useT } from '@/lib/i18n';

const SIZES = { sm: 'h-9 w-9', md: 'h-12 w-12', lg: 'h-40 w-40' } as const;

/** Square thumbnail of a product photo from Cloudinary, or its initials when there is no photo. */
export const ProductImage = ({
  src,
  code,
  size = 'sm',
}: {
  src: string | null | undefined;
  code: string;
  size?: keyof typeof SIZES;
}) => {
  const t = useT();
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
  const thumb = src.includes('/image/upload/') ? src.replace('/image/upload/', `/image/upload/c_fill,w_${px},h_${px},q_auto,f_auto/`) : src;
  return (
    <img
      src={thumb}
      alt={size === 'lg' ? t('Photo of {code}', { code }) : ''}
      loading="lazy"
      className={cn('shrink-0 rounded-md border border-border bg-surface-100 object-cover', SIZES[size])}
    />
  );
};
