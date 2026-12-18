/* Hublot_Cheung */
import { useCallback } from 'react';
import { translate, type Locale } from './index';
import { useAppStore } from '../store/useAppStore';

export function useI18n(): {
  locale: Locale;
  t: (key: string, vars?: Record<string, string | number>) => string;
} {
  const locale = useAppStore((s) => s.locale);
  const t = useCallback(
    (key: string, vars?: Record<string, string | number>) => translate(locale, key, vars),
    [locale],
  );
  return { locale, t };
}
