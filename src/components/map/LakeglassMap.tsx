"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { preconnect } from "react-dom";
import { useLanguage } from "@/components/LanguageProvider";
import maplibregl, {
  type GeoJSONSource,
  type Map as MapLibreMap,
  type MapLayerMouseEvent,
  type Marker as MapLibreMarker,
  type Popup as MapLibrePopup,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import {
  type MapComplaintPoint,
  type MapLayerMode,
  type MapProviderKind,
  type MapWardBoundary,
  UDAIPUR_DEFAULT_CENTER,
  buildAccuracyCircleGeoJson,
  buildComplaintsGeoJson,
  buildWardsGeoJson,
  computeBounds,
  computeWardBounds,
  isValidLngLat,
  isWebGLSupported,
  resolveMapStyle,
} from "@/lib/mapStyle";

const WARDS_SOURCE_ID = "jr-wards";
const WARDS_FILL_LAYER_ID = "jr-wards-fill";
const WARDS_LINE_LAYER_ID = "jr-wards-line";

const ACCURACY_SOURCE_ID = "jr-user-accuracy";
const ACCURACY_FILL_LAYER_ID = "jr-user-accuracy-fill";
const ACCURACY_LINE_LAYER_ID = "jr-user-accuracy-line";

const COMPLAINTS_SOURCE_ID = "jr-complaints";
const COMPLAINTS_CLUSTER_LAYER_ID = "jr-complaints-clusters";
const COMPLAINTS_CLUSTER_COUNT_LAYER_ID = "jr-complaints-cluster-count";
const COMPLAINTS_SELECTED_LAYER_ID = "jr-complaints-selected";
const COMPLAINTS_POINT_LAYER_ID = "jr-complaints-points";

const EMPTY_COMPLAINTS: MapComplaintPoint[] = [];
const EMPTY_WARDS: MapWardBoundary[] = [];
const EMPTY_FEATURE_COLLECTION: GeoJSON.FeatureCollection<GeoJSON.Polygon> = {
  type: "FeatureCollection",
  features: [],
};

function syncWardsSourceAndLayers(
  map: MapLibreMap,
  wards: MapWardBoundary[],
  selectedWardId: string | null
) {
  const wardsGeo = buildWardsGeoJson(wards);
  const existingWards = map.getSource(WARDS_SOURCE_ID) as
    | GeoJSONSource
    | undefined;
  if (existingWards) {
    existingWards.setData(wardsGeo);
  } else {
    map.addSource(WARDS_SOURCE_ID, {
      type: "geojson",
      data: wardsGeo,
    });
  }
  if (!map.getLayer(WARDS_FILL_LAYER_ID)) {
    map.addLayer({
      id: WARDS_FILL_LAYER_ID,
      type: "fill",
      source: WARDS_SOURCE_ID,
      paint: {
        "fill-color": [
          "case",
          ["==", ["get", "id"], selectedWardId ?? ""],
          "#187C68",
          ["get", "isDemo"],
          "#8DDDD0",
          "#123C3A",
        ],
        "fill-opacity": [
          "case",
          ["==", ["get", "id"], selectedWardId ?? ""],
          0.28,
          0.12,
        ],
      },
    });
  }
  if (!map.getLayer(WARDS_LINE_LAYER_ID)) {
    map.addLayer({
      id: WARDS_LINE_LAYER_ID,
      type: "line",
      source: WARDS_SOURCE_ID,
      paint: {
        "line-color": [
          "case",
          ["==", ["get", "id"], selectedWardId ?? ""],
          "#123C3A",
          "#187C68",
        ],
        "line-width": [
          "case",
          ["==", ["get", "id"], selectedWardId ?? ""],
          3,
          1.75,
        ],
        "line-dasharray": [2, 1.5],
      },
    });
  }
}

function syncWardHighlightPaint(
  map: MapLibreMap,
  selectedWardId: string | null
) {
  const selectedId = selectedWardId ?? "";
  if (map.getLayer(WARDS_FILL_LAYER_ID)) {
    map.setPaintProperty(WARDS_FILL_LAYER_ID, "fill-color", [
      "case",
      ["==", ["get", "id"], selectedId],
      "#187C68",
      ["get", "isDemo"],
      "#8DDDD0",
      "#123C3A",
    ]);
    map.setPaintProperty(WARDS_FILL_LAYER_ID, "fill-opacity", [
      "case",
      ["==", ["get", "id"], selectedId],
      0.28,
      0.12,
    ]);
  }
  if (map.getLayer(WARDS_LINE_LAYER_ID)) {
    map.setPaintProperty(WARDS_LINE_LAYER_ID, "line-color", [
      "case",
      ["==", ["get", "id"], selectedId],
      "#123C3A",
      "#187C68",
    ]);
    map.setPaintProperty(WARDS_LINE_LAYER_ID, "line-width", [
      "case",
      ["==", ["get", "id"], selectedId],
      3,
      1.75,
    ]);
  }
}

function syncAccuracySourceAndLayers(
  map: MapLibreMap,
  userLocation: [number, number] | null,
  userAccuracy: number | null
) {
  const accuracyGeo =
    userLocation && userAccuracy !== null && userAccuracy > 0
      ? buildAccuracyCircleGeoJson(userLocation[0], userLocation[1], userAccuracy)
      : EMPTY_FEATURE_COLLECTION;

  const existingAcc = map.getSource(ACCURACY_SOURCE_ID) as
    | GeoJSONSource
    | undefined;
  if (existingAcc) {
    existingAcc.setData(accuracyGeo);
  } else {
    map.addSource(ACCURACY_SOURCE_ID, {
      type: "geojson",
      data: accuracyGeo,
    });
  }
  if (!map.getLayer(ACCURACY_FILL_LAYER_ID)) {
    map.addLayer({
      id: ACCURACY_FILL_LAYER_ID,
      type: "fill",
      source: ACCURACY_SOURCE_ID,
      paint: {
        "fill-color": "#2563EB",
        "fill-opacity": 0.12,
      },
    });
  }
  if (!map.getLayer(ACCURACY_LINE_LAYER_ID)) {
    map.addLayer({
      id: ACCURACY_LINE_LAYER_ID,
      type: "line",
      source: ACCURACY_SOURCE_ID,
      paint: {
        "line-color": "#2563EB",
        "line-width": 1.5,
        "line-opacity": 0.4,
      },
    });
  }
}

function syncComplaintsSourceAndLayers(
  map: MapLibreMap,
  complaints: MapComplaintPoint[],
  colorMode: "status" | "priority",
  cluster: boolean,
  selectedComplaintId: string | null
) {
  const complaintsGeo = buildComplaintsGeoJson(complaints, colorMode);
  const existingComplaints = map.getSource(COMPLAINTS_SOURCE_ID) as
    | GeoJSONSource
    | undefined;
  if (existingComplaints) {
    existingComplaints.setData(complaintsGeo);
  } else {
    map.addSource(COMPLAINTS_SOURCE_ID, {
      type: "geojson",
      data: complaintsGeo,
      cluster,
      clusterMaxZoom: 14,
      clusterRadius: 44,
    });
  }

  if (cluster && !map.getLayer(COMPLAINTS_CLUSTER_LAYER_ID)) {
    map.addLayer({
      id: COMPLAINTS_CLUSTER_LAYER_ID,
      type: "circle",
      source: COMPLAINTS_SOURCE_ID,
      filter: ["has", "point_count"],
      paint: {
        "circle-color": "#123C3A",
        "circle-radius": ["step", ["get", "point_count"], 16, 10, 20, 30, 24],
        "circle-stroke-width": 3,
        "circle-stroke-color": "#8DDDD0",
      },
    });
  }
  if (cluster && !map.getLayer(COMPLAINTS_CLUSTER_COUNT_LAYER_ID)) {
    map.addLayer({
      id: COMPLAINTS_CLUSTER_COUNT_LAYER_ID,
      type: "symbol",
      source: COMPLAINTS_SOURCE_ID,
      filter: ["has", "point_count"],
      layout: {
        "text-field": ["get", "point_count_abbreviated"],
        "text-size": 12,
        "text-allow-overlap": true,
      },
      paint: {
        "text-color": "#FFFFFF",
      },
    });
  }
  const selectedId = selectedComplaintId ?? "";
  if (!map.getLayer(COMPLAINTS_SELECTED_LAYER_ID)) {
    map.addLayer({
      id: COMPLAINTS_SELECTED_LAYER_ID,
      type: "circle",
      source: COMPLAINTS_SOURCE_ID,
      filter: [
        "all",
        ["!", ["has", "point_count"]],
        ["==", ["get", "id"], selectedId],
      ],
      paint: {
        "circle-radius": 15,
        "circle-color": "#8DDDD0",
        "circle-opacity": 0.45,
        "circle-stroke-width": 2,
        "circle-stroke-color": "#187C68",
      },
    });
  }
  if (!map.getLayer(COMPLAINTS_POINT_LAYER_ID)) {
    map.addLayer({
      id: COMPLAINTS_POINT_LAYER_ID,
      type: "circle",
      source: COMPLAINTS_SOURCE_ID,
      filter: ["!", ["has", "point_count"]],
      paint: {
        "circle-color": ["get", "color"],
        "circle-radius": ["case", ["==", ["get", "id"], selectedId], 10, 7.5],
        "circle-stroke-width": 2.5,
        "circle-stroke-color": ["get", "borderColor"],
      },
    });
  }
}

function syncSelectedComplaintPaint(
  map: MapLibreMap,
  selectedComplaintId: string | null
) {
  const selectedId = selectedComplaintId ?? "";
  if (map.getLayer(COMPLAINTS_SELECTED_LAYER_ID)) {
    map.setFilter(COMPLAINTS_SELECTED_LAYER_ID, [
      "all",
      ["!", ["has", "point_count"]],
      ["==", ["get", "id"], selectedId],
    ]);
  }
  if (map.getLayer(COMPLAINTS_POINT_LAYER_ID)) {
    map.setPaintProperty(COMPLAINTS_POINT_LAYER_ID, "circle-radius", [
      "case",
      ["==", ["get", "id"], selectedId],
      10,
      7.5,
    ]);
  }
}

export interface LakeglassMapProps {
  center?: [number, number]; // [lat, lng]
  zoom?: number;
  maxZoom?: number;
  mapLayer?: MapLayerMode;
  complaints?: MapComplaintPoint[];
  colorMode?: "status" | "priority";
  cluster?: boolean;
  selectedComplaintId?: string | null;
  onSelectComplaint?: (id: string) => void;
  popupHtmlForComplaint?: (point: MapComplaintPoint) => string;
  wards?: MapWardBoundary[];
  selectedWardId?: string | null;
  onSelectWard?: (wardId: string) => void;
  autoFitWards?: boolean;
  userLocation?: [number, number] | null; // [lat, lng]
  userAccuracy?: number | null;
  flyToTarget?: { center: [number, number]; zoom: number; nonce: number } | null;
  fitBoundsNonce?: number;
  pickerMode?: boolean;
  pickedLocation?: [number, number] | null; // [lat, lng]
  onPickLocation?: (lat: number, lng: number) => void;
  showNavigationControl?: boolean;
  showCompass?: boolean;
  attributionCompact?: boolean;
  className?: string;
  tileErrorMessage?: string;
  mapTilerFallbackMessage?: string;
  webglFallback?: ReactNode;
  onProviderChange?: (provider: MapProviderKind, usingFallback: boolean) => void;
}

function createPinElement(kind: "user" | "picker"): HTMLDivElement {
  const el = document.createElement("div");
  if (kind === "user") {
    el.className = "jr-user-pin";
    el.style.width = "14px";
    el.style.height = "14px";
    el.style.borderRadius = "9999px";
    el.style.background = "#2563EB";
    el.style.border = "2.5px solid #FFFFFF";
    el.style.boxShadow =
      "0 0 0 6px rgba(37,99,235,0.28), 0 2px 6px rgba(18,60,58,0.35)";
  } else {
    el.className = "jr-picker-pin";
    el.style.width = "22px";
    el.style.height = "22px";
    el.style.borderRadius = "9999px";
    el.style.background = "#123C3A";
    el.style.border = "3px solid #FFFFFF";
    el.style.boxShadow =
      "0 0 0 4px rgba(141,221,208,0.45), 0 4px 10px rgba(18,60,58,0.4)";
    el.style.cursor = "grab";
  }
  return el;
}

export function LakeglassMap({
  center = UDAIPUR_DEFAULT_CENTER,
  zoom = 13,
  maxZoom = 19,
  mapLayer = "map",
  complaints = EMPTY_COMPLAINTS,
  colorMode = "status",
  cluster = true,
  selectedComplaintId = null,
  onSelectComplaint,
  popupHtmlForComplaint,
  wards = EMPTY_WARDS,
  selectedWardId = null,
  onSelectWard,
  autoFitWards = false,
  userLocation = null,
  userAccuracy = null,
  flyToTarget = null,
  fitBoundsNonce = 0,
  pickerMode = false,
  pickedLocation = null,
  onPickLocation,
  showNavigationControl = true,
  showCompass = true,
  attributionCompact = false,
  className = "h-full w-full",
  tileErrorMessage,
  mapTilerFallbackMessage,
  webglFallback = null,
  onProviderChange,
}: LakeglassMapProps) {
  const { t } = useLanguage();
  const resolvedTileErrorMessage = tileErrorMessage ?? t.publicMap.tileErrorNotice;
  const resolvedMapTilerFallbackMessage =
    mapTilerFallbackMessage ?? t.publicMap.mapTilerFallbackNotice;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const popupRef = useRef<MapLibrePopup | null>(null);
  const userMarkerRef = useRef<MapLibreMarker | null>(null);
  const pickerMarkerRef = useRef<MapLibreMarker | null>(null);
  const styleReadyRef = useRef(false);
  const currentStyleKeyRef = useRef<string>("");
  const tileStatsRef = useRef({ loaded: 0, failed: 0 });
  const hasTileErrorRef = useRef(false);
  const lastFitNonceRef = useRef(0);
  const hasAutoFitWardsRef = useRef(false);

  const [webglSupported] = useState<boolean>(() => isWebGLSupported());
  const [disableMapTiler, setDisableMapTiler] = useState(false);
  const [tileError, setTileError] = useState(false);
  const [fallbackNotice, setFallbackNotice] = useState(false);
  const [mapReady, setMapReady] = useState(false);

  // Keep latest callbacks/data in refs so MapLibre listeners never go stale
  const complaintsRef = useRef(complaints);
  const colorModeRef = useRef(colorMode);
  const clusterRef = useRef(cluster);
  const selectedComplaintIdRef = useRef(selectedComplaintId);
  const wardsRef = useRef(wards);
  const selectedWardIdRef = useRef(selectedWardId);
  const userLocationRef = useRef(userLocation);
  const userAccuracyRef = useRef(userAccuracy);
  const onSelectComplaintRef = useRef(onSelectComplaint);
  const popupHtmlForComplaintRef = useRef(popupHtmlForComplaint);
  const onSelectWardRef = useRef(onSelectWard);
  const onPickLocationRef = useRef(onPickLocation);
  const pickerModeRef = useRef(pickerMode);
  const onProviderChangeRef = useRef(onProviderChange);
  const initialCenterRef = useRef(center);
  const initialZoomRef = useRef(zoom);
  const autoFitWardsRef = useRef(autoFitWards);

  useEffect(() => {
    complaintsRef.current = complaints;
    colorModeRef.current = colorMode;
    clusterRef.current = cluster;
    selectedComplaintIdRef.current = selectedComplaintId;
    wardsRef.current = wards;
    selectedWardIdRef.current = selectedWardId;
    userLocationRef.current = userLocation;
    userAccuracyRef.current = userAccuracy;
    onSelectComplaintRef.current = onSelectComplaint;
    popupHtmlForComplaintRef.current = popupHtmlForComplaint;
    onSelectWardRef.current = onSelectWard;
    onPickLocationRef.current = onPickLocation;
    pickerModeRef.current = pickerMode;
    onProviderChangeRef.current = onProviderChange;
    autoFitWardsRef.current = autoFitWards;
  });

  const resolved = resolveMapStyle(mapLayer, { disableMapTiler });
  const providerRef = useRef<MapProviderKind>(resolved.provider);

  if (resolved.provider === "maptiler") {
    preconnect("https://api.maptiler.com", { crossOrigin: "anonymous" });
  }

  // Initialize MapLibre ONCE
  useEffect(() => {
    if (!webglSupported || !containerRef.current) return;

    const initialStyle = resolveMapStyle(mapLayer, { disableMapTiler });
    providerRef.current = initialStyle.provider;
    currentStyleKeyRef.current = `${mapLayer}:${initialStyle.provider}`;
    onProviderChangeRef.current?.(
      initialStyle.provider,
      initialStyle.usingFallback
    );

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: initialStyle.style,
      center: [initialCenterRef.current[1], initialCenterRef.current[0]],
      zoom: initialZoomRef.current,
      maxZoom: maxZoom,
      attributionControl: false,
    });
    mapRef.current = map;

    map.addControl(
      new maplibregl.AttributionControl({
        compact: attributionCompact,
      }),
      "bottom-right"
    );

    if (showNavigationControl) {
      map.addControl(
        new maplibregl.NavigationControl({
          showCompass,
          visualizePitch: showCompass,
        }),
        "bottom-right"
      );
    }

    const handleStyleLoad = () => {
      styleReadyRef.current = true;
      tileStatsRef.current = { loaded: 0, failed: 0 };
      if (hasTileErrorRef.current) {
        hasTileErrorRef.current = false;
        setTileError(false);
      }
      syncWardsSourceAndLayers(map, wardsRef.current, selectedWardIdRef.current);
      syncAccuracySourceAndLayers(
        map,
        userLocationRef.current,
        userAccuracyRef.current
      );
      syncComplaintsSourceAndLayers(
        map,
        complaintsRef.current,
        colorModeRef.current,
        clusterRef.current,
        selectedComplaintIdRef.current
      );
      if (
        autoFitWardsRef.current &&
        !hasAutoFitWardsRef.current &&
        wardsRef.current.length > 0
      ) {
        const bounds = computeWardBounds(wardsRef.current);
        if (bounds) {
          hasAutoFitWardsRef.current = true;
          map.resize();
          map.fitBounds(bounds, { padding: 48, maxZoom: 13, duration: 0 });
        }
      }
    };

    const handleMapReady = () => {
      if (styleReadyRef.current) {
        setMapReady(true);
      }
    };

    const handleData = (e: { dataType?: string; isSourceLoaded?: boolean }) => {
      if (e.dataType === "source" && e.isSourceLoaded) {
        tileStatsRef.current.loaded += 1;
        if (hasTileErrorRef.current) {
          hasTileErrorRef.current = false;
          setTileError(false);
        }
      }
    };

    const handleError = (e: { error?: { status?: number; message?: string } }) => {
      const status = e.error?.status;
      const msg = (e.error?.message ?? "").toLowerCase();
      if (
        providerRef.current === "maptiler" &&
        (status === 401 ||
          status === 403 ||
          msg.includes("unauthorized") ||
          msg.includes("forbidden") ||
          msg.includes("api key") ||
          msg.includes("style.json"))
      ) {
        setDisableMapTiler(true);
        setFallbackNotice(true);
        return;
      }

      tileStatsRef.current.failed += 1;
      if (
        tileStatsRef.current.failed >= 3 &&
        tileStatsRef.current.loaded === 0 &&
        !hasTileErrorRef.current
      ) {
        hasTileErrorRef.current = true;
        setTileError(true);
        setMapReady(true);
      }
    };

    const handleClusterClick = async (e: MapLayerMouseEvent) => {
      const feature = e.features?.[0];
      if (!feature) return;
      const clusterId = feature.properties?.cluster_id as number | undefined;
      const source = map.getSource(COMPLAINTS_SOURCE_ID) as
        | GeoJSONSource
        | undefined;
      if (clusterId === undefined || !source) return;
      try {
        const nextZoom = await source.getClusterExpansionZoom(clusterId);
        const geom = feature.geometry as GeoJSON.Point;
        map.easeTo({
          center: [geom.coordinates[0], geom.coordinates[1]],
          zoom: nextZoom,
          duration: 450,
        });
      } catch {
        // Ignore transient cluster expansion errors during style switches
      }
    };

    const handlePointClick = (e: MapLayerMouseEvent) => {
      const feature = e.features?.[0];
      if (!feature) return;
      const id = String(feature.properties?.id ?? "");
      if (!id) return;

      onSelectComplaintRef.current?.(id);

      const point = complaintsRef.current.find((c) => c.id === id);
      const htmlBuilder = popupHtmlForComplaintRef.current;
      if (point && htmlBuilder) {
        popupRef.current?.remove();
        popupRef.current = new maplibregl.Popup({
          offset: 14,
          closeButton: true,
          maxWidth: "260px",
        })
          .setLngLat([point.lng, point.lat])
          .setHTML(htmlBuilder(point))
          .addTo(map);
      }
    };

    const handleWardClick = (e: MapLayerMouseEvent) => {
      if (!onSelectWardRef.current) return;
      const feature = e.features?.[0];
      const wardId = String(feature?.properties?.id ?? "");
      if (wardId) onSelectWardRef.current(wardId);
    };

    const handleMapClick = (e: MapLayerMouseEvent) => {
      if (!pickerModeRef.current || !onPickLocationRef.current) return;
      onPickLocationRef.current(
        Number(e.lngLat.lat.toFixed(6)),
        Number(e.lngLat.lng.toFixed(6))
      );
    };

    const setPointer = () => {
      map.getCanvas().style.cursor = "pointer";
    };
    const clearPointer = () => {
      map.getCanvas().style.cursor = pickerModeRef.current ? "crosshair" : "";
    };

    map.on("style.load", handleStyleLoad);
    map.on("load", handleMapReady);
    map.on("idle", handleMapReady);
    map.on("data", handleData);
    map.on("error", handleError);
    map.on("click", COMPLAINTS_CLUSTER_LAYER_ID, (e) => {
      void handleClusterClick(e);
    });
    map.on("click", COMPLAINTS_POINT_LAYER_ID, handlePointClick);
    map.on("click", WARDS_FILL_LAYER_ID, handleWardClick);
    map.on("click", handleMapClick);
    map.on("mouseenter", COMPLAINTS_CLUSTER_LAYER_ID, setPointer);
    map.on("mouseleave", COMPLAINTS_CLUSTER_LAYER_ID, clearPointer);
    map.on("mouseenter", COMPLAINTS_POINT_LAYER_ID, setPointer);
    map.on("mouseleave", COMPLAINTS_POINT_LAYER_ID, clearPointer);
    map.on("mouseenter", WARDS_FILL_LAYER_ID, setPointer);
    map.on("mouseleave", WARDS_FILL_LAYER_ID, clearPointer);

    if (pickerModeRef.current) {
      map.getCanvas().style.cursor = "crosshair";
    }

    let resizeRafId: number | null = null;
    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            if (resizeRafId !== null) return;
            resizeRafId = window.requestAnimationFrame(() => {
              resizeRafId = null;
              map.resize();
            });
          })
        : null;
    observer?.observe(containerRef.current);

    return () => {
      if (resizeRafId !== null) {
        window.cancelAnimationFrame(resizeRafId);
      }
      observer?.disconnect();
      popupRef.current?.remove();
      popupRef.current = null;
      userMarkerRef.current?.remove();
      userMarkerRef.current = null;
      pickerMarkerRef.current?.remove();
      pickerMarkerRef.current = null;
      styleReadyRef.current = false;
      map.remove();
      mapRef.current = null;
    };
    // Intentionally initialize once per WebGL-capable mount; style/data updates happen below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [webglSupported]);

  // Swap style only when mapLayer or fallback state actually changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const next = resolveMapStyle(mapLayer, { disableMapTiler });
    const nextKey = `${mapLayer}:${next.provider}`;
    if (currentStyleKeyRef.current === nextKey) return;
    currentStyleKeyRef.current = nextKey;
    providerRef.current = next.provider;
    styleReadyRef.current = false;
    setMapReady(false);
    onProviderChangeRef.current?.(next.provider, next.usingFallback);
    map.setStyle(next.style);
  }, [mapLayer, disableMapTiler]);

  // Targeted GeoJSON/layer syncs avoid re-uploading or re-clustering unrelated sources
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleReadyRef.current) return;
    syncWardsSourceAndLayers(map, wards, selectedWardIdRef.current);
  }, [wards]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleReadyRef.current) return;
    syncWardHighlightPaint(map, selectedWardId);
  }, [selectedWardId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleReadyRef.current) return;
    syncAccuracySourceAndLayers(map, userLocation, userAccuracy);
  }, [userLocation, userAccuracy]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleReadyRef.current) return;
    syncComplaintsSourceAndLayers(
      map,
      complaints,
      colorMode,
      cluster,
      selectedComplaintIdRef.current
    );
  }, [complaints, colorMode, cluster]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleReadyRef.current) return;
    syncSelectedComplaintPaint(map, selectedComplaintId);
  }, [selectedComplaintId]);

  // Sync user live-location blue dot marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (userLocation && isValidLngLat(userLocation[1], userLocation[0])) {
      if (!userMarkerRef.current) {
        userMarkerRef.current = new maplibregl.Marker({
          element: createPinElement("user"),
          anchor: "center",
        })
          .setLngLat([userLocation[1], userLocation[0]])
          .addTo(map);
      } else {
        userMarkerRef.current.setLngLat([userLocation[1], userLocation[0]]);
      }
    } else if (userMarkerRef.current) {
      userMarkerRef.current.remove();
      userMarkerRef.current = null;
    }
  }, [userLocation]);

  // Sync draggable picker marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !pickerMode) return;
    if (pickedLocation && isValidLngLat(pickedLocation[1], pickedLocation[0])) {
      if (!pickerMarkerRef.current) {
        const marker = new maplibregl.Marker({
          element: createPinElement("picker"),
          anchor: "center",
          draggable: true,
        })
          .setLngLat([pickedLocation[1], pickedLocation[0]])
          .addTo(map);
        marker.on("dragend", () => {
          const pos = marker.getLngLat();
          onPickLocationRef.current?.(
            Number(pos.lat.toFixed(6)),
            Number(pos.lng.toFixed(6))
          );
        });
        pickerMarkerRef.current = marker;
      } else {
        pickerMarkerRef.current.setLngLat([
          pickedLocation[1],
          pickedLocation[0],
        ]);
      }
      map.easeTo({
        center: [pickedLocation[1], pickedLocation[0]],
        zoom: Math.max(map.getZoom(), 15),
        duration: 450,
      });
    } else if (pickerMarkerRef.current) {
      pickerMarkerRef.current.remove();
      pickerMarkerRef.current = null;
    }
  }, [pickerMode, pickedLocation]);

  // Fly to explicit target
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !flyToTarget) return;
    map.resize();
    map.flyTo({
      center: [flyToTarget.center[1], flyToTarget.center[0]],
      zoom: flyToTarget.zoom,
      duration: 700,
    });
  }, [flyToTarget]);

  // Optional fitBounds trigger
  useEffect(() => {
    const map = mapRef.current;
    if (!map || fitBoundsNonce <= 0 || fitBoundsNonce === lastFitNonceRef.current) {
      return;
    }
    lastFitNonceRef.current = fitBoundsNonce;
    const bounds = computeBounds(complaints);
    if (!bounds) return;
    map.fitBounds(bounds, { padding: 56, maxZoom: 15, duration: 600 });
  }, [complaints, fitBoundsNonce]);

  // Optional one-time fit to real GeoJSON ward boundaries (e.g., Admin Wards map)
  useEffect(() => {
    const map = mapRef.current;
    if (
      !map ||
      !styleReadyRef.current ||
      !autoFitWards ||
      hasAutoFitWardsRef.current ||
      wards.length === 0
    ) {
      return;
    }
    const bounds = computeWardBounds(wards);
    if (!bounds) return;
    hasAutoFitWardsRef.current = true;
    map.resize();
    map.fitBounds(bounds, { padding: 48, maxZoom: 13, duration: 0 });
  }, [autoFitWards, wards]);

  // Keep MapLibre built-in control tooltips/aria-labels synchronized with active locale
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const updateControlLabels = () => {
      const zoomIn = container.querySelector(".maplibregl-ctrl-zoom-in");
      if (zoomIn) {
        zoomIn.setAttribute("aria-label", t.publicMap.zoomInAria);
        zoomIn.setAttribute("title", t.publicMap.zoomInAria);
      }
      const zoomOut = container.querySelector(".maplibregl-ctrl-zoom-out");
      if (zoomOut) {
        zoomOut.setAttribute("aria-label", t.publicMap.zoomOutAria);
        zoomOut.setAttribute("title", t.publicMap.zoomOutAria);
      }
      const compass = container.querySelector(".maplibregl-ctrl-compass");
      if (compass) {
        compass.setAttribute("aria-label", t.publicMap.resetBearingAria);
        compass.setAttribute("title", t.publicMap.resetBearingAria);
      }
      const attrib = container.querySelector(".maplibregl-ctrl-attrib-button");
      if (attrib) {
        attrib.setAttribute("aria-label", t.publicMap.toggleAttributionAria);
        attrib.setAttribute("title", t.publicMap.toggleAttributionAria);
      }
    };
    updateControlLabels();
  }, [
    mapReady,
    t.publicMap.zoomInAria,
    t.publicMap.zoomOutAria,
    t.publicMap.resetBearingAria,
    t.publicMap.toggleAttributionAria,
  ]);

  if (!webglSupported) {
    if (webglFallback) return <>{webglFallback}</>;
    return (
      <div className="flex h-full min-h-[260px] w-full flex-col items-center justify-center rounded-2xl border border-[#123C3A]/12 bg-[#EBF2EF] p-6 text-center text-sm text-[#52636A]">
        <p className="font-semibold text-[#123C3A]">
          {t.publicMap.webglUnavailableTitle}
        </p>
        <p className="mt-1 max-w-sm text-xs">
          {t.publicMap.webglUnavailableBody}
        </p>
      </div>
    );
  }

  return (
    <div className={`jr-maplibre-host relative overflow-hidden bg-[#EBF2EF] ${className}`}>
      <div ref={containerRef} className="h-full w-full" />
      {!mapReady && !tileError && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute inset-0 z-[300] flex items-center justify-center bg-[#EBF2EF]/70 transition-opacity duration-200"
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-[#123C3A]/12 bg-white/92 px-3.5 py-1.5 text-xs font-medium text-[#123C3A] shadow-sm">
            <span
              aria-hidden="true"
              className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#8DDDD0] border-t-[#187C68]"
            />
            <span>{t.publicMap.loadingMap}</span>
          </span>
        </div>
      )}
      {(tileError || fallbackNotice) && (
        <div
          role="status"
          className="pointer-events-none absolute inset-x-3 top-3 z-[400] max-w-md rounded-xl border border-amber-200 bg-amber-50/95 px-3 py-2 text-xs font-medium text-amber-900 shadow-sm md:left-4 md:right-auto"
        >
          {tileError ? resolvedTileErrorMessage : resolvedMapTilerFallbackMessage}
        </div>
      )}
    </div>
  );
}
