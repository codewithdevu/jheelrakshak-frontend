"use client";

import { useEffect } from "react";
import L from "leaflet";
import {
  Circle,
  Marker,
  Popup,
  TileLayer,
  ZoomControl,
  useMap,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { useLanguage } from "@/components/LanguageProvider";
import { SafeMapContainer } from "@/components/SafeMapContainer";
import { PublicComplaint } from "@/lib/api";
import {
  translateCategory,
  translatePriority,
  translateStatus,
} from "@/lib/i18n";
import { PUBLIC_STATUS_COLORS, PUBLIC_STATUS_LEGEND } from "@/lib/publicMapState";

const LAKEGLASS_PIN_COLORS: Record<string, string> = {
  pending: "#123C3A",
  in_progress: "#187C68",
  resolved: "#8DDDD0",
};

function createStatusIcon(status: string) {
  const color = PUBLIC_STATUS_COLORS[status] || PUBLIC_STATUS_COLORS.in_progress;
  return L.divIcon({
    className: "jr-public-pin",
    html: `<div style="width:16px;height:16px;border-radius:9999px;background:${color};border:2.5px solid #FFFFFF;box-shadow:0 2px 5px rgba(0,0,0,0.3);"></div>`,
    iconSize: [16, 16],
    iconAnchor: [8, 8],
  });
}

function createLakeglassIcon(
  status: string,
  priority: string,
  isSelected: boolean
) {
  const color = LAKEGLASS_PIN_COLORS[status] || LAKEGLASS_PIN_COLORS.in_progress;
  const isResolved = status === "resolved";
  const isCritical = status === "pending" && priority === "critical";
  const size = isSelected ? 22 : 16;
  const borderColor = isResolved ? "#123C3A" : "#FFFFFF";
  const halo = isSelected
    ? "0 0 0 5px rgba(24,124,104,0.28), 0 4px 12px rgba(18,60,58,0.38)"
    : isCritical
      ? "0 0 0 4px rgba(18,60,58,0.22), 0 3px 8px rgba(18,60,58,0.35)"
      : "0 2px 8px rgba(18,60,58,0.28)";

  return L.divIcon({
    className: "jr-public-pin",
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:2.5px solid ${borderColor};box-shadow:${halo};transition:transform 150ms ease;"></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

function createUserLocationIcon() {
  return L.divIcon({
    className: "jr-user-pin",
    html: `<div style="width:14px;height:14px;border-radius:9999px;background:#2563EB;border:2.5px solid #FFFFFF;box-shadow:0 0 0 6px rgba(37,99,235,0.28),0 2px 6px rgba(18,60,58,0.35);"></div>`,
    iconSize: [14, 14],
    iconAnchor: [7, 7],
  });
}

function MapViewportController({
  target,
}: {
  target?: { center: [number, number]; zoom: number; nonce: number } | null;
}) {
  const map = useMap();

  useEffect(() => {
    const container = map.getContainer();
    let frameId: number | null = null;
    const syncSize = () => {
      if (frameId !== null) window.cancelAnimationFrame(frameId);
      frameId = window.requestAnimationFrame(() => {
        map.invalidateSize({ animate: false });
      });
    };

    syncSize();
    const timer = window.setTimeout(syncSize, 260);
    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(syncSize)
        : null;
    observer?.observe(container);

    return () => {
      if (frameId !== null) window.cancelAnimationFrame(frameId);
      window.clearTimeout(timer);
      observer?.disconnect();
    };
  }, [map]);

  useEffect(() => {
    if (!target) return;
    map.invalidateSize({ animate: false });
    map.flyTo(target.center, target.zoom, { duration: 0.7 });
  }, [map, target]);

  return null;
}

export default function PublicComplaintsMap({
  complaints,
  heightClass = "h-[520px]",
  showLegend = true,
  explorerMode = false,
  selectedId = null,
  onSelectComplaint,
  flyToTarget = null,
  userLocation = null,
  userAccuracy = null,
  mapLayer = "map",
}: {
  complaints: PublicComplaint[];
  heightClass?: string;
  showLegend?: boolean;
  explorerMode?: boolean;
  selectedId?: string | null;
  onSelectComplaint?: (complaint: PublicComplaint) => void;
  flyToTarget?: { center: [number, number]; zoom: number; nonce: number } | null;
  userLocation?: [number, number] | null;
  userAccuracy?: number | null;
  mapLayer?: "map" | "satellite";
}) {
  const { locale, t } = useLanguage();
  const dateLocale = locale === "hi" ? "hi-IN" : "en-IN";

  const center: [number, number] =
    complaints.length > 0 && !explorerMode
      ? [
          complaints[0].location.coordinates[1],
          complaints[0].location.coordinates[0],
        ]
      : [24.5854, 73.7025];

  return (
    <div className={explorerMode ? "h-full w-full" : undefined}>
      <div
        className={
          explorerMode
            ? `jr-map-explorer ${heightClass} w-full overflow-hidden bg-[#EBF2EF]`
            : `${heightClass} w-full overflow-hidden rounded-xl border border-[#DCD8CD] bg-[#EEEAE0]/40`
        }
      >
        <SafeMapContainer
          center={center}
          zoom={13}
          maxZoom={mapLayer === "satellite" ? 19 : 20}
          zoomControl={!explorerMode}
          scrollWheelZoom={true}
          className="h-full w-full"
        >
          {mapLayer === "satellite" ? (
            <>
              <TileLayer
                key="esri-imagery"
                attribution="Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics"
                url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
                maxZoom={19}
              />
              <TileLayer
                key="esri-labels"
                url="https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"
                maxZoom={19}
                opacity={0.85}
              />
            </>
          ) : (
            <TileLayer
              key="carto-voyager"
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>'
              url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
              subdomains="abcd"
              maxZoom={20}
              detectRetina={true}
            />
          )}
          {explorerMode && <ZoomControl position="bottomright" />}
          {explorerMode && <MapViewportController target={flyToTarget} />}

          {userLocation && userAccuracy !== null && userAccuracy > 0 && (
            <Circle
              center={userLocation}
              radius={userAccuracy}
              pathOptions={{
                color: "#2563EB",
                weight: 1.5,
                opacity: 0.35,
                fillColor: "#2563EB",
                fillOpacity: 0.12,
              }}
            />
          )}
          {userLocation && (
            <Marker position={userLocation} icon={createUserLocationIcon()} />
          )}

          {complaints.map((c) => {
            const isSelected = selectedId === c._id;
            return (
              <Marker
                key={c._id}
                position={[c.location.coordinates[1], c.location.coordinates[0]]}
                icon={
                  explorerMode
                    ? createLakeglassIcon(c.status, c.priority, isSelected)
                    : createStatusIcon(c.status)
                }
                eventHandlers={
                  onSelectComplaint
                    ? {
                        click: () => onSelectComplaint(c),
                      }
                    : undefined
                }
              >
                {!explorerMode && (
                  <Popup>
                    <div className="space-y-1 text-xs text-[#0F382F]">
                      <p className="font-mono font-semibold text-[#1E6F64]">
                        {c.complaintId}
                      </p>
                      <p className="font-semibold">
                        {translateCategory(locale, c.category)}
                      </p>
                      <p>
                        {t.publicMap.popupStatusPrefix}{" "}
                        {translateStatus(locale, c.status)} •{" "}
                        {t.publicMap.popupPriorityPrefix}{" "}
                        {translatePriority(locale, c.priority)}
                      </p>
                      <p className="text-[11px] text-[#4B615A]">
                        {t.publicMap.popupReportedPrefix}{" "}
                        {new Date(c.createdAt).toLocaleDateString(dateLocale)}
                      </p>
                    </div>
                  </Popup>
                )}
              </Marker>
            );
          })}
        </SafeMapContainer>
      </div>

      {showLegend && !explorerMode && (
        <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-lg border border-[#DCD8CD] bg-white px-3.5 py-2 text-xs text-[#0F382F]">
          <span className="font-semibold text-[#4B615A]">
            {t.publicMap.legendTitle}
          </span>
          <ul
            aria-label={t.publicMap.legendAriaLabel}
            className="flex flex-wrap items-center gap-x-4 gap-y-1"
          >
            {PUBLIC_STATUS_LEGEND.map((item) => (
              <li key={item.status} className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="inline-block h-3 w-3 shrink-0 rounded-full border border-white shadow-xs"
                  style={{ backgroundColor: item.color }}
                />
                <span>{translateStatus(locale, item.status)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
