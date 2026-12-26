"use client";

import { useLanguage } from "@/components/LanguageProvider";
import { resolveCitizenComplaintStatus } from "@/lib/complaintStatus";
import { translateStatus } from "@/lib/i18n";
import { localizeManualReviewReason } from "@/lib/i18n/dynamicHelpers";
import type { Complaint } from "@/types/complaint";

const EDITORIAL_STAGE_CLASSES: Record<string, string> = {
  queued: "border border-[#123C3A]/12 bg-[#F7F8F3] text-[#52636A]",
  processing: "border border-[#187C68]/20 bg-[#8DDDD0]/20 text-[#123C3A]",
  manual_review: "border border-amber-200/90 bg-amber-50/90 text-amber-800",
  assigned: "border border-[#187C68]/25 bg-[#8DDDD0]/25 text-[#123C3A]",
  resolved: "border border-[#187C68]/30 bg-[#187C68]/12 text-[#123C3A]",
};

export function ComplaintStatusBadges({
  complaint,
  showReason = false,
}: {
  complaint: Complaint;
  showReason?: boolean;
}) {
  const { locale, t } = useLanguage();
  const statusInfo = resolveCitizenComplaintStatus(complaint);
  const stageClass =
    EDITORIAL_STAGE_CLASSES[statusInfo.stage] ?? statusInfo.badgeClass;

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${stageClass}`}
        >
          {translateStatus(locale, statusInfo.stage)}
        </span>
        {statusInfo.isInProgress && statusInfo.stage !== "resolved" && (
          <span className="rounded-full border border-[#123C3A]/15 bg-[#123C3A]/8 px-2.5 py-0.5 text-[11px] font-medium text-[#123C3A]">
            {translateStatus(locale, "in_progress")}
          </span>
        )}
        {statusInfo.isDemoRouting && (
          <span className="rounded-full border border-amber-200 bg-amber-50/80 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800">
            {t.statuses.demoZoneBadge}
          </span>
        )}
      </div>
      {showReason && statusInfo.manualReviewReason && (
        <p className="text-xs leading-relaxed text-[#52636A]">
          {t.citizen.reviewNotePrefix}{" "}
          {localizeManualReviewReason(locale, statusInfo.manualReviewReason)}
        </p>
      )}
    </div>
  );
}
