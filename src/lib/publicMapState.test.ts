import test from "node:test";
import assert from "node:assert/strict";
import {
  GEOGRAPHIC_DISCLAIMER,
  PUBLIC_STATUS_COLORS,
  PUBLIC_STATUS_LEGEND,
  formatPublicReportCount,
  resolvePublicMapViewState,
} from "./publicMapState.ts";

test("1. Zero complaints resolves to empty state with expected copy and 0 reports count", () => {
  const state = resolvePublicMapViewState({
    loading: false,
    error: null,
    count: 0,
    hasActiveFilters: false,
  });

  assert.deepEqual(state, {
    status: "empty",
    countLabel: "0 reports",
    title: "No public complaints found.",
    description: "There are currently no reports matching these filters.",
    hasActiveFilters: false,
  });
});

test("2. Non-empty complaints resolves to ready state with singular/plural count", () => {
  assert.equal(formatPublicReportCount(1), "1 report");
  assert.equal(formatPublicReportCount(3), "3 reports");

  const state = resolvePublicMapViewState({
    loading: false,
    error: null,
    count: 2,
    hasActiveFilters: false,
  });

  assert.deepEqual(state, {
    status: "ready",
    countLabel: "2 reports",
  });
});

test("3. Zero results after applying filters sets hasActiveFilters while preserving empty copy", () => {
  const state = resolvePublicMapViewState({
    loading: false,
    error: null,
    count: 0,
    hasActiveFilters: true,
  });

  assert.deepEqual(state, {
    status: "empty",
    countLabel: "0 reports",
    title: "No public complaints found.",
    description: "There are currently no reports matching these filters.",
    hasActiveFilters: true,
  });
});

test("4. Loading and error states remain strictly distinct from empty state", () => {
  const loadingState = resolvePublicMapViewState({
    loading: true,
    error: null,
    count: 0,
    hasActiveFilters: false,
  });
  assert.deepEqual(loadingState, {
    status: "loading",
    countLabel: "Loading reports...",
  });

  const errorState = resolvePublicMapViewState({
    loading: false,
    error: "Service unavailable",
    count: 0,
    hasActiveFilters: false,
  });
  assert.deepEqual(errorState, {
    status: "error",
    message: "Service unavailable",
    countLabel: "Unavailable",
  });
});

test("5. Status legend reuses exact marker colors and disclaimer text is preserved", () => {
  assert.deepEqual(PUBLIC_STATUS_COLORS, {
    pending: "#D97706",
    in_progress: "#237C70",
    resolved: "#059669",
  });
  assert.deepEqual(
    PUBLIC_STATUS_LEGEND.map((entry) => [entry.label, entry.color]),
    [
      ["Pending", "#D97706"],
      ["In Progress", "#237C70"],
      ["Resolved", "#059669"],
    ]
  );
  assert.equal(
    GEOGRAPHIC_DISCLAIMER,
    "Prototype demonstration zones are illustrative and are not official Udaipur municipal ward boundaries. Official ward GIS data is pending integration."
  );
});
