import type { Complaint } from "../types/complaint.ts";

export type CitizenWorkflowStage =
  | "queued"
  | "processing"
  | "manual_review"
  | "assigned"
  | "resolved";

export interface CitizenComplaintStatusDisplay {
  stage: CitizenWorkflowStage;
  label: string;
  badgeClass: string;
  isInProgress: boolean;
  isDemoRouting: boolean;
  manualReviewReason: string | null;
}

const STAGE_STYLES: Record<CitizenWorkflowStage, string> = {
  queued: "bg-slate-100 text-slate-800",
  processing: "bg-sky-100 text-sky-800",
  manual_review: "bg-amber-100 text-amber-800",
  assigned: "bg-[#DCEBE3] text-[#123D32]",
  resolved: "bg-emerald-100 text-emerald-800",
};

const STAGE_LABELS: Record<CitizenWorkflowStage, string> = {
  queued: "Waiting for background processing",
  processing: "Finding the relevant demonstration zone / ward",
  manual_review: "Awaiting administrative review",
  assigned: "Assigned to ward officer",
  resolved: "Resolved",
};

/**
 * Resolves the citizen-facing workflow status and demo-routing flags from
 * structured backend fields without inferring demo status from ward names
 * or claiming an officer assignment when assignedOfficer is absent.
 */
export function resolveCitizenComplaintStatus(
  complaint: Pick<
    Complaint,
    | "status"
    | "processingStatus"
    | "assignmentStatus"
    | "assignedOfficer"
    | "requiresManualAssignment"
    | "manualReviewReason"
    | "isDemoWardFallback"
    | "isDemoZone"
  >
): CitizenComplaintStatusDisplay {
  let stage: CitizenWorkflowStage;

  if (complaint.status === "resolved") {
    stage = "resolved";
  } else if (
    complaint.assignmentStatus === "assigned" &&
    Boolean(complaint.assignedOfficer)
  ) {
    stage = "assigned";
  } else if (
    complaint.assignmentStatus === "manual_review" ||
    complaint.requiresManualAssignment === true ||
    complaint.processingStatus === "failed" ||
    complaint.processingStatus === "completed"
  ) {
    stage = "manual_review";
  } else if (complaint.processingStatus === "processing") {
    stage = "processing";
  } else {
    stage = "queued";
  }

  const trimmedReason = complaint.manualReviewReason?.trim() || null;

  return {
    stage,
    label: STAGE_LABELS[stage],
    badgeClass: STAGE_STYLES[stage],
    isInProgress: complaint.status === "in_progress",
    isDemoRouting: Boolean(
      complaint.isDemoWardFallback || complaint.isDemoZone
    ),
    manualReviewReason:
      stage === "manual_review" || trimmedReason ? trimmedReason : null,
  };
}
