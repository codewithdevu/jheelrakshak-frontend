import {
  getDictionary,
  translateCategory,
  translatePriority,
} from "./index.ts";
import type { ManualReviewCode } from "../../types/complaint.ts";
import type { Locale } from "./types.ts";

/**
 * Localizes preset Udaipur lake identifiers for pills, cards, alt text, and map controls.
 */
export function localizeLakeName(locale: Locale, lakeId: string): string {
  const dict = getDictionary(locale);
  switch (lakeId) {
    case "all":
      return dict.publicMap.allLakes;
    case "pichola":
      return dict.lakes.pichola;
    case "fateh-sagar":
      return dict.lakes.fatehSagar;
    case "swaroop-sagar":
      return dict.lakes.swaroopSagar;
    case "udai-sagar":
      return dict.lakes.udaiSagar;
    default:
      return lakeId;
  }
}

/**
 * Formats a distance in meters using localized unit abbreviations.
 */
export function formatLocalizedDistance(
  locale: Locale,
  meters: number
): string {
  const units = getDictionary(locale).units;
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(1)} ${units.km}`;
  }
  return `${Math.round(meters)} ${units.m}`;
}

/**
 * Returns localized Monday-Sunday short labels from the translation dictionary.
 */
export function getLocalizedWeekdays(locale: Locale): string[] {
  const w = getDictionary(locale).weekdays;
  return [w.mon, w.tue, w.wed, w.thu, w.fri, w.sat, w.sun];
}

/**
 * Translates known backend-generated manualReviewReason strings into natural
 * localized text while preserving dynamic ward/zone names verbatim.
 */
export function localizeManualReviewReason(
  locale: Locale,
  reason: string | null | undefined
): string {
  const dict = getDictionary(locale).admin;
  if (!reason || !reason.trim()) {
    return dict.defaultReviewReason;
  }
  const trimmed = reason.trim();

  if (
    trimmed ===
    "All configured database wards are currently inactive; awaiting administrative review"
  ) {
    return dict.reasonAllWardsInactive;
  }
  if (trimmed === "Coordinates fall outside all configured ward polygons") {
    return dict.reasonOutsidePolygons;
  }
  if (
    trimmed ===
    "No official municipal wards are configured in the database; awaiting administrative review"
  ) {
    return dict.reasonNoWardsConfigured;
  }
  if (
    trimmed ===
    "Ward geometry lookup failed; awaiting administrative review"
  ) {
    return dict.reasonWardLookupError;
  }
  if (
    trimmed ===
    "Coordinates lie outside Udaipur municipal jurisdiction (and no official wards are configured in database); awaiting administrative review"
  ) {
    return dict.reasonOutsideUdaipurNoWards;
  }
  if (
    trimmed ===
    "Coordinates lie outside Udaipur municipal jurisdiction; awaiting administrative review"
  ) {
    return dict.reasonOutsideUdaipur;
  }

  let match = trimmed.match(
    /^Matched illustrative demonstration zone fallback \((.+)\); no official municipal ward or assigned officer configured$/
  );
  if (match) {
    return dict.reasonDemoFallback.replace("{ward}", match[1]);
  }

  match = trimmed.match(
    /^(Demonstration zone|Ward) (.+) has no assigned officer$/
  );
  if (match) {
    const tpl =
      match[1] === "Demonstration zone"
        ? dict.reasonNoAssignedOfficerZone
        : dict.reasonNoAssignedOfficerWard;
    return tpl.replace("{ward}", match[2]);
  }

  match = trimmed.match(
    /^Assigned officer for (demonstration zone|ward) (.+) is deactivated$/
  );
  if (match) {
    const tpl =
      match[1] === "demonstration zone"
        ? dict.reasonDeactivatedOfficerZone
        : dict.reasonDeactivatedOfficerWard;
    return tpl.replace("{ward}", match[2]);
  }

  match = trimmed.match(
    /^Assigned user for (demonstration zone|ward) (.+) is missing, not an officer, or assigned to another ward$/
  );
  if (match) {
    const tpl =
      match[1] === "demonstration zone"
        ? dict.reasonInvalidOfficerZone
        : dict.reasonInvalidOfficerWard;
    return tpl.replace("{ward}", match[2]);
  }

  return locale === "en" ? trimmed : dict.defaultReviewReason;
}

/**
 * Translates explicit manualReviewCode classifications into short, distinct
 * labels so Admins can immediately tell missing ward data, inactive wards,
 * lookup errors, and out-of-jurisdiction complaints apart.
 */
export function localizeManualReviewCode(
  locale: Locale,
  code: ManualReviewCode
): string {
  const dict = getDictionary(locale).admin;
  switch (code) {
    case "no_wards_configured":
      return dict.reviewCodeNoWards;
    case "all_wards_inactive":
      return dict.reviewCodeAllInactive;
    case "outside_jurisdiction":
      return dict.reviewCodeOutsideJurisdiction;
    case "ward_lookup_error":
      return dict.reviewCodeLookupError;
    case "demo_fallback":
      return dict.reviewCodeDemoFallback;
    case "no_assigned_officer":
      return dict.reviewCodeNoOfficer;
    case "awaiting_manual_review":
    default:
      return dict.reviewCodeAwaiting;
  }
}

/**
 * Translates known backend-generated notification titles and messages into the
 * active locale while preserving complaint IDs, officer names, and ward names.
 */
export function localizeNotificationText(
  locale: Locale,
  notification: { title: string; message: string }
): { title: string; message: string } {
  const dict = getDictionary(locale);
  const n = dict.notifications;

  if (locale === "en") {
    return notification;
  }

  let title = notification.title;
  let message = notification.message;

  const priorityTitleMatch = title.match(/^New ([A-Z]+) Priority Assignment$/);
  if (priorityTitleMatch) {
    const priorityKey = priorityTitleMatch[1].toLowerCase();
    title = n.titleNewPriorityAssignment.replace(
      "{priority}",
      translatePriority(locale, priorityKey)
    );
  } else if (title === "Complaint Assigned to Officer") {
    title = n.titleComplaintAssigned;
  } else if (title === "Complaint In Progress") {
    title = n.titleComplaintInProgress;
  } else if (title === "Complaint Resolved") {
    title = n.titleComplaintResolved;
  } else if (title === "Manual Review Required") {
    title = n.titleManualReviewRequired;
  }

  let msgMatch = message.match(
    /^Complaint ([^\s]+) \(([^)]+)\) has been manually assigned to you in (.+)\.$/
  );
  if (msgMatch) {
    message = n.msgManualAssignedOfficer
      .replace("{id}", msgMatch[1])
      .replace("{category}", translateCategory(locale, msgMatch[2]))
      .replace("{ward}", msgMatch[3]);
    return { title, message };
  }

  msgMatch = message.match(
    /^Complaint ([^\s]+) \(([^)]+)\) has been assigned to your ward\.$/
  );
  if (msgMatch) {
    message = n.msgAutoAssignedOfficer
      .replace("{id}", msgMatch[1])
      .replace("{category}", translateCategory(locale, msgMatch[2]));
    return { title, message };
  }

  msgMatch = message.match(
    /^Your complaint ([^\s]+) has been assigned to Officer (.+) \((.+)\)\.$/
  );
  if (msgMatch) {
    message = n.msgCitizenAssignedOfficer
      .replace("{id}", msgMatch[1])
      .replace("{officer}", msgMatch[2])
      .replace("{ward}", msgMatch[3]);
    return { title, message };
  }

  msgMatch = message.match(/^Your complaint ([^\s]+) is now in progress\.$/);
  if (msgMatch) {
    message = n.msgCitizenInProgress.replace("{id}", msgMatch[1]);
    return { title, message };
  }

  msgMatch = message.match(
    /^Your complaint ([^\s]+) has been resolved with cleanup evidence\.$/
  );
  if (msgMatch) {
    message = n.msgCitizenResolved.replace("{id}", msgMatch[1]);
    return { title, message };
  }

  msgMatch = message.match(/^Manual review required for ([^\s:]+):\s*(.+)$/);
  if (msgMatch) {
    message = n.msgManualReviewRequired
      .replace("{id}", msgMatch[1])
      .replace("{reason}", localizeManualReviewReason(locale, msgMatch[2]));
    return { title, message };
  }

  return { title, message };
}

/**
 * Translates known system-generated status history notes while leaving
 * user/officer-entered free-text resolution notes untouched.
 */
export function localizeStatusHistoryNote(
  locale: Locale,
  note: string | null | undefined
): string {
  if (!note) return "";
  const trimmed = note.trim();
  const e = getDictionary(locale).errors;

  if (trimmed === "Complaint submitted by citizen") {
    return e.noteSubmittedByCitizen;
  }
  if (
    trimmed === "Officer started work on complaint" ||
    trimmed === "Officer started field inspection"
  ) {
    return e.noteOfficerStartedWork;
  }
  if (
    trimmed === "Complaint manually assigned by administrator" ||
    trimmed === "Manually assigned by admin"
  ) {
    return e.noteAssignedByAdmin;
  }
  return note;
}

const EXACT_ERROR_MAP: Record<
  string,
  keyof ReturnType<typeof getDictionary>["errors"]
> = {
  "Unable to verify authentication session": "sessionVerifyFailed",
  "Network error during upload": "uploadNetworkError",
  "Invalid server response": "invalidServerResponse",
  "Failed to fetch": "networkError",
  "NetworkError when attempting to fetch resource.": "networkError",
  "Invalid email or password": "invalidCredentials",
  "Invalid credentials": "invalidCredentials",
  "Email already registered": "emailAlreadyExists",
  "An account with this email already exists": "emailAlreadyExists",
  "Account is deactivated": "accountDeactivated",
  "Validation failed": "validationFailed",
  "Validation failed for supplied fields": "validationFailed",
  "Internal server error": "serverError",
};

const EXACT_NOTIFICATION_ERROR_MAP: Record<
  string,
  keyof ReturnType<typeof getDictionary>["notifications"]
> = {
  "Failed to load notifications": "loadError",
  "Failed to update notification": "updateOneError",
  "Failed to update notifications": "updateAllError",
};

const ERROR_CODE_MAP: Record<
  string,
  keyof ReturnType<typeof getDictionary>["errors"]
> = {
  INVALID_CREDENTIALS: "invalidCredentials",
  EMAIL_ALREADY_EXISTS: "emailAlreadyExists",
  USER_EXISTS: "emailAlreadyExists",
  ACCOUNT_DEACTIVATED: "accountDeactivated",
  VALIDATION_ERROR: "validationFailed",
  RATE_LIMITED: "rateLimited",
  TOO_MANY_REQUESTS: "rateLimited",
  NOT_FOUND: "notFound",
  UNAUTHORIZED: "unauthorized",
  FORBIDDEN: "forbidden",
  CONFLICT: "conflict",
};

/**
 * Converts API/network/controller errors into localized user-facing text.
 * Never returns raw English error blobs in Hindi mode.
 */
export function localizeApiError(
  locale: Locale,
  error: unknown,
  fallbackMessage?: string
): string {
  const dict = getDictionary(locale);
  const e = dict.errors;
  const fallback = fallbackMessage ?? dict.common.unavailable;

  const rawMessage =
    typeof error === "string"
      ? error.trim()
      : error instanceof Error
        ? error.message.trim()
        : "";

  const status =
    typeof error === "object" && error !== null && "status" in error
      ? (error as { status?: number }).status
      : undefined;

  const code =
    typeof error === "object" && error !== null && "code" in error
      ? (error as { code?: string }).code
      : undefined;

  // Map known exact strings first (handles notification/authGuard/api.ts errors)
  const exactNotifKey = EXACT_NOTIFICATION_ERROR_MAP[rawMessage];
  if (exactNotifKey) {
    return dict.notifications[exactNotifKey];
  }
  const exactKey = EXACT_ERROR_MAP[rawMessage];
  if (exactKey) {
    return e[exactKey];
  }

  // Handle "Request failed (500)" pattern from api.ts
  const reqFailedMatch = rawMessage.match(/^Request failed \((\d+)\)$/);
  if (reqFailedMatch) {
    return e.requestFailed.replace("{status}", reqFailedMatch[1]);
  }

  // Handle known backend error codes
  if (code && ERROR_CODE_MAP[code]) {
    return e[ERROR_CODE_MAP[code]];
  }

  // In English mode, preserve helpful backend error messages directly
  if (locale === "en" && rawMessage) {
    return rawMessage;
  }

  // If a string is already in Devanagari (e.g. client-side localized validation error), keep it
  if (/[\u0900-\u097F]/.test(rawMessage)) {
    return rawMessage;
  }

  // In Hindi mode, map HTTP status codes cleanly before using fallback
  if (typeof status === "number") {
    switch (status) {
      case 400:
        return e.badRequest;
      case 401:
        return e.unauthorized;
      case 403:
        return e.forbidden;
      case 404:
        return e.notFound;
      case 409:
        return e.conflict;
      case 413:
        return e.payloadTooLarge;
      case 429:
        return e.rateLimited;
      case 502:
      case 503:
        return e.serviceUnavailable;
      default:
        if (status >= 500) return e.serverError;
    }
  }

  return fallback;
}
