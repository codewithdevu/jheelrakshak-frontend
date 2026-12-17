import test from "node:test";
import assert from "node:assert/strict";
import {
  filterCitizenComplaints,
  localizeGeolocationError,
  localizeTimelineEntry,
} from "./citizenHelpers.ts";
import { getDictionary } from "./index.ts";
import type { Complaint } from "../../types/complaint.ts";

test("localizeTimelineEntry translates steps and preserves dynamic ward/officer metadata", () => {
  const baseEntry = {
    step: "ward_lookup",
    label: "Zone & Ward Routing",
    summary: "fallback",
    status: "success" as const,
    timestamp: "2026-12-17T00:00:00.000Z",
  };

  const enDemo = localizeTimelineEntry(
    baseEntry,
    { wardName: "Pichola Zone", isDemoZone: true },
    "en"
  );
  assert.equal(enDemo.label, "Zone & Ward Routing");
  assert.match(enDemo.summary, /Pichola Zone/);

  const hiDemo = localizeTimelineEntry(
    baseEntry,
    { wardName: "Pichola Zone", isDemoZone: true },
    "hi"
  );
  assert.equal(
    hiDemo.label,
    getDictionary("hi").citizen.timelineWardLookupLabel
  );
  assert.match(hiDemo.summary, /Pichola Zone/);

  const hiPriority = localizeTimelineEntry(
    { ...baseEntry, step: "priority_calculation" },
    { priority: "high" },
    "hi"
  );
  assert.match(hiPriority.summary, /उच्च/);

  const enOfficer = localizeTimelineEntry(
    { ...baseEntry, step: "officer_assignment" },
    { assignedOfficerName: "Officer Meera" },
    "en"
  );
  assert.match(enOfficer.summary, /Officer Meera/);

  const hiManual = localizeTimelineEntry(
    { ...baseEntry, step: "manual_assignment" },
    { assignedOfficerName: "Officer Meera", wardName: "Fateh Sagar" },
    "hi"
  );
  assert.match(hiManual.summary, /Officer Meera \(Fateh Sagar\)/);
});

test("localizeGeolocationError maps browser codes cleanly for EN and HI", () => {
  const en = getDictionary("en");
  const hi = getDictionary("hi");

  assert.equal(localizeGeolocationError(1, en), en.citizen.gpsDeniedError);
  assert.equal(localizeGeolocationError(2, hi), hi.citizen.gpsUnavailableError);
  assert.equal(localizeGeolocationError(3, en), en.citizen.gpsTimeoutError);
  assert.equal(localizeGeolocationError(undefined, hi), hi.citizen.gpsGenericError);
});

test("filterCitizenComplaints filters statuses cleanly without altering records", () => {
  const makeComplaint = (
    id: string,
    status: Complaint["status"]
  ): Complaint => ({
    _id: id,
    complaintId: `JR-${id}`,
    citizenId: "cit-1",
    category: "Water Pollution",
    description: "Test lake shoreline waste complaint",
    beforeImage: "https://example.com/a.jpg",
    beforeImagePublicId: "pub-a",
    location: { type: "Point", coordinates: [73.68, 24.57] },
    status,
    priority: "medium",
    statusHistory: [],
    createdAt: "2026-12-17T00:00:00.000Z",
    updatedAt: "2026-12-17T00:00:00.000Z",
  });

  const items = [
    makeComplaint("1", "pending"),
    makeComplaint("2", "in_progress"),
    makeComplaint("3", "resolved"),
  ];

  assert.equal(filterCitizenComplaints(items, "all").length, 3);
  assert.deepEqual(
    filterCitizenComplaints(items, "pending").map((c) => c._id),
    ["1"]
  );
  assert.deepEqual(
    filterCitizenComplaints(items, "in_progress").map((c) => c._id),
    ["2"]
  );
  assert.deepEqual(
    filterCitizenComplaints(items, "resolved").map((c) => c._id),
    ["3"]
  );
});
