"use client";

import { useLanguage } from "@/components/LanguageProvider";
import { resolveCitizenComplaintStatus } from "@/lib/complaintStatus";
import { translateStatus } from "@/lib/i18n";
import type { Complaint } from "@/types/complaint";

const EDITORIAL_STAGE_CLASSES: Record<string, string> = {
  queued: "border border-[#DCD8CD] bg-[#EEEAE0] text-[#354B46]",
  processing: "border border-[#B38734]/35 bg-[#B38734]/12 text-[#6F5014]",
  manual_review: "border border-[#B85338]/30 bg-[#B85338]/12 text-[#8F351F]",
  assigned: "border border-[#1E6F64]/30 bg-[#1E6F64]/12 text-[#0F382F]",
  resolved: "border border-[#1E6F64]/35 bg-[#0F382F]/10 text-[#0F382F]",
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
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${stageClass}`}
        >
          {translateStatus(locale, statusInfo.stage)}
        </span>
        {statusInfo.isInProgress && statusInfo.stage !== "resolved" && (
          <span className="rounded-full border border-[#0F382F]/20 bg-[#0F382F]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#0F382F]">
            {translateStatus(locale, "in_progress")}
          </span>
        )}
        {statusInfo.isDemoRouting && (
          <span className="rounded-full border border-[#B38734]/40 bg-[#B38734]/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#6F5014]">
            {t.statuses.demoZoneBadge}
          </span>
        )}
      </div>
      {showReason && statusInfo.manualReviewReason && (
        <p className="text-xs leading-relaxed text-[#8F351F]">
          {t.citizen.reviewNotePrefix} {statusInfo.manualReviewReason}
        </p>
      )}
    </div>
  );
}
