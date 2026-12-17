import test from "node:test";
import assert from "node:assert/strict";
import {
  localizeAssignmentStatus,
  localizeComplaintCoordinates,
  validateManualAssignmentInputLocalized,
  validateOfficerWardAssignmentLocalized,
} from "./adminHelpers.ts";
import { getDictionary } from "./index.ts";

test("localizeAssignmentStatus and localizeComplaintCoordinates support EN and HI", () => {
  const en = getDictionary("en").admin;
  const hi = getDictionary("hi").admin;

  assert.equal(localizeAssignmentStatus("manual_review", "en"), en.assignmentStatusManualReview);
  assert.equal(localizeAssignmentStatus("assigned", "hi"), hi.assignmentStatusAssigned);
  assert.equal(localizeAssignmentStatus("unassigned", "hi"), hi.assignmentStatusUnassigned);

  assert.equal(localizeComplaintCoordinates(null, "en"), en.coordsUnavailable);
  assert.equal(localizeComplaintCoordinates(undefined, "hi"), hi.coordsUnavailable);
  assert.equal(
    localizeComplaintCoordinates({ coordinates: [73.6812, 24.5987] }, "hi"),
    "24.5987, 73.6812"
  );
});

test("validateOfficerWardAssignmentLocalized translates validation rejections cleanly", () => {
  const hi = getDictionary("hi").admin;

  const inactiveOfficerRes = validateOfficerWardAssignmentLocalized(
    {
      officer: { _id: "off-1", isActive: false },
      wardId: "ward-1",
      wards: [
        {
          _id: "ward-1",
          name: "Pichola",
          code: "W1",
          isActive: true,
          isDemo: false,
          boundary: { type: "Polygon", coordinates: [] },
        },
      ],
    },
    "hi"
  );

  assert.equal(inactiveOfficerRes.valid, false);
  if (!inactiveOfficerRes.valid) {
    assert.equal(inactiveOfficerRes.message, hi.errInactiveOfficerWard);
  }
});

test("validateManualAssignmentInputLocalized rejects invalid ward/officer states in EN and HI", () => {
  const hi = getDictionary("hi").admin;
  const en = getDictionary("en").admin;

  const baseComplaint = {
    _id: "cmp-1",
    status: "pending" as const,
    assignmentStatus: "manual_review" as const,
    requiresManualAssignment: true,
  };

  const missingWardHi = validateManualAssignmentInputLocalized(
    {
      complaint: baseComplaint,
      wardId: "",
      officerId: "",
      wards: [],
      officers: [],
    },
    "hi"
  );
  assert.equal(missingWardHi.valid, false);
  if (!missingWardHi.valid) {
    assert.equal(missingWardHi.message, hi.errSelectActiveWard);
  }

  const mismatchEn = validateManualAssignmentInputLocalized(
    {
      complaint: baseComplaint,
      wardId: "w1",
      officerId: "o1",
      wards: [
        {
          _id: "w1",
          name: "Ward 1",
          code: "W1",
          isActive: true,
          isDemo: false,
          boundary: { type: "Polygon", coordinates: [] },
        },
      ],
      officers: [
        {
          _id: "o1",
          name: "Officer 1",
          email: "o1@example.com",
          isActive: true,
          assignedWard: { _id: "w2", name: "Ward 2", code: "W2" },
          createdAt: "2026-12-17T00:00:00.000Z",
        },
      ],
    },
    "en"
  );
  assert.equal(mismatchEn.valid, false);
  if (!mismatchEn.valid) {
    assert.equal(mismatchEn.message, en.errOfficerNotInWard);
  }
});
