"use client";

import { CheckCircle2, Clock, Info } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { buildSafeProcessingTimeline } from "@/lib/complaintStatus";
import { localizeTimelineEntry } from "@/lib/i18n/citizenHelpers";
import type { Complaint } from "@/types/complaint";

export function ProcessingTimeline({
  complaint,
  viewerRole,
}: {
  complaint: Complaint;
  viewerRole: "citizen" | "officer";
}) {
  const { locale, t } = useLanguage();
  const entries = buildSafeProcessingTimeline(complaint, viewerRole);
  if (entries.length === 0) {
    return null;
  }

  const dateLocale = locale === "hi" ? "hi-IN" : "en-IN";

  return (
    <Card className="border-[#DCD8CD] bg-[#FFFDF8]">
      <CardHeader className="border-b border-[#DCD8CD]/70 pb-4">
        <CardTitle className="text-base text-[#0F382F]">
          {t.citizen.processingTimelineTitle}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3.5 pt-5">
        {entries.map((entry, idx) => {
          const localized = localizeTimelineEntry(entry, complaint, locale);
          return (
            <div
              key={`${entry.step}-${idx}`}
              className="flex flex-col justify-between gap-2 border-l-2 border-[#DCD8CD] pl-3.5 text-sm sm:flex-row sm:items-start sm:gap-3"
            >
              <div className="flex items-start gap-2.5">
                {entry.status === "success" ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1E6F64]" />
                ) : entry.status === "skipped" ? (
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#B38734]" />
                ) : (
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#455F59]" />
                )}
                <div>
                  <p className="font-semibold text-[#0F382F]">
                    {localized.label}
                  </p>
                  <p className="text-xs leading-relaxed text-[#455F59]">
                    {localized.summary}
                  </p>
                </div>
              </div>
              <span className="shrink-0 text-xs text-[#6A7E78]">
                {new Date(entry.timestamp).toLocaleString(dateLocale)}
              </span>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
