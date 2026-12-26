import test from "node:test";
import assert from "node:assert/strict";
import { enDictionary } from "./en.ts";
import { hiDictionary } from "./hi.ts";
import {
  DEFAULT_LOCALE,
  formatLocalizedReportCount,
  getDictionary,
  isLocale,
  normalizeLocale,
  readStoredLocale,
  translateCategory,
  translatePriority,
  translateStatus,
  writeStoredLocale,
} from "./index.ts";

function collectLeafKeys(obj: Record<string, unknown>, prefix = ""): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (v !== null && typeof v === "object" && !Array.isArray(v)) {
      keys.push(...collectLeafKeys(v as Record<string, unknown>, path));
    } else {
      keys.push(path);
    }
  }
  return keys.sort();
}

test("1. English and Hindi dictionaries have 100% key parity and non-empty Devanagari strings", () => {
  const enKeys = collectLeafKeys(enDictionary as unknown as Record<string, unknown>);
  const hiKeys = collectLeafKeys(hiDictionary as unknown as Record<string, unknown>);
  assert.deepEqual(hiKeys, enKeys);

  for (const key of hiKeys) {
    const parts = key.split(".");
    let val: unknown = hiDictionary;
    for (const part of parts) {
      val = (val as Record<string, unknown>)[part];
    }
    assert.equal(typeof val, "string", `Expected string at hi.${key}`);
    assert.ok((val as string).trim().length > 0, `Empty string at hi.${key}`);
  }

  assert.match(hiDictionary.meta.brand, /[\u0900-\u097F]/);
  assert.match(hiDictionary.landing.heroTitle, /[\u0900-\u097F]/);
  assert.match(hiDictionary.publicMap.disclaimer, /[\u0900-\u097F]/);
});

test("2. Locale normalization and dictionary selection default to English safely", () => {
  assert.equal(DEFAULT_LOCALE, "en");
  assert.equal(isLocale("en"), true);
  assert.equal(isLocale("hi"), true);
  assert.equal(isLocale("fr"), false);
  assert.equal(normalizeLocale("hi"), "hi");
  assert.equal(normalizeLocale("unknown"), "en");
  assert.equal(normalizeLocale(null), "en");
  assert.equal(getDictionary("en").meta.brand, "JheelRakshak");
  assert.equal(getDictionary("hi").meta.brand, "झीलरक्षक");
});

test("3. Stored locale persists cleanly across writes and reads", () => {
  const storage = new Map<string, string>();
  const prevWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window?: unknown }).window = {
    localStorage: {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => {
        storage.set(k, v);
      },
    },
  };

  try {
    assert.equal(readStoredLocale(), "en");
    writeStoredLocale("hi");
    assert.equal(readStoredLocale(), "hi");
    writeStoredLocale("en");
    assert.equal(readStoredLocale(), "en");
  } finally {
    (globalThis as { window?: unknown }).window = prevWindow;
  }
});

test("4. Domain translators localize categories, statuses, priorities, and report counts cleanly", () => {
  assert.equal(translateCategory("hi", "Garbage Dumping"), "कचरा डालना");
  assert.equal(translateCategory("en", "Sewage Overflow"), "Sewage Overflow");
  assert.equal(translateStatus("hi", "in_progress"), "प्रगति पर");
  assert.equal(translatePriority("hi", "high"), "उच्च");
  assert.equal(formatLocalizedReportCount("en", 0), "0 reports");
  assert.equal(formatLocalizedReportCount("en", 1), "1 report");
  assert.equal(formatLocalizedReportCount("hi", 1), "1 रिपोर्ट");
  assert.equal(formatLocalizedReportCount("hi", 5), "5 रिपोर्ट");
});

function extractPlaceholders(value: string): string[] {
  return [...value.matchAll(/\{[a-zA-Z0-9_]+\}/g)].map((m) => m[0]).sort();
}

test("5. Placeholder tokens match 100% between English and Hindi dictionaries", () => {
  const keys = collectLeafKeys(enDictionary as unknown as Record<string, unknown>);
  for (const key of keys) {
    const parts = key.split(".");
    let enVal: unknown = enDictionary;
    let hiVal: unknown = hiDictionary;
    for (const part of parts) {
      enVal = (enVal as Record<string, unknown>)[part];
      hiVal = (hiVal as Record<string, unknown>)[part];
    }
    const enTokens = extractPlaceholders(String(enVal));
    const hiTokens = extractPlaceholders(String(hiVal));
    assert.deepEqual(
      hiTokens,
      enTokens,
      `Placeholder mismatch at ${key}: en=${enTokens.join(",")} hi=${hiTokens.join(",")}`
    );
  }
});
