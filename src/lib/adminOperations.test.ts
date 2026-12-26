import test from "node:test";
import assert from "node:assert/strict";
import {
  filterActiveOfficers,
  filterActiveWards,
  formatAssignmentStatusLabel,
  formatComplaintCoordinates,
  getActiveOfficersForWard,
  getInitialManualSelection,
  parseWardBoundaryJson,
  resolveManualReviewViewState,
  validateManualAssignmentInput,
  validateOfficerWardAssignment,
} from "./adminOperations.ts";
import type { AdminOfficer, AdminWard } from "./api.ts";
import type { Complaint } from "../types/complaint.ts";

const WARD_ACTIVE_1: AdminWard = {
  _id: "ward-1",
  name: "Fateh Sagar North",
  code: "FS-01",
  isActive: true,
  isDemo: false,
  assignedOfficer: { _id: "off-1", name: "Officer Asha", email: "asha@example.com", isActive: true },
  boundary: { type: "Polygon", coordinates: [] },
};

const WARD_ACTIVE_2: AdminWard = {
  _id: "ward-2",
  name: "Pichola East",
  code: "PE-02",
  isActive: true,
  isDemo: false,
  assignedOfficer: null,
  boundary: { type: "Polygon", coordinates: [] },
};

const WARD_INACTIVE: AdminWard = {
  _id: "ward-3",
  name: "Archived Zone",
  code: "AR-03",
  isActive: false,
  isDemo: false,
  assignedOfficer: null,
  boundary: { type: "Polygon", coordinates: [] },
};

const OFFICER_ACTIVE_1: AdminOfficer = {
  _id: "off-1",
  name: "Officer Asha",
  email: "asha@example.com",
  isActive: true,
  assignedWard: { _id: "ward-1", name: "Fateh Sagar North", code: "FS-01" },
  createdAt: "2026-12-15T00:00:00.000Z",
};

const OFFICER_ACTIVE_UNASSIGNED: AdminOfficer = {
  _id: "off-2",
  name: "Officer Vikram",
  email: "vikram@example.com",
  isActive: true,
  assignedWard: null,
  createdAt: "2026-12-15T00:00:00.000Z",
};

const OFFICER_INACTIVE: AdminOfficer = {
  _id: "off-3",
  name: "Officer Inactive",
  email: "inactive@example.com",
  isActive: false,
  assignedWard: { _id: "ward-1", name: "Fateh Sagar North", code: "FS-01" },
  createdAt: "2026-12-15T00:00:00.000Z",
};

const MANUAL_COMPLAINT: Complaint = {
  _id: "comp-1",
  complaintId: "JR-20261215-0001",
  citizenId: "cit-1",
  category: "Sewage Overflow",
  description: "Overflow near promenade",
  beforeImage: "https://res.cloudinary.com/demo/image/upload/before.jpg",
  beforeImagePublicId: "before-1",
  location: { type: "Point", coordinates: [73.6812, 24.5987] },
  status: "pending",
  priority: "high",
  wardId: "ward-1",
  wardName: "Fateh Sagar North",
  wardCode: "FS-01",
  assignedOfficer: null,
  assignmentStatus: "manual_review",
  requiresManualAssignment: true,
  manualReviewReason: "Ward officer was inactive during intake",
  statusHistory: [],
  createdAt: "2026-12-15T10:00:00.000Z",
  updatedAt: "2026-12-15T10:00:00.000Z",
};

test("1. Active Ward and Officer filters exclude inactive records", () => {
  const activeWards = filterActiveWards([WARD_ACTIVE_1, WARD_ACTIVE_2, WARD_INACTIVE]);
  assert.deepEqual(activeWards.map((w) => w._id), ["ward-1", "ward-2"]);

  const activeOfficers = filterActiveOfficers([
    OFFICER_ACTIVE_1,
    OFFICER_ACTIVE_UNASSIGNED,
    OFFICER_INACTIVE,
  ]);
  assert.deepEqual(activeOfficers.map((o) => o._id), ["off-1", "off-2"]);

  const ward1Officers = getActiveOfficersForWard(
    [OFFICER_ACTIVE_1, OFFICER_ACTIVE_UNASSIGNED, OFFICER_INACTIVE],
    "ward-1"
  );
  assert.deepEqual(ward1Officers.map((o) => o._id), ["off-1"]);

  assert.deepEqual(
    getActiveOfficersForWard([OFFICER_ACTIVE_1], "ward-2"),
    []
  );
});

test("2. Officer-Ward assignment validation rejects inactive officers and inactive wards", () => {
  const wards = [WARD_ACTIVE_1, WARD_INACTIVE];

  assert.deepEqual(
    validateOfficerWardAssignment({
      officer: OFFICER_ACTIVE_UNASSIGNED,
      wardId: "ward-1",
      wards,
    }),
    { valid: true }
  );

  assert.deepEqual(
    validateOfficerWardAssignment({
      officer: OFFICER_ACTIVE_1,
      wardId: null,
      wards,
    }),
    { valid: true }
  );

  const inactiveOffRes = validateOfficerWardAssignment({
    officer: OFFICER_INACTIVE,
    wardId: "ward-1",
    wards,
  });
  assert.equal(inactiveOffRes.valid, false);

  const inactiveWardRes = validateOfficerWardAssignment({
    officer: OFFICER_ACTIVE_UNASSIGNED,
    wardId: "ward-3",
    wards,
  });
  assert.equal(inactiveWardRes.valid, false);
});

test("3. Manual Review initial selection picks active ward and matching active officer only", () => {
  const wards = [WARD_ACTIVE_1, WARD_ACTIVE_2, WARD_INACTIVE];
  const officers = [OFFICER_ACTIVE_1, OFFICER_ACTIVE_UNASSIGNED, OFFICER_INACTIVE];

  assert.deepEqual(
    getInitialManualSelection(MANUAL_COMPLAINT, wards, officers),
    { wardId: "ward-1", officerId: "off-1" }
  );

  assert.deepEqual(
    getInitialManualSelection({ wardId: "ward-3" }, wards, officers),
    { wardId: "", officerId: "" }
  );

  assert.deepEqual(
    getInitialManualSelection({ wardId: "ward-2" }, wards, officers),
    { wardId: "ward-2", officerId: "" }
  );
});

test("4. Manual assignment validation enforces matching ward/officer, active status, and duplicate prevention", () => {
  const wards = [WARD_ACTIVE_1, WARD_ACTIVE_2, WARD_INACTIVE];
  const officers = [OFFICER_ACTIVE_1, OFFICER_ACTIVE_UNASSIGNED, OFFICER_INACTIVE];

  assert.deepEqual(
    validateManualAssignmentInput({
      complaint: MANUAL_COMPLAINT,
      wardId: "ward-1",
      officerId: "off-1",
      wards,
      officers,
    }),
    { valid: true }
  );

  // Duplicate in-flight guard
  assert.equal(
    validateManualAssignmentInput({
      complaint: MANUAL_COMPLAINT,
      wardId: "ward-1",
      officerId: "off-1",
      wards,
      officers,
      inFlightIds: new Set(["comp-1"]),
    }).valid,
    false
  );

  // Officer-Ward mismatch (off-2 has no ward; off-1 belongs to ward-1 not ward-2)
  assert.equal(
    validateManualAssignmentInput({
      complaint: MANUAL_COMPLAINT,
      wardId: "ward-2",
      officerId: "off-1",
      wards,
      officers,
    }).valid,
    false
  );

  // Inactive officer rejected
  assert.equal(
    validateManualAssignmentInput({
      complaint: MANUAL_COMPLAINT,
      wardId: "ward-1",
      officerId: "off-3",
      wards,
      officers,
    }).valid,
    false
  );

  // Inactive ward rejected
  assert.equal(
    validateManualAssignmentInput({
      complaint: MANUAL_COMPLAINT,
      wardId: "ward-3",
      officerId: "off-1",
      wards,
      officers,
    }).valid,
    false
  );

  // Already assigned / resolved complaints rejected
  assert.equal(
    validateManualAssignmentInput({
      complaint: {
        ...MANUAL_COMPLAINT,
        assignmentStatus: "assigned",
        requiresManualAssignment: false,
      },
      wardId: "ward-1",
      officerId: "off-1",
      wards,
      officers,
    }).valid,
    false
  );

  assert.equal(
    validateManualAssignmentInput({
      complaint: { ...MANUAL_COMPLAINT, status: "resolved" },
      wardId: "ward-1",
      officerId: "off-1",
      wards,
      officers,
    }).valid,
    false
  );
});

test("5. Manual Review display formatters and view state resolver handle loading, error, empty, and ready", () => {
  assert.equal(
    formatComplaintCoordinates(MANUAL_COMPLAINT.location),
    "24.5987, 73.6812"
  );
  assert.equal(formatComplaintCoordinates(null), "Coordinates unavailable");
  assert.equal(formatAssignmentStatusLabel("manual_review"), "Manual Review");
  assert.equal(formatAssignmentStatusLabel("assigned"), "Assigned");
  assert.equal(formatAssignmentStatusLabel("unassigned"), "Unassigned");

  assert.equal(
    resolveManualReviewViewState({ loading: true, error: null, complaints: [] }),
    "loading"
  );
  assert.equal(
    resolveManualReviewViewState({
      loading: false,
      error: "Network error",
      complaints: [],
    }),
    "error"
  );
  assert.equal(
    resolveManualReviewViewState({ loading: false, error: null, complaints: [] }),
    "empty"
  );
  assert.equal(
    resolveManualReviewViewState({
      loading: false,
      error: null,
      complaints: [MANUAL_COMPLAINT],
    }),
    "ready"
  );
});

test("6. parseWardBoundaryJson validates official Polygon/MultiPolygon GeoJSON and rejects malformed input", () => {
  const validPoly = JSON.stringify({
    type: "Polygon",
    coordinates: [
      [
        [73.68, 24.58],
        [73.69, 24.58],
        [73.69, 24.59],
        [73.68, 24.59],
        [73.68, 24.58],
      ],
    ],
  });
  assert.equal(parseWardBoundaryJson(validPoly).valid, true);

  const validMulti = JSON.stringify({
    type: "MultiPolygon",
    coordinates: [
      [
        [
          [73.7, 24.57],
          [73.71, 24.57],
          [73.71, 24.58],
          [73.7, 24.57],
        ],
      ],
    ],
  });
  assert.equal(parseWardBoundaryJson(validMulti).valid, true);

  assert.equal(parseWardBoundaryJson("").valid, false);
  assert.equal(parseWardBoundaryJson("{bad json").valid, false);
  assert.equal(
    parseWardBoundaryJson(JSON.stringify({ type: "Point", coordinates: [73.68, 24.58] }))
      .valid,
    false
  );
  // Unclosed ring
  assert.equal(
    parseWardBoundaryJson(
      JSON.stringify({
        type: "Polygon",
        coordinates: [
          [
            [73.68, 24.58],
            [73.69, 24.58],
            [73.69, 24.59],
            [73.68, 24.59],
          ],
        ],
      })
    ).valid,
    false
  );
  // Out-of-range latitude
  assert.equal(
    parseWardBoundaryJson(
      JSON.stringify({
        type: "Polygon",
        coordinates: [
          [
            [73.68, 95],
            [73.69, 24.58],
            [73.69, 24.59],
            [73.68, 95],
          ],
        ],
      })
    ).valid,
    false
  );
});
