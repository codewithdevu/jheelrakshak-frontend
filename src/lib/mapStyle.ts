import type { StyleSpecification } from "maplibre-gl";
import {
  ESRI_ATTRIBUTION,
  ESRI_LABELS_URL,
  ESRI_MAX_ZOOM,
  ESRI_SATELLITE_URL,
  OSM_ATTRIBUTION,
  OSM_MAX_ZOOM,
  OSM_TILE_URL,
} from "./mapTiles.ts";

export type MapLayerMode = "map" | "satellite";
export type MapProviderKind = "maptiler" | "osm" | "esri";

export const UDAIPUR_DEFAULT_CENTER: [number, number] = [24.5854, 73.681]; // [lat, lng] centered on Fateh Sagar & Pichola

/** Complaint status marker colors aligned to Lakeglass spec */
export const LAKEGLASS_COMPLAINT_STATUS_COLORS: Record<string, string> = {
  pending: "#D97706", // Open: orange
  in_progress: "#123C3A", // In Progress: deep teal
  resolved: "#187C68", // Resolved: emerald
};

export const OFFICER_PRIORITY_MARKER_COLORS: Record<string, string> = {
  critical: "#991B1B",
  high: "#B91C1C",
  medium: "#D97706",
  low: "#187C68",
};

export function getMapTilerKey(rawKey?: string | null): string | null {
  const candidate = (rawKey ?? process.env.NEXT_PUBLIC_MAPTILER_KEY ?? "").trim();
  if (!candidate || candidate === "your-maptiler-api-key") {
    return null;
  }
  return candidate;
}

export function buildMapTilerStreetsStyleUrl(key: string): string {
  return `https://api.maptiler.com/maps/streets-v2/style.json?key=${encodeURIComponent(key)}`;
}

export function buildMapTilerSatelliteStyleUrl(key: string): string {
  return `https://api.maptiler.com/maps/hybrid/style.json?key=${encodeURIComponent(key)}`;
}

export function buildOsmRasterStyle(): StyleSpecification {
  return {
    version: 8,
    name: "JheelRakshak OSM Fallback",
    sources: {
      "osm-raster": {
        type: "raster",
        tiles: [OSM_TILE_URL],
        tileSize: 256,
        maxzoom: OSM_MAX_ZOOM,
        attribution: OSM_ATTRIBUTION,
      },
    },
    layers: [
      {
        id: "osm-background",
        type: "background",
        paint: {
          "background-color": "#EBF2EF",
        },
      },
      {
        id: "osm-raster-layer",
        type: "raster",
        source: "osm-raster",
        minzoom: 0,
        maxzoom: 22,
      },
    ],
  };
}

export function buildEsriSatelliteStyle(): StyleSpecification {
  return {
    version: 8,
    name: "JheelRakshak Esri Satellite",
    sources: {
      "esri-imagery": {
        type: "raster",
        tiles: [ESRI_SATELLITE_URL],
        tileSize: 256,
        maxzoom: ESRI_MAX_ZOOM,
        attribution: ESRI_ATTRIBUTION,
      },
      "esri-labels": {
        type: "raster",
        tiles: [ESRI_LABELS_URL],
        tileSize: 256,
        maxzoom: ESRI_MAX_ZOOM,
      },
    },
    layers: [
      {
        id: "satellite-background",
        type: "background",
        paint: {
          "background-color": "#0F2928",
        },
      },
      {
        id: "esri-imagery-layer",
        type: "raster",
        source: "esri-imagery",
        minzoom: 0,
        maxzoom: 22,
      },
      {
        id: "esri-labels-layer",
        type: "raster",
        source: "esri-labels",
        minzoom: 0,
        maxzoom: 22,
        paint: {
          "raster-opacity": 0.85,
        },
      },
    ],
  };
}

export interface ResolvedMapStyle {
  style: string | StyleSpecification;
  provider: MapProviderKind;
  isVector: boolean;
  usingFallback: boolean;
}

export function resolveMapStyle(
  layer: MapLayerMode,
  options: { maptilerKey?: string | null; disableMapTiler?: boolean } = {}
): ResolvedMapStyle {
  const key = options.disableMapTiler ? null : getMapTilerKey(options.maptilerKey);

  if (key) {
    return {
      style:
        layer === "satellite"
          ? buildMapTilerSatelliteStyleUrl(key)
          : buildMapTilerStreetsStyleUrl(key),
      provider: "maptiler",
      isVector: true,
      usingFallback: false,
    };
  }

  if (layer === "satellite") {
    return {
      style: buildEsriSatelliteStyle(),
      provider: "esri",
      isVector: false,
      usingFallback: false,
    };
  }

  return {
    style: buildOsmRasterStyle(),
    provider: "osm",
    isVector: false,
    usingFallback: Boolean(options.disableMapTiler),
  };
}

export interface MapComplaintPoint {
  id: string;
  complaintId: string;
  category: string;
  status: string;
  priority: string;
  createdAt: string;
  lat: number;
  lng: number;
  wardName?: string | null;
}

export interface ComplaintPointProperties {
  id: string;
  complaintId: string;
  category: string;
  status: string;
  priority: string;
  createdAt: string;
  wardName: string;
  color: string;
  borderColor: string;
}

export function isValidLngLat(lng: unknown, lat: unknown): boolean {
  return (
    typeof lng === "number" &&
    typeof lat === "number" &&
    Number.isFinite(lng) &&
    Number.isFinite(lat) &&
    lng >= -180 &&
    lng <= 180 &&
    lat >= -90 &&
    lat <= 90
  );
}

export function buildComplaintsGeoJson(
  items: MapComplaintPoint[],
  colorMode: "status" | "priority" = "status"
): GeoJSON.FeatureCollection<GeoJSON.Point, ComplaintPointProperties> {
  const features: Array<GeoJSON.Feature<GeoJSON.Point, ComplaintPointProperties>> = [];

  for (const item of items) {
    if (!isValidLngLat(item.lng, item.lat)) continue;
    const color =
      colorMode === "priority"
        ? OFFICER_PRIORITY_MARKER_COLORS[item.priority] || "#187C68"
        : LAKEGLASS_COMPLAINT_STATUS_COLORS[item.status] || "#123C3A";
    const borderColor =
      colorMode === "status" && item.status === "resolved"
        ? "#8DDDD0"
        : "#FFFFFF";

    features.push({
      type: "Feature",
      geometry: {
        type: "Point",
        coordinates: [item.lng, item.lat],
      },
      properties: {
        id: item.id,
        complaintId: item.complaintId,
        category: item.category,
        status: item.status,
        priority: item.priority,
        createdAt: item.createdAt,
        wardName: item.wardName ?? "",
        color,
        borderColor,
      },
    });
  }

  return {
    type: "FeatureCollection",
    features,
  };
}

export interface MapWardBoundary {
  id: string;
  name: string;
  code: string;
  isDemo?: boolean;
  officerName?: string | null;
  boundary: {
    type: "Polygon" | "MultiPolygon";
    coordinates: unknown;
  };
}

export interface WardBoundaryProperties {
  id: string;
  name: string;
  code: string;
  isDemo: boolean;
  officerName: string;
}

function isValidLinearRing(ring: unknown): ring is number[][] {
  if (!Array.isArray(ring) || ring.length < 4) return false;
  return ring.every(
    (pt) => Array.isArray(pt) && pt.length >= 2 && isValidLngLat(pt[0], pt[1])
  );
}

function isValidWardGeometry(
  geometry: MapWardBoundary["boundary"] | null | undefined
): geometry is GeoJSON.Polygon | GeoJSON.MultiPolygon {
  if (!geometry || !Array.isArray(geometry.coordinates)) return false;
  if (geometry.type === "Polygon") {
    return (
      geometry.coordinates.length > 0 &&
      geometry.coordinates.every(isValidLinearRing)
    );
  }
  if (geometry.type === "MultiPolygon") {
    return (
      geometry.coordinates.length > 0 &&
      geometry.coordinates.every(
        (poly) => Array.isArray(poly) && poly.length > 0 && poly.every(isValidLinearRing)
      )
    );
  }
  return false;
}

export function buildWardsGeoJson(
  wards: MapWardBoundary[]
): GeoJSON.FeatureCollection<
  GeoJSON.Polygon | GeoJSON.MultiPolygon,
  WardBoundaryProperties
> {
  const features: Array<
    GeoJSON.Feature<
      GeoJSON.Polygon | GeoJSON.MultiPolygon,
      WardBoundaryProperties
    >
  > = [];

  for (const ward of wards) {
    if (!isValidWardGeometry(ward.boundary)) continue;
    features.push({
      type: "Feature",
      geometry: ward.boundary,
      properties: {
        id: ward.id,
        name: ward.name,
        code: ward.code,
        isDemo: Boolean(ward.isDemo),
        officerName: ward.officerName ?? "",
      },
    });
  }

  return {
    type: "FeatureCollection",
    features,
  };
}

export function buildAccuracyCircleGeoJson(
  lat: number,
  lng: number,
  radiusMeters: number,
  steps = 48
): GeoJSON.FeatureCollection<GeoJSON.Polygon> {
  if (!isValidLngLat(lng, lat) || !Number.isFinite(radiusMeters) || radiusMeters <= 0) {
    return { type: "FeatureCollection", features: [] };
  }

  const earthRadius = 6378137;
  const latRad = (lat * Math.PI) / 180;
  const lngRad = (lng * Math.PI) / 180;
  const angDist = radiusMeters / earthRadius;
  const ring: number[][] = [];

  for (let i = 0; i <= steps; i += 1) {
    const bearing = (i / steps) * 2 * Math.PI;
    const pLat = Math.asin(
      Math.sin(latRad) * Math.cos(angDist) +
        Math.cos(latRad) * Math.sin(angDist) * Math.cos(bearing)
    );
    const pLng =
      lngRad +
      Math.atan2(
        Math.sin(bearing) * Math.sin(angDist) * Math.cos(latRad),
        Math.cos(angDist) - Math.sin(latRad) * Math.sin(pLat)
      );
    ring.push([(pLng * 180) / Math.PI, (pLat * 180) / Math.PI]);
  }

  return {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        geometry: {
          type: "Polygon",
          coordinates: [ring],
        },
        properties: {},
      },
    ],
  };
}

export function computeBounds(
  points: Array<{ lat: number; lng: number }>
): [[number, number], [number, number]] | null {
  let minLng = Infinity;
  let minLat = Infinity;
  let maxLng = -Infinity;
  let maxLat = -Infinity;
  let valid = 0;

  for (const pt of points) {
    if (!isValidLngLat(pt.lng, pt.lat)) continue;
    minLng = Math.min(minLng, pt.lng);
    minLat = Math.min(minLat, pt.lat);
    maxLng = Math.max(maxLng, pt.lng);
    maxLat = Math.max(maxLat, pt.lat);
    valid += 1;
  }

  if (valid === 0) return null;
  return [
    [minLng, minLat],
    [maxLng, maxLat],
  ];
}

export function computeWardBounds(
  wards: MapWardBoundary[]
): [[number, number], [number, number]] | null {
  const geo = buildWardsGeoJson(wards);
  const points: Array<{ lat: number; lng: number }> = [];

  for (const feature of geo.features) {
    const geom = feature.geometry;
    if (geom.type === "Polygon") {
      for (const ring of geom.coordinates) {
        for (const coord of ring) {
          points.push({ lng: coord[0], lat: coord[1] });
        }
      }
    } else if (geom.type === "MultiPolygon") {
      for (const poly of geom.coordinates) {
        for (const ring of poly) {
          for (const coord of ring) {
            points.push({ lng: coord[0], lat: coord[1] });
          }
        }
      }
    }
  }

  return computeBounds(points);
}

let cachedWebGLSupport: boolean | null = null;

export function isWebGLSupported(): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return false;
  }
  if (cachedWebGLSupport !== null) {
    return cachedWebGLSupport;
  }
  try {
    const canvas = document.createElement("canvas");
    const gl = (canvas.getContext("webgl2") ||
      canvas.getContext("webgl") ||
      canvas.getContext("experimental-webgl")) as WebGLRenderingContext | null;
    const supported = Boolean(gl);
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    cachedWebGLSupport = supported;
    return supported;
  } catch {
    cachedWebGLSupport = false;
    return false;
  }
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
