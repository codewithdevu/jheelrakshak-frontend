import { enDictionary } from "./en.ts";
import { hiDictionary } from "./hi.ts";
import {
  DEFAULT_LOCALE,
  LOCALE_STORAGE_KEY,
  type Locale,
  type TranslationDictionary,
} from "./types.ts";

export { DEFAULT_LOCALE, LOCALE_STORAGE_KEY };
export type { Locale, TranslationDictionary };

const DICTIONARIES: Record<Locale, TranslationDictionary> = {
  en: enDictionary,
  hi: hiDictionary,
};

export function isLocale(value: unknown): value is Locale {
  return value === "en" || value === "hi";
}

export function normalizeLocale(value: unknown): Locale {
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

export function getDictionary(locale: Locale): TranslationDictionary {
  return DICTIONARIES[locale] ?? DICTIONARIES[DEFAULT_LOCALE];
}

export function readStoredLocale(): Locale {
  if (typeof window === "undefined") {
    return DEFAULT_LOCALE;
  }
  try {
    const raw = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    return normalizeLocale(raw);
  } catch {
    return DEFAULT_LOCALE;
  }
}

export function writeStoredLocale(locale: Locale): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Ignore storage failures (e.g. private browsing restrictions)
  }
}

export function translateCategory(locale: Locale, category: string): string {
  const dict = getDictionary(locale);
  const categories = dict.categories as Record<string, string>;
  return categories[category] ?? category;
}

export function translateStatus(locale: Locale, status: string): string {
  const dict = getDictionary(locale);
  const statuses = dict.statuses as Record<string, string>;
  return statuses[status] ?? status.replaceAll("_", " ");
}

export function translatePriority(locale: Locale, priority: string): string {
  const dict = getDictionary(locale);
  const priorities = dict.priorities as Record<string, string>;
  return priorities[priority] ?? priority;
}

export function formatLocalizedReportCount(
  locale: Locale,
  count: number
): string {
  const dict = getDictionary(locale);
  if (count === 1) {
    return dict.publicMap.reportSingular;
  }
  return dict.publicMap.reportPlural.replace("{count}", String(count));
}
