'use client';

import { Languages } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useLanguageStore, useT, type Lang } from '@/lib/i18n';

/** Each option is written in its own language, so anyone can find theirs. */
const OPTIONS: { lang: Lang; label: string; htmlLang: string }[] = [
  { lang: 'en', label: 'English', htmlLang: 'en' },
  { lang: 'hi', label: 'हिंदी', htmlLang: 'hi' },
];

/** English / हिंदी switch: in the top bar on small screens, at the top right of the page header from lg up. The choice is saved until the user switches again. */
export const LanguageToggle = () => {
  const lang = useLanguageStore((s) => s.lang);
  const setLang = useLanguageStore((s) => s.setLang);
  const t = useT();

  return (
    <div role="group" aria-label={t('Language')} className="flex items-center gap-2">
      <Languages aria-hidden size={16} strokeWidth={1.8} className="hidden text-ink-muted sm:block" />
      <div className="flex gap-1 rounded-md border border-border bg-surface-50 p-0.5">
        {OPTIONS.map((o) => {
          const active = lang === o.lang;
          return (
            <button
              key={o.lang}
              type="button"
              lang={o.htmlLang}
              aria-pressed={active}
              onClick={() => setLang(o.lang)}
              className={cn(
                'h-7 rounded-sm px-3 text-label transition-colors',
                // The Hindi label always uses the Devanagari font, even while the app is in English.
                o.lang === 'hi' && 'font-devanagari',
                active ? 'bg-brand text-white shadow-card' : 'text-ink-muted hover:text-ink',
              )}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};
