"use client";

import { CheckCircle2, Clock, Info } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { buildSafeProcessingTimeline } from "@/lib/complaintStatus";
import { localizeTimelineEntry } from "@/lib/i18n/citizenHelpers";
import type { Complaint } from "@/types/complaint";

export function ProcessingTimeline({
  complaint,
  viewerRole,
  embedded = false,
}: {
  complaint: Complaint;
  viewerRole: "citizen" | "officer";
  embedded?: boolean;
}) {
  const { locale, t } = useLanguage();
  const entries = buildSafeProcessingTimeline(complaint, viewerRole);
  if (entries.length === 0) {
    return null;
  }

  const dateLocale = locale === "hi" ? "hi-IN" : "en-IN";

  const list = (
    <div className="space-y-4">
      {entries.map((entry, idx) => {
        const localized = localizeTimelineEntry(entry, complaint, locale);
        return (
          <div
            key={`${entry.step}-${idx}`}
            className="flex items-start gap-2.5 border-l-2 border-[#123C3A]/12 pl-3.5 text-sm"
          >
            {entry.status === "success" ? (
              <CheckCircle2
                className="mt-0.5 h-[18px] w-[18px] shrink-0 text-[#187C68]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            ) : entry.status === "skipped" ? (
              <Clock
                className="mt-0.5 h-[18px] w-[18px] shrink-0 text-amber-700"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            ) : (
              <Info
                className="mt-0.5 h-[18px] w-[18px] shrink-0 text-[#52636A]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            )}
            <div className="min-w-0 space-y-0.5">
              <p className="font-medium text-[#123C3A]">{localized.label}</p>
              <p className="text-xs leading-relaxed text-[#52636A]">
                {localized.summary}
              </p>
              <p className="text-[11px] text-[#52636A]/80 tabular-nums">
                {new Date(entry.timestamp).toLocaleString(dateLocale)}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );

  if (embedded) {
    return list;
  }

  return (
    <section className="rounded-2xl border border-[#123C3A]/10 bg-white/85 p-6 backdrop-blur-md shadow-[0_6px_22px_-14px_rgba(18,60,58,0.12)]">
      <div className="mb-4 border-b border-[#123C3A]/8 pb-4">
        <h2 className="jr-sans text-base font-semibold tracking-tight text-[#123C3A]">
          {t.citizen.processingTimelineTitle}
        </h2>
      </div>
      {list}
    </section>
  );
}
