"use client";

import Link from "next/link";
import { Droplets } from "lucide-react";
import { AuthWorkflow } from "@/components/AuthWorkflow";
import { useLanguage } from "@/components/LanguageProvider";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";

export function AuthShell({ children }: { children: React.ReactNode }) {
  const { t } = useLanguage();

  return (
    <div className="min-h-screen bg-[#F6F4EE] text-[#0F382F]">
      <header className="border-b border-[#DCD8CD] bg-[#F6F4EE]/95">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-3 sm:px-6">
          <Link
            href="/"
            className="flex min-w-0 items-center gap-2 font-display text-lg font-semibold tracking-tight text-[#0F382F]"
          >
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#DCD8CD] bg-white text-[#1E6F64]">
              <Droplets className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="truncate">{t.meta.brand}</span>
          </Link>
          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/map"
              className="hidden rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#4B615A] hover:bg-[#EEEAE0] hover:text-[#0F382F] sm:inline"
            >
              {t.nav.publicMap}
            </Link>
            <LanguageSwitcher compact />
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl items-center gap-6 px-4 py-6 sm:px-6 lg:grid-cols-12 lg:gap-8 lg:py-12">
        <aside className="order-2 min-w-0 space-y-5 rounded-2xl border border-[#0F382F] bg-[#0F382F] p-5 text-white sm:p-7 lg:order-1 lg:col-span-6 xl:p-8">
          <span className="inline-flex max-w-full flex-wrap items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#DCEBE3]">
            {t.landing.eyebrow}
          </span>
          <h2 className="font-display text-xl font-semibold leading-snug text-white sm:text-2xl">
            {t.auth.brandLead}
          </h2>

          <AuthWorkflow />

          <p className="border-t border-white/15 pt-3.5 text-xs text-[#DCEBE3]/80">
            {t.meta.civicEdition}
          </p>
        </aside>

        <div className="order-1 mx-auto w-full min-w-0 max-w-md lg:order-2 lg:col-span-6">
          {children}
        </div>
      </main>
    </div>
  );
}
