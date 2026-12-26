"use client";

import { Languages } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { cn } from "@/lib/utils";

export function LanguageSwitcher({
  className,
  compact = false,
  pill = false,
}: {
  className?: string;
  compact?: boolean;
  pill?: boolean;
}) {
  const { locale, setLocale, t } = useLanguage();

  return (
    <div
      role="group"
      aria-label={t.meta.languageLabel}
      className={cn(
        "inline-flex shrink-0 items-center border border-[#DCD8CD] bg-white p-0.5 text-xs shadow-2xs",
        pill ? "rounded-full" : "rounded-lg",
        className
      )}
    >
      {!compact && (
        <span className="hidden items-center px-1.5 text-[#4B615A] sm:inline-flex">
          <Languages className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      )}
      <button
        type="button"
        onClick={() => setLocale("en")}
        aria-pressed={locale === "en"}
        lang="en"
        className={cn(
          "whitespace-nowrap py-1 font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E6F64]",
          compact ? "px-2 sm:px-2.5" : "px-2.5",
          pill ? "rounded-full" : "rounded-md",
          locale === "en"
            ? "bg-[#123C3A] text-white"
            : "text-[#52636A] hover:bg-[#EEEAE0] hover:text-[#123C3A]"
        )}
      >
        {t.meta.switchToEnglish}
      </button>
      <button
        type="button"
        onClick={() => setLocale("hi")}
        aria-pressed={locale === "hi"}
        lang="hi"
        className={cn(
          "whitespace-nowrap py-1 font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E6F64]",
          compact ? "px-2 sm:px-2.5" : "px-2.5",
          pill ? "rounded-full" : "rounded-md",
          locale === "hi"
            ? "bg-[#123C3A] text-white"
            : "text-[#52636A] hover:bg-[#EEEAE0] hover:text-[#123C3A]"
        )}
      >
        {t.meta.switchToHindi}
      </button>
    </div>
  );
}
