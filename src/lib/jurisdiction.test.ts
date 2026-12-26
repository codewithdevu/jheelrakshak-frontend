import assert from "node:assert/strict";
import test from "node:test";
import {
  COARSE_GEOLOCATION_ACCURACY_METERS,
  canSubmitReportLocation,
  formatLatLngPair,
  isCoarseGeolocationAccuracy,
  isValidCoordinatePair,
  isWithinUdaipurJurisdiction,
  resolveEffectiveManualReviewCode,
} from "./jurisdiction.ts";
import { localizeManualReviewCode } from "./i18n/dynamicHelpers.ts";

test("1. Unpinned/default location and unconfirmed location cannot submit", () => {
  assert.deepEqual(
    canSubmitReportLocation({
      latitude: null,
      longitude: null,
      locationConfirmed: false,
    }),
    { allowed: false, reason: "missing_location" }
  );

  assert.deepEqual(
    canSubmitReportLocation({
      latitude: 24.5854,
      longitude: 73.7125,
      locationConfirmed: false,
    }),
    { allowed: false, reason: "unconfirmed_location" }
  );

  assert.deepEqual(
    canSubmitReportLocation({
      latitude: 24.5854,
      longitude: 73.7125,
      locationConfirmed: true,
    }),
    { allowed: true, reason: null }
  );
});

test("2. Detects Jaipur as outside Udaipur jurisdiction while keeping submission allowed once confirmed", () => {
  assert.equal(isWithinUdaipurJurisdiction(26.9044, 75.8323), false);
  assert.equal(isWithinUdaipurJurisdiction(24.5854, 73.7125), true);
  assert.equal(isWithinUdaipurJurisdiction(24.599, 73.681), true);
  assert.equal(formatLatLngPair(26.9044, 75.8323), "26.904400, 75.832300");

  // Valid out-of-area complaints remain submittable once explicitly confirmed
  assert.deepEqual(
    canSubmitReportLocation({
      latitude: 26.9044,
      longitude: 75.8323,
      locationConfirmed: true,
    }),
    { allowed: true, reason: null }
  );

  assert.equal(isValidCoordinatePair(26.9044, 75.8323), true);
  assert.equal(isValidCoordinatePair(95, 73.7), false);
});

test("3. Coarse browser geolocation accuracy warning threshold works", () => {
  assert.equal(isCoarseGeolocationAccuracy(null), false);
  assert.equal(isCoarseGeolocationAccuracy(35), false);
  assert.equal(
    isCoarseGeolocationAccuracy(COARSE_GEOLOCATION_ACCURACY_METERS),
    false
  );
  assert.equal(
    isCoarseGeolocationAccuracy(COARSE_GEOLOCATION_ACCURACY_METERS + 1),
    true
  );
  assert.equal(isCoarseGeolocationAccuracy(12000), true);
});

test("4. resolveEffectiveManualReviewCode distinguishes missing wards, inactive wards, lookup error, and out-of-jurisdiction", () => {
  assert.equal(
    resolveEffectiveManualReviewCode({
      manualReviewCode: "no_wards_configured",
      location: { coordinates: [73.69, 24.59] },
    }),
    "no_wards_configured"
  );

  // Older complaint lacking manualReviewCode (like JR-20261226-83E04A7E stored as [lng, lat])
  assert.equal(
    resolveEffectiveManualReviewCode({
      manualReviewReason: "Coordinates fall outside all configured ward polygons",
      location: { coordinates: [75.8323, 26.9044] },
    }),
    "outside_jurisdiction"
  );

  assert.equal(
    resolveEffectiveManualReviewCode({
      manualReviewReason: "Ward geometry lookup failed; awaiting administrative review",
      location: { coordinates: [73.69, 24.59] },
    }),
    "ward_lookup_error"
  );

  assert.equal(
    resolveEffectiveManualReviewCode({
      manualReviewReason:
        "All configured database wards are currently inactive; awaiting administrative review",
      location: { coordinates: [73.69, 24.59] },
    }),
    "all_wards_inactive"
  );

  assert.equal(
    localizeManualReviewCode("en", "outside_jurisdiction"),
    "Outside Udaipur Jurisdiction"
  );
  assert.equal(
    localizeManualReviewCode("hi", "outside_jurisdiction"),
    "उदयपुर क्षेत्राधिकार से बाहर"
  );
});
