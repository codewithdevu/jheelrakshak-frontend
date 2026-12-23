"use client";

import { Suspense } from "react";
import { usePathname } from "next/navigation";
import { useLanguage } from "@/components/LanguageProvider";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";

const INTEGRATED_PUBLIC_ROUTES = new Set([
  "/",
  "/map",
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
]);

function CivicUtilityBarInner() {
  const pathname = usePathname();
  const { t } = useLanguage();

  if (
    pathname &&
    (INTEGRATED_PUBLIC_ROUTES.has(pathname) ||
      pathname.startsWith("/citizen") ||
      pathname.startsWith("/officer") ||
      pathname.startsWith("/admin"))
  ) {
    return null;
  }

  return (
    <div className="border-b border-[#DCD8CD] bg-[#EEEAE0]/85 text-[#0F382F]">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-1.5 sm:px-6">
        <p className="min-w-0 truncate text-[11px] font-medium tracking-wide text-[#4B615A] sm:text-xs">
          <span className="font-semibold text-[#0F382F]">{t.meta.brand}</span>
          <span aria-hidden="true" className="mx-1.5 text-[#B38734]">
            •
          </span>
          <span>{t.meta.civicEdition}</span>
        </p>
        <LanguageSwitcher compact />
      </div>
    </div>
  );
}

export function CivicUtilityBar() {
  return (
    <Suspense fallback={null}>
      <CivicUtilityBarInner />
    </Suspense>
  );
}
