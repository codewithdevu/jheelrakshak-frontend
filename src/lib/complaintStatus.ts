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
      complaint.isDemoZone ||
        (complaint.isDemoWardFallback &&
          stage !== "assigned" &&
          stage !== "resolved")
    ),
    manualReviewReason: stage === "manual_review" ? trimmedReason : null,
  };
}

export interface SafeProcessingTimelineEntry {
  step: string;
  label: string;
  summary: string;
  status: "success" | "skipped" | "info";
  timestamp: string;
}

/**
 * Produces a user-safe processing timeline from backend processingHistory without
 * exposing internal MongoDB ObjectIds, stack/worker error messages, or retry internals.
 */
export function buildSafeProcessingTimeline(
  complaint: Partial<
    Pick<
      Complaint,
      | "processingHistory"
      | "wardName"
      | "isDemoZone"
      | "isDemoWardFallback"
      | "priority"
      | "isPotentialDuplicate"
      | "assignedOfficerName"
    >
  >,
  viewerRole: "citizen" | "officer"
): SafeProcessingTimelineEntry[] {
  const raw = complaint.processingHistory ?? [];
  const entries: SafeProcessingTimelineEntry[] = [];

  for (const item of raw) {
    if (!item || !item.step) continue;

    if (item.step === "ward_lookup") {
      const zoneLabel = complaint.wardName
        ? complaint.isDemoZone || complaint.isDemoWardFallback
          ? `Matched demonstration zone ${complaint.wardName}`
          : `Matched ward ${complaint.wardName}`
        : "Coordinates checked against configured municipal boundaries";
      entries.push({
        step: item.step,
        label: "Zone & Ward Routing",
        summary: zoneLabel,
        status: item.status === "success" ? "success" : "skipped",
        timestamp: item.timestamp,
      });
    } else if (item.step === "priority_calculation") {
      const priorityText = complaint.priority
        ? `Assigned ${complaint.priority.toUpperCase()} priority level`
        : "Priority evaluated";
      entries.push({
        step: item.step,
        label: "Priority Assessment",
        summary: priorityText,
        status: item.status === "success" ? "success" : "info",
        timestamp: item.timestamp,
      });
    } else if (item.step === "duplicate_detection") {
      entries.push({
        step: item.step,
        label: "Duplicate Check",
        summary: complaint.isPotentialDuplicate
          ? "Flagged as a potential nearby duplicate report"
          : "Verified as a distinct report",
        status: item.status === "success" ? "success" : "info",
        timestamp: item.timestamp,
      });
    } else if (item.step === "officer_assignment") {
      entries.push({
        step: item.step,
        label: "Officer Routing",
        summary:
          item.status === "success"
            ? `Assigned to ${complaint.assignedOfficerName || "ward officer"}`
            : "Queued for administrative review",
        status: item.status === "success" ? "success" : "skipped",
        timestamp: item.timestamp,
      });
    } else if (item.step === "manual_assignment") {
      const wardSuffix = complaint.wardName ? ` (${complaint.wardName})` : "";
      entries.push({
        step: item.step,
        label: "Administrative Assignment",
        summary: `Assigned by administrator to ${
          complaint.assignedOfficerName || "ward officer"
        }${wardSuffix}`,
        status: "success",
        timestamp: item.timestamp,
      });
    } else if (item.step === "worker_execution") {
      entries.push({
        step: item.step,
        label: "Automated Routing",
        summary: "Automated processing paused; routed for manual review",
        status: "skipped",
        timestamp: item.timestamp,
      });
    } else if (item.step === "stale_recovery" && viewerRole === "officer") {
      entries.push({
        step: item.step,
        label: "Processing Re-queued",
        summary: "Automated processing resumed cleanly",
        status: "info",
        timestamp: item.timestamp,
      });
    }
  }

  return entries;
}
