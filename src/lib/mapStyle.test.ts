import test from "node:test";
import assert from "node:assert/strict";
import {
  LAKEGLASS_COMPLAINT_STATUS_COLORS,
  buildAccuracyCircleGeoJson,
  buildComplaintsGeoJson,
  buildMapTilerSatelliteStyleUrl,
  buildMapTilerStreetsStyleUrl,
  buildWardsGeoJson,
  computeBounds,
  computeWardBounds,
  escapeHtml,
  getMapTilerKey,
  resolveMapStyle,
} from "./mapStyle.ts";

test("1. Missing or placeholder MapTiler key resolves to keyless OSM/Esri styles", () => {
  assert.equal(getMapTilerKey(""), null);
  assert.equal(getMapTilerKey("   "), null);
  assert.equal(getMapTilerKey("your-maptiler-api-key"), null);

  const street = resolveMapStyle("map", { maptilerKey: "" });
  assert.equal(street.provider, "osm");
  assert.equal(street.isVector, false);
  assert.equal(typeof street.style, "object");

  const sat = resolveMapStyle("satellite", { maptilerKey: "" });
  assert.equal(sat.provider, "esri");
  assert.equal(sat.isVector, false);
});

test("2. Valid MapTiler key selects vector streets-v2 / hybrid and disableMapTiler falls back cleanly", () => {
  const streetUrl = buildMapTilerStreetsStyleUrl("test-key-123");
  const satUrl = buildMapTilerSatelliteStyleUrl("test-key-123");
  assert.ok(streetUrl.includes("/maps/streets-v2/style.json?key=test-key-123"));
  assert.ok(satUrl.includes("/maps/hybrid/style.json?key=test-key-123"));

  const resolved = resolveMapStyle("map", { maptilerKey: "test-key-123" });
  assert.equal(resolved.provider, "maptiler");
  assert.equal(resolved.isVector, true);
  assert.equal(resolved.usingFallback, false);

  const fallback = resolveMapStyle("map", {
    maptilerKey: "test-key-123",
    disableMapTiler: true,
  });
  assert.equal(fallback.provider, "osm");
  assert.equal(fallback.usingFallback, true);
});

test("3. Complaint GeoJSON validates coordinates and applies Lakeglass status colors", () => {
  assert.equal(LAKEGLASS_COMPLAINT_STATUS_COLORS.pending, "#D97706");
  assert.equal(LAKEGLASS_COMPLAINT_STATUS_COLORS.in_progress, "#123C3A");
  assert.equal(LAKEGLASS_COMPLAINT_STATUS_COLORS.resolved, "#187C68");

  const fc = buildComplaintsGeoJson([
    {
      id: "1",
      complaintId: "JR-1",
      category: "Garbage Dumping",
      status: "pending",
      priority: "high",
      createdAt: "2026-12-20T00:00:00Z",
      lat: 24.5854,
      lng: 73.7025,
    },
    {
      id: "bad",
      complaintId: "JR-BAD",
      category: "Garbage Dumping",
      status: "pending",
      priority: "low",
      createdAt: "2026-12-20T00:00:00Z",
      lat: 999,
      lng: Number.NaN,
    },
  ]);

  assert.equal(fc.features.length, 1);
  assert.deepEqual(fc.features[0].geometry.coordinates, [73.7025, 24.5854]);
  assert.equal(fc.features[0].properties.color, "#D97706");
});

test("4. Ward GeoJSON keeps valid polygons only and rejects malformed geometry", () => {
  const fc = buildWardsGeoJson([
    {
      id: "w1",
      name: "Chinpola Ward",
      code: "TEST-CHINPOLA",
      isDemo: true,
      officerName: "Demo Officer",
      boundary: {
        type: "Polygon",
        coordinates: [
          [
            [74.72, 26.29],
            [74.74, 26.29],
            [74.74, 26.31],
            [74.72, 26.29],
          ],
        ],
      },
    },
    {
      id: "w-bad",
      name: "Bad Ward",
      code: "BAD",
      boundary: { type: "Polygon", coordinates: [[["x", "y"]]] },
    },
  ]);

  assert.equal(fc.features.length, 1);
  assert.equal(fc.features[0].properties.code, "TEST-CHINPOLA");
});

test("5. Accuracy circle polygon and bounds computation handle edge cases safely", () => {
  const circle = buildAccuracyCircleGeoJson(24.5854, 73.7025, 120, 16);
  assert.equal(circle.features.length, 1);
  assert.equal(circle.features[0].geometry.coordinates[0].length, 17);

  const empty = buildAccuracyCircleGeoJson(24.5854, 73.7025, 0);
  assert.equal(empty.features.length, 0);

  assert.equal(computeBounds([]), null);
  assert.deepEqual(
    computeBounds([
      { lat: 24.57, lng: 73.68 },
      { lat: 24.6, lng: 73.71 },
    ]),
    [
      [73.68, 24.57],
      [73.71, 24.6],
    ]
  );

  assert.equal(computeWardBounds([]), null);
  assert.deepEqual(
    computeWardBounds([
      {
        id: "w1",
        name: "Test Ward",
        code: "TW",
        boundary: {
          type: "Polygon",
          coordinates: [
            [
              [73.67, 24.58],
              [73.7, 24.58],
              [73.7, 24.61],
              [73.67, 24.58],
            ],
          ],
        },
      },
    ]),
    [
      [73.67, 24.58],
      [73.7, 24.61],
    ]
  );

  assert.equal(escapeHtml('<script>"&\''), "&lt;script&gt;&quot;&amp;&#39;");
});
