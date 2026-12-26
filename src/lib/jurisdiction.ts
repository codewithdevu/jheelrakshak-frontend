import type { ManualReviewCode } from "../types/complaint.ts";

/**
 * Conservative geographic envelope around Udaipur municipal & peri-urban lake
 * zones used solely to display clear jurisdiction warnings before submission
 * and classify out-of-area complaints in Admin views.
 *
 * NOT an official municipal ward boundary and NEVER used to move, reject, or
 * auto-assign complaints.
 */
export const UDAIPUR_JURISDICTION_BOUNDS = {
  minLat: 24.45,
  maxLat: 24.72,
  minLng: 73.55,
  maxLng: 73.88,
} as const;

/**
 * Threshold (in meters) above which browser geolocation results are likely
 * IP- or cell-tower-derived rather than precise GPS coordinates.
 */
export const COARSE_GEOLOCATION_ACCURACY_METERS = 1500;

export function isWithinUdaipurJurisdiction(
  latitude: number,
  longitude: number
): boolean {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return false;
  }
  return (
    latitude >= UDAIPUR_JURISDICTION_BOUNDS.minLat &&
    latitude <= UDAIPUR_JURISDICTION_BOUNDS.maxLat &&
    longitude >= UDAIPUR_JURISDICTION_BOUNDS.minLng &&
    longitude <= UDAIPUR_JURISDICTION_BOUNDS.maxLng
  );
}

export function isCoarseGeolocationAccuracy(
  accuracyMeters: number | null | undefined
): boolean {
  return (
    typeof accuracyMeters === "number" &&
    Number.isFinite(accuracyMeters) &&
    accuracyMeters > COARSE_GEOLOCATION_ACCURACY_METERS
  );
}

export function isValidCoordinatePair(
  latitude: number | null | undefined,
  longitude: number | null | undefined
): boolean {
  return (
    typeof latitude === "number" &&
    typeof longitude === "number" &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
}

export function canSubmitReportLocation(params: {
  latitude: number | null;
  longitude: number | null;
  locationConfirmed: boolean;
}): { allowed: boolean; reason: "missing_location" | "unconfirmed_location" | null } {
  if (!isValidCoordinatePair(params.latitude, params.longitude)) {
    return { allowed: false, reason: "missing_location" };
  }
  if (!params.locationConfirmed) {
    return { allowed: false, reason: "unconfirmed_location" };
  }
  return { allowed: true, reason: null };
}

export function formatLatLngPair(latitude: number, longitude: number): string {
  return `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;
}

/**
 * Resolves the effective classification code for a complaint in Admin views,
 * handling older complaints that predate the explicit `manualReviewCode` field.
 */
export function resolveEffectiveManualReviewCode(params: {
  manualReviewCode?: ManualReviewCode | null;
  isOutsideJurisdiction?: boolean;
  isDemoWardFallback?: boolean;
  manualReviewReason?: string | null;
  location?: { coordinates?: [number, number] } | null;
}): ManualReviewCode | null {
  if (params.manualReviewCode) {
    return params.manualReviewCode;
  }
  if (params.isOutsideJurisdiction) {
    return "outside_jurisdiction";
  }
  const coords = params.location?.coordinates;
  if (
    Array.isArray(coords) &&
    coords.length === 2 &&
    Number.isFinite(coords[0]) &&
    Number.isFinite(coords[1]) &&
    !isWithinUdaipurJurisdiction(coords[1], coords[0])
  ) {
    return "outside_jurisdiction";
  }
  if (params.isDemoWardFallback) {
    return "demo_fallback";
  }
  const reason = params.manualReviewReason ?? "";
  if (reason.includes("No official municipal wards are configured")) {
    return "no_wards_configured";
  }
  if (reason.includes("All configured database wards are currently inactive")) {
    return "all_wards_inactive";
  }
  if (reason.includes("Ward geometry lookup failed")) {
    return "ward_lookup_error";
  }
  if (reason.includes("no eligible active officer") || reason.includes("has no assigned officer")) {
    return "no_assigned_officer";
  }
  return null;
}

export function getManualReviewCodeBadgeTone(code: ManualReviewCode): string {
  switch (code) {
    case "outside_jurisdiction":
      return "border border-orange-200/90 bg-orange-50/90 text-orange-900";
    case "ward_lookup_error":
      return "border border-red-200/90 bg-red-50/90 text-[#991B1B]";
    case "no_wards_configured":
    case "all_wards_inactive":
      return "border border-amber-200/90 bg-amber-50/90 text-amber-900";
    case "no_assigned_officer":
      return "border border-sky-200/90 bg-sky-50/90 text-sky-900";
    case "demo_fallback":
      return "border border-[#123C3A]/15 bg-[#F7F8F3] text-[#52636A]";
    default:
      return "border border-amber-200/90 bg-amber-50/90 text-amber-800";
  }
}
