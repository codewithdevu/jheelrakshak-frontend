import test from "node:test";
import assert from "node:assert/strict";
import {
  formatLocalizedDistance,
  getLocalizedWeekdays,
  localizeApiError,
  localizeLakeName,
  localizeManualReviewReason,
  localizeNotificationText,
  localizeStatusHistoryNote,
} from "./dynamicHelpers.ts";

test("1. localizeLakeName, formatLocalizedDistance, and getLocalizedWeekdays support EN & HI", () => {
  assert.equal(localizeLakeName("en", "all"), "All Lakes");
  assert.equal(localizeLakeName("hi", "all"), "सभी झीलें");
  assert.equal(localizeLakeName("en", "pichola"), "Lake Pichola");
  assert.equal(localizeLakeName("hi", "pichola"), "पिछोला झील");
  assert.equal(localizeLakeName("hi", "fateh-sagar"), "फ़तेह सागर");
  assert.equal(localizeLakeName("hi", "swaroop-sagar"), "स्वरूप सागर");
  assert.equal(localizeLakeName("hi", "udai-sagar"), "उदय सागर");

  assert.equal(formatLocalizedDistance("en", 450), "450 m");
  assert.equal(formatLocalizedDistance("hi", 450), "450 मी");
  assert.equal(formatLocalizedDistance("en", 2400), "2.4 km");
  assert.equal(formatLocalizedDistance("hi", 2400), "2.4 किमी");

  assert.deepEqual(getLocalizedWeekdays("en"), [
    "Mon",
    "Tue",
    "Wed",
    "Thu",
    "Fri",
    "Sat",
    "Sun",
  ]);
  assert.deepEqual(getLocalizedWeekdays("hi"), [
    "सोम",
    "मंगल",
    "बुध",
    "गुरु",
    "शुक्र",
    "शनि",
    "रवि",
  ]);
});

test("2. localizeManualReviewReason translates all backend routing reasons into Hindi", () => {
  const inactive =
    "All configured database wards are currently inactive; awaiting administrative review";
  assert.match(localizeManualReviewReason("hi", inactive), /[\u0900-\u097F]/);

  const outside = "Coordinates fall outside all configured ward polygons";
  assert.match(localizeManualReviewReason("hi", outside), /[\u0900-\u097F]/);

  const demoFallback =
    "Matched illustrative demonstration zone fallback (Fateh Sagar Zone); no official municipal ward or assigned officer configured";
  const demoHi = localizeManualReviewReason("hi", demoFallback);
  assert.match(demoHi, /Fateh Sagar Zone/);
  assert.match(demoHi, /[\u0900-\u097F]/);

  const noOfficer = "Ward Chinpola Ward has no assigned officer";
  const noOfficerHi = localizeManualReviewReason("hi", noOfficer);
  assert.match(noOfficerHi, /Chinpola Ward/);
  assert.match(noOfficerHi, /[\u0900-\u097F]/);

  const deactivated =
    "Assigned officer for demonstration zone Test Zone is deactivated";
  const deactivatedHi = localizeManualReviewReason("hi", deactivated);
  assert.match(deactivatedHi, /Test Zone/);
  assert.match(deactivatedHi, /[\u0900-\u097F]/);

  // Unknown backend string falls back to localized default in Hindi mode
  const unknownHi = localizeManualReviewReason("hi", "Some unexpected reason");
  assert.match(unknownHi, /[\u0900-\u097F]/);
  assert.equal(
    localizeManualReviewReason("en", "Some unexpected reason"),
    "Some unexpected reason"
  );
});

test("3. localizeNotificationText translates real backend notification templates", () => {
  const manualOfficer = localizeNotificationText("hi", {
    title: "New HIGH Priority Assignment",
    message:
      "Complaint JR-2026-001 (Garbage Dumping) has been manually assigned to you in Chinpola Ward.",
  });
  assert.match(manualOfficer.title, /उच्च/);
  assert.match(manualOfficer.message, /JR-2026-001/);
  assert.match(manualOfficer.message, /कचरा डालना/);
  assert.match(manualOfficer.message, /Chinpola Ward/);

  const citizenAssigned = localizeNotificationText("hi", {
    title: "Complaint Assigned to Officer",
    message:
      "Your complaint JR-2026-001 has been assigned to Officer Demo Officer (Chinpola Ward).",
  });
  assert.match(citizenAssigned.title, /अधिकारी/);
  assert.match(citizenAssigned.message, /Demo Officer/);

  const resolved = localizeNotificationText("hi", {
    title: "Complaint Resolved",
    message:
      "Your complaint JR-2026-001 has been resolved with cleanup evidence.",
  });
  assert.match(resolved.title, /समाधान हो गया/);
  assert.match(resolved.message, /JR-2026-001/);

  const review = localizeNotificationText("hi", {
    title: "Manual Review Required",
    message:
      "Manual review required for JR-2026-002: Coordinates fall outside all configured ward polygons",
  });
  assert.match(review.title, /मैनुअल समीक्षा/);
  assert.match(review.message, /JR-2026-002/);
  assert.doesNotMatch(review.message, /Coordinates fall outside/);
});

test("4. localizeStatusHistoryNote translates system notes while preserving custom notes", () => {
  assert.match(
    localizeStatusHistoryNote("hi", "Complaint submitted by citizen"),
    /नागरिक/
  );
  assert.match(
    localizeStatusHistoryNote("hi", "Officer started work on complaint"),
    /अधिकारी/
  );
  assert.equal(
    localizeStatusHistoryNote("hi", "Cleaned 4 bags near north ghat"),
    "Cleaned 4 bags near north ghat"
  );
});

test("5. localizeApiError never exposes raw English error blobs in Hindi mode", () => {
  assert.match(
    localizeApiError("hi", new Error("Network error during upload")),
    /नेटवर्क त्रुटि/
  );
  assert.match(
    localizeApiError("hi", new Error("Request failed (503)")),
    /503/
  );
  assert.match(
    localizeApiError("hi", new Error("Failed to load notifications")),
    /सूचनाएँ लोड/
  );
  assert.match(
    localizeApiError("hi", new Error("Unable to verify authentication session")),
    /लॉगिन सेशन/
  );
  const withStatus = Object.assign(new Error("Unknown server text"), {
    status: 429,
  });
  assert.match(localizeApiError("hi", withStatus), /बहुत अधिक अनुरोध/);

  const unknownHi = localizeApiError(
    "hi",
    new Error("Unexpected English backend error"),
    "कस्टम फ़ॉलबैक"
  );
  assert.equal(unknownHi, "कस्टम फ़ॉलबैक");

  // English mode preserves descriptive backend messages
  assert.equal(
    localizeApiError("en", new Error("Specific detail"), "Fallback"),
    "Specific detail"
  );
});
