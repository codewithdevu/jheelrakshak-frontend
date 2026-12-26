"use client";

import React, {
  Suspense,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
} from "react";
import { usePathname } from "next/navigation";
import {
  DEFAULT_LOCALE,
  getDictionary,
  LOCALE_STORAGE_KEY,
  readStoredLocale,
  writeStoredLocale,
  type Locale,
  type TranslationDictionary,
} from "@/lib/i18n";

interface LanguageContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  toggleLocale: () => void;
  t: TranslationDictionary;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(
  undefined
);

const localeListeners = new Set<() => void>();

function notifyLocaleListeners(): void {
  for (const listener of localeListeners) {
    listener();
  }
}

function subscribeLocaleStore(listener: () => void): () => void {
  localeListeners.add(listener);

  if (typeof window === "undefined") {
    return () => {
      localeListeners.delete(listener);
    };
  }

  const onStorage = (event: StorageEvent) => {
    if (event.key === LOCALE_STORAGE_KEY || event.key === null) {
      listener();
    }
  };

  window.addEventListener("storage", onStorage);
  return () => {
    localeListeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function getLocaleSnapshot(): Locale {
  return readStoredLocale();
}

function getServerLocaleSnapshot(): Locale {
  return DEFAULT_LOCALE;
}

function applyDocumentLocaleMeta(locale: Locale, dictionary: TranslationDictionary) {
  if (typeof document === "undefined") return;
  document.documentElement.lang = locale;
  document.title = `${dictionary.meta.brand} | ${dictionary.meta.tagline}`;
  const metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc) {
    metaDesc.setAttribute("content", dictionary.meta.description);
  }
}

function DocumentLocaleSync({
  locale,
  dictionary,
}: {
  locale: Locale;
  dictionary: TranslationDictionary;
}) {
  const pathname = usePathname();
  useEffect(() => {
    const expectedTitle = `${dictionary.meta.brand} | ${dictionary.meta.tagline}`;
    applyDocumentLocaleMeta(locale, dictionary);

    // Next.js App Router metadata streaming can overwrite <title> after initial hydration.
    // Observe <head> briefly / on updates so document.title stays synchronized with active locale.
    const head = document.head;
    if (!head || typeof MutationObserver === "undefined") {
      return;
    }
    const observer = new MutationObserver(() => {
      if (document.documentElement.lang !== locale) {
        document.documentElement.lang = locale;
      }
      if (document.title !== expectedTitle) {
        document.title = expectedTitle;
      }
      const metaDesc = document.querySelector('meta[name="description"]');
      if (
        metaDesc &&
        metaDesc.getAttribute("content") !== dictionary.meta.description
      ) {
        metaDesc.setAttribute("content", dictionary.meta.description);
      }
    });
    observer.observe(head, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    return () => observer.disconnect();
  }, [locale, dictionary, pathname]);
  return null;
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const locale = useSyncExternalStore(
    subscribeLocaleStore,
    getLocaleSnapshot,
    getServerLocaleSnapshot
  );

  const dictionary = useMemo(() => getDictionary(locale), [locale]);

  useEffect(() => {
    applyDocumentLocaleMeta(locale, dictionary);
  }, [locale, dictionary]);

  const setLocale = useCallback((nextLocale: Locale) => {
    writeStoredLocale(nextLocale);
    applyDocumentLocaleMeta(nextLocale, getDictionary(nextLocale));
    notifyLocaleListeners();
  }, []);

  const toggleLocale = useCallback(() => {
    setLocale(locale === "en" ? "hi" : "en");
  }, [locale, setLocale]);

  const value = useMemo<LanguageContextValue>(
    () => ({
      locale,
      setLocale,
      toggleLocale,
      t: dictionary,
    }),
    [locale, setLocale, toggleLocale, dictionary]
  );

  return (
    <LanguageContext.Provider value={value}>
      <Suspense fallback={null}>
        <DocumentLocaleSync locale={locale} dictionary={dictionary} />
      </Suspense>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error("useLanguage must be used within a LanguageProvider");
  }
  return ctx;
}
