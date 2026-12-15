"use client";

import { resolveCitizenComplaintStatus } from "@/lib/complaintStatus";
import type { Complaint } from "@/types/complaint";

export function ComplaintStatusBadges({
  complaint,
  showReason = false,
}: {
  complaint: Complaint;
  showReason?: boolean;
}) {
  const statusInfo = resolveCitizenComplaintStatus(complaint);

  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusInfo.badgeClass}`}
        >
          {statusInfo.label}
        </span>
        {statusInfo.isInProgress && statusInfo.stage !== "resolved" && (
          <span className="rounded-full bg-[#123D32]/10 px-2 py-0.5 text-[11px] font-medium text-[#123D32]">
            In Progress
          </span>
        )}
        {statusInfo.isDemoRouting && (
          <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold uppercase text-amber-800">
            Demo Zone
          </span>
        )}
      </div>
      {showReason && statusInfo.manualReviewReason && (
        <p className="text-xs text-amber-800">
          Review note: {statusInfo.manualReviewReason}
        </p>
      )}
    </div>
  );
}
