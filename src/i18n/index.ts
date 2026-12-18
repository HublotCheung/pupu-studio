/* Hublot_Cheung */
import { DICTIONARIES, LOCALES, type Locale, type TranslationKey } from './locales';

export { DICTIONARIES, LOCALES };
export type { Locale, TranslationKey };

export function isLocale(value: unknown): value is Locale {
  return value === 'zh-CN' || value === 'zh-TW' || value === 'en';
}

export function detectLocale(): Locale {
  if (typeof navigator !== 'undefined') {
    const lang = (navigator.language || '').toLowerCase();
    if (lang.startsWith('zh-tw') || lang.startsWith('zh-hk') || lang.startsWith('zh-mo') || lang.includes('hant')) {
      return 'zh-TW';
    }
    if (lang.startsWith('zh')) return 'zh-CN';
    if (lang.startsWith('en')) return 'en';
  }
  return 'zh-CN';
}

export function translate(
  locale: Locale,
  key: TranslationKey | string,
  vars?: Record<string, string | number>,
): string {
  const dict = DICTIONARIES[locale] ?? DICTIONARIES['zh-CN'];
  let text = (dict as Record<string, string>)[key] ?? (DICTIONARIES['zh-CN'] as Record<string, string>)[key] ?? key;
  if (vars) {
    for (const [name, value] of Object.entries(vars)) {
      text = text.replaceAll(`{${name}}`, String(value));
    }
  }
  return text;
}

export function localeHtmlLang(locale: Locale): string {
  return locale;
}

export function localeNumber(locale: Locale, value: number, digits = 2): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(value);
}

export function formatBytes(locale: Locale, bytes: number): string {
  if(bytes>=1024**3)return `${localeNumber(locale,bytes/1024**3,2)} GiB`;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${localeNumber(locale, bytes / 1024, 1)} KB`;
  return `${localeNumber(locale, bytes / (1024 * 1024), 1)} MB`;
}
