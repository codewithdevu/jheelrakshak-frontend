import test from "node:test";
import assert from "node:assert/strict";
import {
  buildSafeProcessingTimeline,
  resolveCitizenComplaintStatus,
} from "./complaintStatus.ts";
import type { Complaint } from "../types/complaint.ts";

function makeComplaint(overrides: Partial<Complaint> = {}): Complaint {
  return {
    _id: "6b0000000000000000000001",
    complaintId: "JR-20261215-TEST0001",
    citizenId: "cit-1",
    category: "Garbage Dumping",
    description: "Plastic and household waste near lake shoreline.",
    beforeImage: "https://res.cloudinary.com/demo/image/upload/before.jpg",
    beforeImagePublicId: "jheelrakshak/test/before",
    location: { type: "Point", coordinates: [73.68, 24.598] },
    status: "pending",
    priority: "medium",
    wardId: null,
    assignedOfficer: null,
    assignmentStatus: "unassigned",
    processingStatus: "queued",
    requiresManualAssignment: false,
    manualReviewReason: null,
    isDemoWardFallback: false,
    isDemoZone: false,
    statusHistory: [],
    createdAt: "2026-12-15T00:00:00.000Z",
    updatedAt: "2026-12-15T00:00:00.000Z",
    ...overrides,
  };
}

test("1. Resolves queued, processing, manual_review, assigned, and resolved states accurately", () => {
  const queued = resolveCitizenComplaintStatus(makeComplaint());
  assert.equal(queued.stage, "queued");
  assert.equal(queued.label, "Waiting for background processing");

  const processing = resolveCitizenComplaintStatus(
    makeComplaint({ processingStatus: "processing" })
  );
  assert.equal(processing.stage, "processing");
  assert.equal(
    processing.label,
    "Finding the relevant demonstration zone / ward"
  );

  const manualReview = resolveCitizenComplaintStatus(
    makeComplaint({
      processingStatus: "completed",
      assignmentStatus: "manual_review",
      requiresManualAssignment: true,
      manualReviewReason: "Coordinates fall outside all configured ward polygons",
    })
  );
  assert.equal(manualReview.stage, "manual_review");
  assert.equal(manualReview.label, "Awaiting administrative review");
  assert.equal(
    manualReview.manualReviewReason,
    "Coordinates fall outside all configured ward polygons"
  );

  const assigned = resolveCitizenComplaintStatus(
    makeComplaint({
      processingStatus: "completed",
      assignmentStatus: "assigned",
      assignedOfficer: "officer-123",
      wardId: "ward-123",
    })
  );
  assert.equal(assigned.stage, "assigned");
  assert.equal(assigned.label, "Assigned to ward officer");

  const resolved = resolveCitizenComplaintStatus(
    makeComplaint({
      status: "resolved",
      processingStatus: "completed",
      assignmentStatus: "assigned",
      assignedOfficer: "officer-123",
    })
  );
  assert.equal(resolved.stage, "resolved");
  assert.equal(resolved.label, "Resolved");
});

test("2. Never shows Assigned to ward officer when assignedOfficer is missing", () => {
  const inconsistent = resolveCitizenComplaintStatus(
    makeComplaint({
      assignmentStatus: "assigned",
      assignedOfficer: null,
      processingStatus: "completed",
    })
  );
  assert.notEqual(inconsistent.stage, "assigned");
  assert.equal(inconsistent.stage, "manual_review");
  assert.equal(inconsistent.label, "Awaiting administrative review");

  const emptyOfficerId = resolveCitizenComplaintStatus(
    makeComplaint({
      assignmentStatus: "assigned",
      assignedOfficer: "",
      processingStatus: "queued",
    })
  );
  assert.notEqual(emptyOfficerId.stage, "assigned");
  assert.equal(emptyOfficerId.label.includes("Assigned to ward officer"), false);
});

test("3. Identifies demo routing strictly from structured booleans, never from ward names", () => {
  const officialNamedDemo = resolveCitizenComplaintStatus(
    makeComplaint({
      wardName: "Demo Chowk Municipal Ward",
      isDemoWardFallback: false,
      isDemoZone: false,
      assignmentStatus: "assigned",
      assignedOfficer: "off-1",
    })
  );
  assert.equal(officialNamedDemo.isDemoRouting, false);

  const fallbackComplaint = resolveCitizenComplaintStatus(
    makeComplaint({
      wardName: "Pichola Official Name",
      isDemoWardFallback: true,
      isDemoZone: true,
      assignmentStatus: "manual_review",
      processingStatus: "completed",
    })
  );
  assert.equal(fallbackComplaint.isDemoRouting, true);
  assert.equal(fallbackComplaint.stage, "manual_review");

  const demoZoneDb = resolveCitizenComplaintStatus(
    makeComplaint({
      isDemoWardFallback: false,
      isDemoZone: true,
      assignmentStatus: "assigned",
      assignedOfficer: "off-2",
    })
  );
  assert.equal(demoZoneDb.isDemoRouting, true);

  const reassignedToOfficial = resolveCitizenComplaintStatus(
    makeComplaint({
      wardName: "Fateh Sagar Zone",
      isDemoWardFallback: true,
      isDemoZone: false,
      assignmentStatus: "assigned",
      assignedOfficer: "off-3",
      manualReviewReason:
        "Matched illustrative demonstration zone fallback (Fateh Sagar Demo Ward); no official municipal ward or assigned officer configured",
      processingStatus: "completed",
    })
  );
  assert.equal(reassignedToOfficial.stage, "assigned");
  assert.equal(reassignedToOfficial.isDemoRouting, false);
  assert.equal(reassignedToOfficial.manualReviewReason, null);

  const resolvedAfterFallback = resolveCitizenComplaintStatus(
    makeComplaint({
      status: "resolved",
      wardName: "Fateh Sagar Zone",
      isDemoWardFallback: true,
      isDemoZone: false,
      assignmentStatus: "assigned",
      assignedOfficer: "off-3",
      manualReviewReason:
        "Matched illustrative demonstration zone fallback (Fateh Sagar Demo Ward); no official municipal ward or assigned officer configured",
      processingStatus: "completed",
    })
  );
  assert.equal(resolvedAfterFallback.stage, "resolved");
  assert.equal(resolvedAfterFallback.isDemoRouting, false);
  assert.equal(resolvedAfterFallback.manualReviewReason, null);
});

test("4. buildSafeProcessingTimeline sanitizes internal IDs, worker errors, and internal crash steps", () => {
  const timelineCitizen = buildSafeProcessingTimeline(
    {
      wardName: "Fateh Sagar Test Ward",
      isDemoZone: true,
      isDemoWardFallback: false,
      priority: "high",
      assignedOfficerName: "Officer Ananya",
      processingHistory: [
        {
          step: "stale_recovery",
          status: "skipped",
          message: "Reset stale processing job after worker timeout/crash",
          timestamp: "2026-12-16T00:00:00.000Z",
        },
        {
          step: "ward_lookup",
          status: "success",
          message: "Internal ward lookup raw message",
          timestamp: "2026-12-16T00:01:00.000Z",
        },
        {
          step: "priority_calculation",
          status: "success",
          message: "high: internal reason",
          timestamp: "2026-12-16T00:02:00.000Z",
        },
        {
          step: "manual_assignment",
          status: "success",
          message: "Manually assigned by admin 6b21830b65abed7f05b8dd3f to ward",
          timestamp: "2026-12-16T00:03:00.000Z",
        },
        {
          step: "worker_execution",
          status: "failed",
          message: "MongoServerError: E11000 internal stack detail",
          timestamp: "2026-12-16T00:04:00.000Z",
        },
      ],
    },
    "citizen"
  );

  // stale_recovery hidden from citizen view
  assert.equal(timelineCitizen.some((e) => e.step === "stale_recovery"), false);
  const serialized = JSON.stringify(timelineCitizen);
  assert.equal(serialized.includes("6b21830b65abed7f05b8dd3f"), false);
  assert.equal(serialized.includes("MongoServerError"), false);
  assert.equal(serialized.includes("worker timeout/crash"), false);
  assert.equal(timelineCitizen[0].label, "Zone & Ward Routing");
  assert.equal(timelineCitizen[0].summary, "Matched demonstration zone Fateh Sagar Test Ward");
  assert.equal(timelineCitizen[2].label, "Administrative Assignment");
  assert.equal(
    timelineCitizen[2].summary,
    "Assigned by administrator to Officer Ananya (Fateh Sagar Test Ward)"
  );
  assert.equal(
    timelineCitizen[3].summary,
    "Automated processing paused; routed for manual review"
  );

  // Officer view includes stale_recovery safely without crash stack text
  const timelineOfficer = buildSafeProcessingTimeline(
    {
      processingHistory: [
        {
          step: "stale_recovery",
          status: "skipped",
          message: "Reset stale processing job after worker timeout/crash",
          timestamp: "2026-12-16T00:00:00.000Z",
        },
      ],
    },
    "officer"
  );
  assert.equal(timelineOfficer.length, 1);
  assert.equal(timelineOfficer[0].summary, "Automated processing resumed cleanly");
});
