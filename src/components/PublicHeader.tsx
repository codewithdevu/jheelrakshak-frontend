"use client";

import { useState } from "react";
import Link from "next/link";
import { Droplets, Menu, X } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Button } from "@/components/ui/button";

export function PublicHeader({
  activeRoute,
}: {
  activeRoute?: "/" | "/map";
}) {
  const { t } = useLanguage();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 border-b border-[#DCD8CD] bg-[#F6F4EE]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-3 sm:px-6 sm:py-3.5">
        <Link
          href="/"
          className="flex min-w-0 items-center gap-2 font-display text-lg font-semibold tracking-tight text-[#0F382F] sm:text-xl"
        >
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#DCD8CD] bg-white text-[#1E6F64]">
            <Droplets className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="truncate">{t.meta.brand}</span>
        </Link>

        {/* Desktop navigation */}
        <nav
          aria-label="Primary"
          className="hidden items-center gap-2 md:flex"
        >
          <Link
            href="/map"
            className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              activeRoute === "/map"
                ? "bg-[#EEEAE0] text-[#0F382F]"
                : "text-[#4B615A] hover:bg-[#EEEAE0]/70 hover:text-[#0F382F]"
            }`}
          >
            {t.nav.publicMap}
          </Link>
          <Link
            href="/login"
            className="rounded-lg px-3 py-2 text-sm font-medium text-[#0F382F] transition-colors hover:bg-[#EEEAE0]/70"
          >
            {t.nav.login}
          </Link>
          <Link href="/citizen/report">
            <Button variant="terracotta" size="sm">
              {t.nav.reportIssue}
            </Button>
          </Link>
          <div className="ml-1 pl-2 border-l border-[#DCD8CD]">
            <LanguageSwitcher />
          </div>
        </nav>

        {/* Compact mobile bar safe down to 320px */}
        <div className="flex shrink-0 items-center gap-1.5 md:hidden">
          <LanguageSwitcher compact />
          <button
            type="button"
            aria-expanded={mobileMenuOpen}
            aria-controls="public-mobile-nav"
            aria-label={mobileMenuOpen ? t.common.close : "Menu"}
            onClick={() => setMobileMenuOpen((open) => !open)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#DCD8CD] bg-white text-[#0F382F] transition-colors hover:bg-[#EEEAE0]"
          >
            {mobileMenuOpen ? (
              <X className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Menu className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav
          id="public-mobile-nav"
          aria-label="Mobile navigation"
          className="jr-fade-in border-t border-[#DCD8CD] bg-white px-4 py-3 md:hidden"
        >
          <div className="mx-auto flex max-w-6xl flex-col gap-2">
            <Link
              href="/map"
              onClick={() => setMobileMenuOpen(false)}
              className={`rounded-lg px-3 py-2.5 text-sm font-medium ${
                activeRoute === "/map"
                  ? "bg-[#EEEAE0] text-[#0F382F]"
                  : "text-[#0F382F] hover:bg-[#F6F4EE]"
              }`}
            >
              {t.nav.publicMap}
            </Link>
            <Link
              href="/login"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg px-3 py-2.5 text-sm font-medium text-[#0F382F] hover:bg-[#F6F4EE]"
            >
              {t.nav.login}
            </Link>
            <Link
              href="/register"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg px-3 py-2.5 text-sm font-medium text-[#0F382F] hover:bg-[#F6F4EE]"
            >
              {t.nav.register}
            </Link>
            <Link
              href="/citizen/report"
              onClick={() => setMobileMenuOpen(false)}
              className="pt-1"
            >
              <Button variant="terracotta" size="default" className="w-full">
                {t.nav.reportIssue}
              </Button>
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
}
