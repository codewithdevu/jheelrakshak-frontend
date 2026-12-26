"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Droplets, Menu, X } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { cn } from "@/lib/utils";

export function PublicHeader({
  activeRoute,
  overlay = false,
}: {
  activeRoute?: "/" | "/map";
  overlay?: boolean;
}) {
  const { t } = useLanguage();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div
      className={cn(
        overlay ? "fixed inset-x-0 top-0" : "sticky top-0",
        "z-40 w-full max-w-full px-2.5 pb-1 pt-2.5 transition-colors duration-300 sm:px-6 sm:pt-4",
        scrolled &&
          "bg-[linear-gradient(180deg,rgba(247,248,243,0.92)_0%,rgba(247,248,243,0.45)_65%,rgba(247,248,243,0)_100%)]"
      )}
    >
      <header
        className={cn(
          "mx-auto max-w-6xl rounded-full border transition-all duration-300",
          scrolled
            ? "border-[#123C3A]/12 bg-white/95 shadow-[0_12px_36px_rgba(18,60,58,0.12)] backdrop-blur-lg"
            : "border-white/75 bg-white/70 shadow-[0_8px_28px_rgba(18,60,58,0.08)] backdrop-blur-md"
        )}
      >
        <div className="flex min-w-0 items-center justify-between gap-1.5 px-2.5 py-1.5 sm:gap-2 sm:px-5 sm:py-2.5">
          {/* Brand */}
          <Link
            href="/"
            className="flex min-w-0 items-center gap-2 font-display text-base font-semibold tracking-tight text-[#123C3A] transition-opacity hover:opacity-85 sm:gap-2.5 sm:text-[19px]"
          >
            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#123C3A] text-[#8DDDD0] sm:h-8 sm:w-8">
              <Droplets className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
            </span>
            <span className="truncate">{t.meta.brand}</span>
          </Link>

          {/* Desktop actions */}
          <nav
            aria-label={t.nav.primaryNavAria}
            className="hidden items-center gap-2 sm:flex"
          >
            {activeRoute === "/map" && (
              <Link
                href="/map"
                className="rounded-full bg-[#187C68]/10 px-3.5 py-1.5 text-sm font-medium text-[#187C68]"
              >
                {t.nav.publicMap}
              </Link>
            )}
            <LanguageSwitcher compact />
            <Link
              href="/login"
              className="rounded-full px-3.5 py-1.5 text-sm font-medium text-[#123C3A] transition-colors hover:bg-[#123C3A]/8"
            >
              {t.nav.login}
            </Link>
            <Link
              href="/citizen/report"
              className="inline-flex items-center justify-center rounded-full bg-[#187C68] px-4 py-2 text-sm font-semibold text-white shadow-[0_6px_18px_rgba(24,124,104,0.28)] transition-all duration-200 hover:bg-[#123C3A] hover:shadow-[0_8px_22px_rgba(18,60,58,0.24)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]/50 focus-visible:ring-offset-2"
            >
              {t.nav.reportIssue}
            </Link>
          </nav>

          {/* Mobile controls */}
          <div className="flex shrink-0 items-center gap-1 sm:hidden">
            <LanguageSwitcher compact />
            <button
              type="button"
              aria-expanded={mobileMenuOpen}
              aria-controls="public-mobile-nav"
              aria-label={mobileMenuOpen ? t.common.close : t.nav.openMenu}
              onClick={() => setMobileMenuOpen((open) => !open)}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#123C3A]/12 bg-white text-[#123C3A] transition-colors hover:bg-[#F7F8F3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]/40"
            >
              {mobileMenuOpen ? (
                <X className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Menu className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile floating menu */}
      {mobileMenuOpen && (
        <nav
          id="public-mobile-nav"
          aria-label={t.nav.mobileNavAria}
          className="jr-fade-in mx-auto mt-2 max-w-6xl rounded-3xl border border-[#123C3A]/10 bg-white/95 p-3 shadow-[0_18px_48px_rgba(18,60,58,0.14)] backdrop-blur-lg sm:hidden"
        >
          <div className="flex flex-col gap-1">
            <Link
              href="/login"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-2xl px-4 py-2.5 text-sm font-medium text-[#123C3A] transition-colors hover:bg-[#F7F8F3]"
            >
              {t.nav.login}
            </Link>
            <Link
              href="/register"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-2xl px-4 py-2.5 text-sm font-medium text-[#52636A] transition-colors hover:bg-[#F7F8F3] hover:text-[#123C3A]"
            >
              {t.nav.register}
            </Link>
            <Link
              href="/citizen/report"
              onClick={() => setMobileMenuOpen(false)}
              className="mt-1 inline-flex items-center justify-center rounded-full bg-[#187C68] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_6px_18px_rgba(24,124,104,0.25)] transition-colors hover:bg-[#123C3A]"
            >
              {t.nav.reportIssue}
            </Link>
          </div>
        </nav>
      )}
    </div>
  );
}
