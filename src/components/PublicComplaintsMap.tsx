"use client";

import { useMemo } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import { LakeglassMap } from "@/components/map/LakeglassMap";
import { PublicComplaint } from "@/lib/api";
import {
  translateCategory,
  translatePriority,
  translateStatus,
} from "@/lib/i18n";
import {
  LAKEGLASS_COMPLAINT_STATUS_COLORS,
  type MapComplaintPoint,
  type MapLayerMode,
  type MapWardBoundary,
  escapeHtml,
} from "@/lib/mapStyle";

export const PUBLIC_MAP_LAKEGLASS_LEGEND = [
  {
    status: "pending",
    color: LAKEGLASS_COMPLAINT_STATUS_COLORS.pending,
    border: "#FFFFFF",
  },
  {
    status: "in_progress",
    color: LAKEGLASS_COMPLAINT_STATUS_COLORS.in_progress,
    border: "#FFFFFF",
  },
  {
    status: "resolved",
    color: LAKEGLASS_COMPLAINT_STATUS_COLORS.resolved,
    border: "#8DDDD0",
  },
] as const;

export default function PublicComplaintsMap({
  complaints,
  heightClass = "h-[520px]",
  showLegend = true,
  explorerMode = false,
  selectedId = null,
  onSelectComplaint,
  flyToTarget = null,
  fitBoundsNonce = 0,
  userLocation = null,
  userAccuracy = null,
  mapLayer = "map",
  wards = [],
  selectedWardId = null,
  onSelectWard,
}: {
  complaints: PublicComplaint[];
  heightClass?: string;
  showLegend?: boolean;
  explorerMode?: boolean;
  selectedId?: string | null;
  onSelectComplaint?: (complaint: PublicComplaint) => void;
  flyToTarget?: { center: [number, number]; zoom: number; nonce: number } | null;
  fitBoundsNonce?: number;
  userLocation?: [number, number] | null;
  userAccuracy?: number | null;
  mapLayer?: MapLayerMode;
  wards?: MapWardBoundary[];
  selectedWardId?: string | null;
  onSelectWard?: (wardId: string) => void;
}) {
  const { locale, t } = useLanguage();
  const dateLocale = locale === "hi" ? "hi-IN" : "en-IN";

  const points = useMemo<MapComplaintPoint[]>(
    () =>
      complaints.map((c) => ({
        id: c._id,
        complaintId: c.complaintId,
        category: c.category,
        status: c.status,
        priority: c.priority,
        createdAt: c.createdAt,
        lat: c.location.coordinates[1],
        lng: c.location.coordinates[0],
      })),
    [complaints]
  );

  const center: [number, number] =
    points.length > 0 && !explorerMode
      ? [points[0].lat, points[0].lng]
      : [24.5854, 73.681];

  return (
    <div className={explorerMode ? "h-full w-full" : undefined}>
      <div
        className={
          explorerMode
            ? `relative ${heightClass} w-full overflow-hidden bg-[#EBF2EF]`
            : `relative ${heightClass} w-full overflow-hidden rounded-2xl border border-[#123C3A]/12 bg-[#EBF2EF] shadow-[0_12px_36px_-18px_rgba(18,60,58,0.18)]`
        }
      >
        <LakeglassMap
          center={center}
          zoom={13}
          mapLayer={mapLayer}
          complaints={points}
          colorMode="status"
          cluster
          selectedComplaintId={selectedId}
          onSelectComplaint={
            onSelectComplaint
              ? (id) => {
                  const found = complaints.find((c) => c._id === id);
                  if (found) onSelectComplaint(found);
                }
              : undefined
          }
          popupHtmlForComplaint={
            explorerMode
              ? undefined
              : (pt) => {
                  const safeId = escapeHtml(pt.complaintId);
                  const safeCategory = escapeHtml(
                    translateCategory(locale, pt.category)
                  );
                  const safeStatus = escapeHtml(
                    translateStatus(locale, pt.status)
                  );
                  const safePriority = escapeHtml(
                    translatePriority(locale, pt.priority)
                  );
                  const safeDate = escapeHtml(
                    new Date(pt.createdAt).toLocaleDateString(dateLocale)
                  );
                  return `<div class="space-y-1 text-xs text-[#123C3A]">
                    <p class="font-mono font-semibold text-[#187C68]">${safeId}</p>
                    <p class="font-semibold">${safeCategory}</p>
                    <p class="text-[#52636A]">${escapeHtml(t.publicMap.popupStatusPrefix)} ${safeStatus} &bull; ${escapeHtml(t.publicMap.popupPriorityPrefix)} ${safePriority}</p>
                    <p class="text-[11px] text-[#52636A]">${escapeHtml(t.publicMap.popupReportedPrefix)} ${safeDate}</p>
                  </div>`;
                }
          }
          wards={wards}
          selectedWardId={selectedWardId}
          onSelectWard={onSelectWard}
          userLocation={userLocation}
          userAccuracy={userAccuracy}
          flyToTarget={flyToTarget}
          fitBoundsNonce={fitBoundsNonce}
          showNavigationControl
          showCompass={explorerMode}
          attributionCompact={explorerMode}
          tileErrorMessage={t.publicMap.tileErrorNotice}
        />
      </div>

      {showLegend && !explorerMode && (
        <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-xl border border-[#123C3A]/10 bg-white px-3.5 py-2 text-xs text-[#123C3A]">
          <span className="font-semibold text-[#52636A]">
            {t.publicMap.legendTitle}
          </span>
          <ul
            aria-label={t.publicMap.legendAriaLabel}
            className="flex flex-wrap items-center gap-x-4 gap-y-1"
          >
            {PUBLIC_MAP_LAKEGLASS_LEGEND.map((item) => (
              <li key={item.status} className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="inline-block h-3 w-3 shrink-0 rounded-full shadow-xs"
                  style={{
                    backgroundColor: item.color,
                    border: `2px solid ${item.border}`,
                  }}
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
