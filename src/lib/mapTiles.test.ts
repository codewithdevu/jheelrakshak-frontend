import test from "node:test";
import assert from "node:assert/strict";
import {
  ESRI_LABELS_URL,
  ESRI_MAX_ZOOM,
  ESRI_SATELLITE_URL,
  OSM_ATTRIBUTION,
  OSM_MAX_ZOOM,
  OSM_TILE_URL,
  shouldShowTileErrorBanner,
} from "./mapTiles.ts";

test("1. Default tile provider uses keyless OpenStreetMap standard URL and attribution", () => {
  assert.equal(OSM_TILE_URL, "https://tile.openstreetmap.org/{z}/{x}/{y}.png");
  assert.equal(OSM_TILE_URL.includes("cartocdn"), false);
  assert.equal(OSM_TILE_URL.includes("{s}"), false);
  assert.equal(OSM_MAX_ZOOM, 19);
  assert.ok(OSM_ATTRIBUTION.includes("OpenStreetMap"));
  assert.ok(OSM_ATTRIBUTION.includes("contributors"));
});

test("2. Satellite layer uses keyless Esri World Imagery and labels overlay", () => {
  assert.ok(ESRI_SATELLITE_URL.startsWith("https://server.arcgisonline.com/"));
  assert.ok(ESRI_LABELS_URL.startsWith("https://server.arcgisonline.com/"));
  assert.equal(ESRI_MAX_ZOOM, 19);
});

test("3. Tile error banner only shows when multiple tiles fail with zero loaded", () => {
  assert.equal(shouldShowTileErrorBanner({ failedCount: 0, loadedCount: 0 }), false);
  assert.equal(shouldShowTileErrorBanner({ failedCount: 2, loadedCount: 0 }), false);
  assert.equal(shouldShowTileErrorBanner({ failedCount: 3, loadedCount: 0 }), true);
  assert.equal(shouldShowTileErrorBanner({ failedCount: 5, loadedCount: 1 }), false);
});
