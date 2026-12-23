"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Droplets } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";

export interface AuthShellProps {
  children: React.ReactNode;
  imageSrc?: string;
  imageAlt?: string;
}

export function AuthShell({
  children,
  imageSrc = "/images/fateh-sagar-lake-udaipur.jpeg",
  imageAlt,
}: AuthShellProps) {
  const { t } = useLanguage();
  const resolvedAlt = imageAlt ?? t.landing.heroImageAlt;

  return (
    <div className="relative isolate flex min-h-screen w-full items-center justify-center overflow-x-clip bg-[#F7F8F3] p-4 sm:p-6 lg:bg-[#123C3A] lg:p-10">
      {/* Desktop-only ambient blurred lake backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 hidden overflow-hidden lg:block"
      >
        <Image
          src={imageSrc}
          alt=""
          fill
          priority
          sizes="100vw"
          className="scale-110 object-cover object-center opacity-50 blur-3xl"
        />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(24,124,104,0.34),transparent_48%),radial-gradient(circle_at_85%_80%,rgba(141,221,208,0.18),transparent_44%),linear-gradient(135deg,rgba(10,33,32,0.88)_0%,rgba(18,60,58,0.72)_50%,rgba(10,32,32,0.88)_100%)]" />
      </div>

      {/* Subtle ambient tint on mobile/tablet (no image below 1024px) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(circle_at_top_right,rgba(141,221,208,0.2),transparent_46%),radial-gradient(circle_at_bottom_left,rgba(24,124,104,0.08),transparent_44%)] lg:hidden"
      />

      {/* Centered form card on mobile/tablet; floating split-screen card on desktop (min-width: 1024px) */}
      <div className="jr-auth-card-in relative z-10 w-full max-w-[460px] rounded-[28px] border border-[#123C3A]/8 bg-white p-1.5 shadow-[0_18px_50px_-24px_rgba(18,60,58,0.14)] sm:p-2 lg:grid lg:min-h-[640px] lg:max-w-[1040px] lg:grid-cols-[minmax(0,0.96fr)_minmax(0,1.04fr)] lg:rounded-[38px] lg:border-0 lg:p-2.5 lg:shadow-[0_36px_90px_-24px_rgba(6,20,19,0.65),0_0_0_1px_rgba(255,255,255,0.22)]">
        {/* Left rounded Udaipur lake panel — strictly desktop/laptop only (>= 1024px) */}
        <aside className="relative isolate hidden min-h-[620px] w-full flex-col items-center justify-end overflow-hidden rounded-[30px] bg-[#123C3A] p-9 text-center lg:flex">
          <Image
            src={imageSrc}
            alt={resolvedAlt}
            fill
            priority
            sizes="50vw"
            className="jr-auth-image-in object-cover object-center"
          />

          {/* Subtle bottom vignette keeps the photo clear across sky/palace/water while grounding the logo */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[linear-gradient(180deg,rgba(10,34,33,0.06)_0%,rgba(10,34,33,0)_52%,rgba(10,34,33,0.68)_100%)]"
          />

          {/* Non-clickable brand logo anchored at the bottom */}
          <div className="relative z-10 inline-flex select-none flex-col items-center gap-2 text-white">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/50 bg-[#123C3A]/35 text-white shadow-[0_8px_24px_rgba(6,24,23,0.28)] backdrop-blur-md">
              <Droplets className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="text-sm font-semibold tracking-[0.04em] text-white [text-shadow:0_2px_12px_rgba(6,24,23,0.65)]">
              {t.meta.brand}
            </span>
          </div>
        </aside>

        {/* Right clean white authentication panel (sole panel on mobile/tablet) */}
        <div className="flex flex-col px-5 py-5 sm:px-8 sm:py-7 lg:px-14 lg:py-9">
          {/* Top bar: minimal back arrow (+ non-clickable brand mark below 1024px) + pill language switcher */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Link
                href="/"
                aria-label={t.auth.backToHome}
                title={t.auth.backToHome}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#123C3A] transition-colors hover:bg-[#F7F8F3] hover:text-[#187C68] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]/35"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              </Link>

              <div className="inline-flex select-none items-center gap-2 text-sm font-semibold tracking-tight text-[#123C3A] lg:hidden">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#123C3A] text-[#8DDDD0]">
                  <Droplets className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span>{t.meta.brand}</span>
              </div>
            </div>

            <LanguageSwitcher
              compact
              pill
              className="border-[#DCE4E2] bg-[#F7F8F3]/80 shadow-none"
            />
          </div>

          {/* Centered form canvas */}
          <main className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center py-6 sm:py-7 lg:py-3">
            <div className="jr-auth-form-in w-full">{children}</div>
          </main>
        </div>
      </div>
    </div>
  );
}
