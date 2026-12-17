"use client";

import { Languages } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { cn } from "@/lib/utils";

export function LanguageSwitcher({
  className,
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  const { locale, setLocale, t } = useLanguage();

  return (
    <div
      role="group"
      aria-label={t.meta.languageLabel}
      className={cn(
        "inline-flex shrink-0 items-center rounded-lg border border-[#DCD8CD] bg-white p-0.5 text-xs shadow-2xs",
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
          "rounded-md px-2 py-1 font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E6F64]",
          locale === "en"
            ? "bg-[#0F382F] text-white"
            : "text-[#4B615A] hover:bg-[#EEEAE0] hover:text-[#0F382F]"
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
          "rounded-md px-2 py-1 font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E6F64]",
          locale === "hi"
            ? "bg-[#0F382F] text-white"
            : "text-[#4B615A] hover:bg-[#EEEAE0] hover:text-[#0F382F]"
        )}
      >
        {t.meta.switchToHindi}
      </button>
    </div>
  );
}
