import type { Complaint, ComplaintStatus } from "../../types/complaint.ts";
import type { SafeProcessingTimelineEntry } from "../complaintStatus.ts";
import { getDictionary, translatePriority } from "./index.ts";
import type { Locale, TranslationDictionary } from "./types.ts";

export type CitizenStatusFilter = "all" | ComplaintStatus;

/**
 * Localizes a safe processing-timeline entry returned by buildSafeProcessingTimeline()
 * without modifying or leaking raw internal processing notes.
 */
export function localizeTimelineEntry(
  entry: SafeProcessingTimelineEntry,
  complaint: Partial<
    Pick<
      Complaint,
      | "wardName"
      | "isDemoZone"
      | "isDemoWardFallback"
      | "priority"
      | "isPotentialDuplicate"
      | "assignedOfficerName"
    >
  >,
  locale: Locale
): { label: string; summary: string } {
  const dict = getDictionary(locale);
  const c = dict.citizen;

  switch (entry.step) {
    case "ward_lookup": {
      const summary = complaint.wardName
        ? complaint.isDemoZone || complaint.isDemoWardFallback
          ? `${c.timelineWardDemoPrefix} ${complaint.wardName}`
          : `${c.timelineWardOfficialPrefix} ${complaint.wardName}`
        : c.timelineWardFallbackSummary;
      return { label: c.timelineWardLookupLabel, summary };
    }
    case "priority_calculation": {
      const priorityText = complaint.priority
        ? c.timelinePriorityAssigned.replace(
            "{priority}",
            translatePriority(locale, complaint.priority)
          )
        : c.timelinePriorityFallback;
      return { label: c.timelinePriorityLabel, summary: priorityText };
    }
    case "duplicate_detection": {
      return {
        label: c.timelineDuplicateLabel,
        summary: complaint.isPotentialDuplicate
          ? c.timelineDuplicateFound
          : c.timelineDuplicateClear,
      };
    }
    case "officer_assignment": {
      const officer =
        complaint.assignedOfficerName || c.timelineOfficerWardFallback;
      return {
        label: c.timelineOfficerRoutingLabel,
        summary:
          entry.status === "success"
            ? `${c.timelineOfficerAssignedPrefix} ${officer}`
            : c.timelineOfficerManualSummary,
      };
    }
    case "manual_assignment": {
      const wardSuffix = complaint.wardName ? ` (${complaint.wardName})` : "";
      const officer =
        complaint.assignedOfficerName || c.timelineOfficerWardFallback;
      return {
        label: c.timelineManualAssignmentLabel,
        summary: `${c.timelineAdminAssignedPrefix} ${officer}${wardSuffix}`,
      };
    }
    case "worker_execution": {
      return {
        label: c.timelineWorkerExecutionLabel,
        summary: c.timelineWorkerPausedSummary,
      };
    }
    case "stale_recovery": {
      return {
        label: c.timelineStaleRecoveryLabel,
        summary: c.timelineStaleRecoverySummary,
      };
    }
    default:
      return { label: entry.label, summary: entry.summary };
  }
}

/**
 * Maps browser GeolocationPositionError codes cleanly into localized guidance.
 */
export function localizeGeolocationError(
  code: number | undefined,
  t: TranslationDictionary
): string {
  switch (code) {
    case 1:
      return t.citizen.gpsDeniedError;
    case 2:
      return t.citizen.gpsUnavailableError;
    case 3:
      return t.citizen.gpsTimeoutError;
    default:
      return t.citizen.gpsGenericError;
  }
}

/**
 * Filters a citizen's complaints list cleanly without mutating canonical status keys.
 */
export function filterCitizenComplaints(
  complaints: Complaint[],
  statusFilter: CitizenStatusFilter
): Complaint[] {
  if (statusFilter === "all") {
    return complaints;
  }
  return complaints.filter((c) => c.status === statusFilter);
}
