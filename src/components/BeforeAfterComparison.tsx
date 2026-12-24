"use client";

import { Calendar, CheckCircle2 } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

interface BeforeAfterComparisonProps {
  beforeImage: string;
  afterImage: string;
  createdAt: string;
  resolvedAt?: string;
  resolutionNotes?: string;
}

export function BeforeAfterComparison({
  beforeImage,
  afterImage,
  createdAt,
  resolvedAt,
  resolutionNotes,
}: BeforeAfterComparisonProps) {
  const { locale, t } = useLanguage();
  const dateLocale = locale === "hi" ? "hi-IN" : "en-IN";

  return (
    <section className="rounded-2xl border border-[#123C3A]/10 bg-white/85 p-4 backdrop-blur-md shadow-[0_6px_22px_-14px_rgba(18,60,58,0.12)] sm:p-6">
      <div className="mb-5 flex items-center gap-2 border-b border-[#123C3A]/8 pb-4">
        <CheckCircle2
          className="h-[18px] w-[18px] shrink-0 text-[#187C68]"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <h2 className="jr-sans text-base font-semibold tracking-tight text-[#123C3A]">
          {t.citizen.beforeAfterTitle}
        </h2>
      </div>

      <div className="space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center rounded-full border border-amber-200/90 bg-amber-50/90 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                {t.citizen.beforeLabel}
              </span>
              <span className="inline-flex items-center gap-1.5 text-[11px] text-[#52636A] tabular-nums">
                <Calendar
                  className="h-[14px] w-[14px] shrink-0"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>{new Date(createdAt).toLocaleString(dateLocale)}</span>
              </span>
            </div>
            <div className="aspect-video w-full overflow-hidden rounded-xl border border-[#123C3A]/10 bg-[#F7F8F3]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={beforeImage}
                alt={t.citizen.beforeLabel}
                className="h-full w-full object-cover"
              />
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center rounded-full border border-[#187C68]/25 bg-[#8DDDD0]/25 px-2.5 py-0.5 text-[11px] font-semibold text-[#123C3A]">
                {t.citizen.afterLabel}
              </span>
              {resolvedAt && (
                <span className="inline-flex items-center gap-1.5 text-[11px] text-[#52636A] tabular-nums">
                  <Calendar
                    className="h-[14px] w-[14px] shrink-0"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span>{new Date(resolvedAt).toLocaleString(dateLocale)}</span>
                </span>
              )}
            </div>
            <div className="aspect-video w-full overflow-hidden rounded-xl border border-[#123C3A]/10 bg-[#F7F8F3]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={afterImage}
                alt={t.citizen.afterLabel}
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </div>

        {resolutionNotes && (
          <div className="rounded-xl border border-[#123C3A]/8 bg-[#F7F8F3] p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#52636A]">
              {t.citizen.officerNotesLabel}
            </p>
            <p className="mt-1.5 break-words text-sm leading-relaxed text-[#123C3A]">
              {resolutionNotes}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
