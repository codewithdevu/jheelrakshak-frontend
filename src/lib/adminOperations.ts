import type { AdminOfficer, AdminWard } from "./api.ts";
import type { Complaint } from "../types/complaint.ts";

export function filterActiveWards(wards: AdminWard[]): AdminWard[] {
  return wards.filter((w) => w.isActive === true);
}

export function filterActiveOfficers(officers: AdminOfficer[]): AdminOfficer[] {
  return officers.filter((o) => o.isActive === true);
}

/**
 * Returns only active officers currently assigned to `wardId`.
 */
export function getActiveOfficersForWard(
  officers: AdminOfficer[],
  wardId: string
): AdminOfficer[] {
  if (!wardId) return [];
  return officers.filter(
    (o) => o.isActive === true && o.assignedWard?._id === wardId
  );
}

export function validateOfficerWardAssignment(params: {
  officer: Pick<AdminOfficer, "_id" | "isActive">;
  wardId: string | null;
  wards: AdminWard[];
}): { valid: true } | { valid: false; message: string } {
  const { officer, wardId, wards } = params;
  if (!officer.isActive && wardId) {
    return {
      valid: false,
      message: "Cannot assign a ward to an inactive officer.",
    };
  }
  if (wardId) {
    const targetWard = wards.find((w) => w._id === wardId);
    if (!targetWard) {
      return { valid: false, message: "Selected ward was not found." };
    }
    if (!targetWard.isActive) {
      return {
        valid: false,
        message: "Cannot assign an officer to an inactive ward.",
      };
    }
  }
  return { valid: true };
}

export function getInitialManualSelection(
  complaint: Pick<Complaint, "wardId">,
  wards: AdminWard[],
  officers: AdminOfficer[]
): { wardId: string; officerId: string } {
  const activeWards = filterActiveWards(wards);
  const preselectedWard = complaint.wardId
    ? activeWards.find((w) => w._id === complaint.wardId)
    : undefined;
  const wardId = preselectedWard?._id ?? "";
  if (!wardId) {
    return { wardId: "", officerId: "" };
  }
  const matchingOfficers = getActiveOfficersForWard(officers, wardId);
  return {
    wardId,
    officerId: matchingOfficers[0]?._id ?? "",
  };
}

export function validateManualAssignmentInput(params: {
  complaint: Pick<Complaint, "_id" | "status" | "assignmentStatus" | "requiresManualAssignment">;
  wardId: string;
  officerId: string;
  wards: AdminWard[];
  officers: AdminOfficer[];
  inFlightIds?: Set<string>;
}): { valid: true } | { valid: false; message: string } {
  const { complaint, wardId, officerId, wards, officers, inFlightIds } = params;

  if (inFlightIds?.has(complaint._id)) {
    return {
      valid: false,
      message: "Assignment already in progress for this complaint.",
    };
  }

  if (complaint.status === "resolved") {
    return {
      valid: false,
      message: "Resolved complaints cannot be manually assigned.",
    };
  }

  if (
    complaint.assignmentStatus === "assigned" &&
    !complaint.requiresManualAssignment
  ) {
    return {
      valid: false,
      message: "Complaint is already assigned.",
    };
  }

  if (!wardId) {
    return { valid: false, message: "Please select an active ward." };
  }

  const ward = wards.find((w) => w._id === wardId);
  if (!ward || !ward.isActive) {
    return {
      valid: false,
      message: "Selected ward is missing or inactive.",
    };
  }

  if (!officerId) {
    return {
      valid: false,
      message: "Please select an active officer assigned to this ward.",
    };
  }

  const officer = officers.find((o) => o._id === officerId);
  if (!officer || !officer.isActive) {
    return {
      valid: false,
      message: "Selected officer is missing or inactive.",
    };
  }

  if (officer.assignedWard?._id !== ward._id) {
    return {
      valid: false,
      message: "Selected officer is not assigned to the selected ward.",
    };
  }

  return { valid: true };
}

export function formatComplaintCoordinates(
  location?: { coordinates?: [number, number] } | null
): string {
  const coords = location?.coordinates;
  if (
    !Array.isArray(coords) ||
    coords.length < 2 ||
    !Number.isFinite(coords[0]) ||
    !Number.isFinite(coords[1])
  ) {
    return "Coordinates unavailable";
  }
  const [lng, lat] = coords;
  return `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
}

export function formatAssignmentStatusLabel(
  assignmentStatus?: Complaint["assignmentStatus"]
): string {
  if (assignmentStatus === "manual_review") return "Manual Review";
  if (assignmentStatus === "assigned") return "Assigned";
  return "Unassigned";
}

export type ManualReviewViewState = "loading" | "error" | "empty" | "ready";

export function resolveManualReviewViewState(params: {
  loading: boolean;
  error: string | null;
  complaints: Complaint[];
}): ManualReviewViewState {
  if (params.loading) return "loading";
  if (params.error && params.complaints.length === 0) return "error";
  if (params.complaints.length === 0) return "empty";
  return "ready";
}

function isValidCoordPair(pair: unknown): pair is [number, number] {
  return (
    Array.isArray(pair) &&
    pair.length >= 2 &&
    typeof pair[0] === "number" &&
    typeof pair[1] === "number" &&
    Number.isFinite(pair[0]) &&
    Number.isFinite(pair[1]) &&
    pair[0] >= -180 &&
    pair[0] <= 180 &&
    pair[1] >= -90 &&
    pair[1] <= 90
  );
}

function isValidLinearRing(ring: unknown): boolean {
  if (!Array.isArray(ring) || ring.length < 4) return false;
  if (!ring.every(isValidCoordPair)) return false;
  const first = ring[0];
  const last = ring[ring.length - 1];
  return first[0] === last[0] && first[1] === last[1];
}

function isValidPolygonCoords(coords: unknown): boolean {
  return (
    Array.isArray(coords) &&
    coords.length > 0 &&
    coords.every(isValidLinearRing)
  );
}

/**
 * Validates raw GeoJSON Polygon/MultiPolygon JSON submitted by an admin
 * before calling POST /api/admin/wards.
 */
export function parseWardBoundaryJson(
  rawJson: string
):
  | {
      valid: true;
      boundary: { type: "Polygon" | "MultiPolygon"; coordinates: unknown };
    }
  | { valid: false; message: string } {
  const trimmed = rawJson.trim();
  if (!trimmed) {
    return {
      valid: false,
      message: "GeoJSON Polygon or MultiPolygon boundary is required.",
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return {
      valid: false,
      message: "Boundary must be valid JSON.",
    };
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return {
      valid: false,
      message: "Boundary JSON must be a GeoJSON geometry object.",
    };
  }

  const obj = parsed as { type?: unknown; coordinates?: unknown };
  if (obj.type === "Polygon") {
    if (!isValidPolygonCoords(obj.coordinates)) {
      return {
        valid: false,
        message:
          "Invalid Polygon coordinates. Use closed rings in [longitude, latitude] order.",
      };
    }
    return {
      valid: true,
      boundary: { type: "Polygon", coordinates: obj.coordinates },
    };
  }

  if (obj.type === "MultiPolygon") {
    if (
      !Array.isArray(obj.coordinates) ||
      obj.coordinates.length === 0 ||
      !obj.coordinates.every(isValidPolygonCoords)
    ) {
      return {
        valid: false,
        message:
          "Invalid MultiPolygon coordinates. Use closed rings in [longitude, latitude] order.",
      };
    }
    return {
      valid: true,
      boundary: { type: "MultiPolygon", coordinates: obj.coordinates },
    };
  }

  return {
    valid: false,
    message: 'GeoJSON "type" must be "Polygon" or "MultiPolygon".',
  };
}
