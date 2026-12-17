import {
  formatAssignmentStatusLabel,
  formatComplaintCoordinates,
  validateManualAssignmentInput,
  validateOfficerWardAssignment,
} from "../adminOperations.ts";
import { getDictionary } from "./index.ts";
import type { AdminOfficer, AdminWard } from "../api.ts";
import type { Complaint } from "../../types/complaint.ts";
import type { Locale } from "./types.ts";

const ADMIN_ERROR_KEY_MAP = new Map<string, keyof ReturnType<typeof getDictionary>["admin"]>([
  ["Cannot assign a ward to an inactive officer.", "errInactiveOfficerWard"],
  ["Selected ward was not found.", "errSelectedWardMissing"],
  ["Cannot assign an officer to an inactive ward.", "errInactiveWardAssign"],
  ["Assignment already in progress for this complaint.", "errInFlightAssignment"],
  ["Resolved complaints cannot be manually assigned.", "errResolvedCannotAssign"],
  ["Complaint is already assigned.", "errAlreadyAssigned"],
  ["Please select an active ward.", "errSelectActiveWard"],
  ["Selected ward is missing or inactive.", "errWardMissingInactive"],
  [
    "Please select an active officer assigned to this ward.",
    "errSelectWardOfficer",
  ],
  ["Selected officer is missing or inactive.", "errOfficerMissingInactive"],
  [
    "Selected officer is not assigned to the selected ward.",
    "errOfficerNotInWard",
  ],
]);

export function translateAdminValidationError(
  message: string,
  locale: Locale
): string {
  const key = ADMIN_ERROR_KEY_MAP.get(message);
  if (!key) return message;
  return getDictionary(locale).admin[key];
}

export function validateOfficerWardAssignmentLocalized(
  params: {
    officer: Pick<AdminOfficer, "_id" | "isActive">;
    wardId: string | null;
    wards: AdminWard[];
  },
  locale: Locale
): { valid: true } | { valid: false; message: string } {
  const res = validateOfficerWardAssignment(params);
  if (res.valid) return res;
  return {
    valid: false,
    message: translateAdminValidationError(res.message, locale),
  };
}

export function validateManualAssignmentInputLocalized(
  params: {
    complaint: Pick<
      Complaint,
      "_id" | "status" | "assignmentStatus" | "requiresManualAssignment"
    >;
    wardId: string;
    officerId: string;
    wards: AdminWard[];
    officers: AdminOfficer[];
    inFlightIds?: Set<string>;
  },
  locale: Locale
): { valid: true } | { valid: false; message: string } {
  const res = validateManualAssignmentInput(params);
  if (res.valid) return res;
  return {
    valid: false,
    message: translateAdminValidationError(res.message, locale),
  };
}

export function localizeAssignmentStatus(
  assignmentStatus: Complaint["assignmentStatus"] | undefined,
  locale: Locale
): string {
  const raw = formatAssignmentStatusLabel(assignmentStatus);
  const dict = getDictionary(locale).admin;
  if (raw === "Manual Review") return dict.assignmentStatusManualReview;
  if (raw === "Assigned") return dict.assignmentStatusAssigned;
  return dict.assignmentStatusUnassigned;
}

export function localizeComplaintCoordinates(
  location: { coordinates?: [number, number] } | null | undefined,
  locale: Locale
): string {
  const raw = formatComplaintCoordinates(location);
  if (raw === "Coordinates unavailable") {
    return getDictionary(locale).admin.coordsUnavailable;
  }
  return raw;
}
