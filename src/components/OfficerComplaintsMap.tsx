"use client";

import { useMemo } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import { LakeglassMap } from "@/components/map/LakeglassMap";
import {
  translateCategory,
  translatePriority,
  translateStatus,
} from "@/lib/i18n";
import {
  OFFICER_PRIORITY_MARKER_COLORS,
  type MapComplaintPoint,
  type MapLayerMode,
  type MapWardBoundary,
  escapeHtml,
} from "@/lib/mapStyle";
import type { Complaint } from "@/types/complaint";

export const OFFICER_PRIORITY_COLORS: Record<string, string> =
  OFFICER_PRIORITY_MARKER_COLORS;

export default function OfficerComplaintsMap({
  complaints,
  explorerMode = false,
  selectedId = null,
  onSelectComplaint,
  flyToTarget = null,
  fitBoundsNonce = 0,
  userLocation = null,
  userAccuracy = null,
  mapLayer = "map",
  wards = [],
}: {
  complaints: Complaint[];
  explorerMode?: boolean;
  selectedId?: string | null;
  onSelectComplaint?: (complaint: Complaint) => void;
  flyToTarget?: { center: [number, number]; zoom: number; nonce: number } | null;
  fitBoundsNonce?: number;
  userLocation?: [number, number] | null;
  userAccuracy?: number | null;
  mapLayer?: MapLayerMode;
  wards?: MapWardBoundary[];
}) {
  const { locale, t } = useLanguage();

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
        wardName: c.wardName,
      })),
    [complaints]
  );

  const center: [number, number] =
    points.length > 0 && !explorerMode
      ? [points[0].lat, points[0].lng]
      : [24.5854, 73.7025];

  return (
    <div
      className={
        explorerMode
          ? "relative h-full w-full overflow-hidden bg-[#EBF2EF]"
          : "relative h-[400px] w-full overflow-hidden rounded-2xl border border-[#123C3A]/10 bg-[#EBF2EF] shadow-[0_12px_36px_-18px_rgba(18,60,58,0.18)] sm:h-[520px]"
      }
    >
      <LakeglassMap
        center={center}
        zoom={13}
        mapLayer={mapLayer}
        complaints={points}
        colorMode="priority"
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
                const safeHref = `/officer/complaints/${encodeURIComponent(pt.id)}`;
                return `<div class="space-y-1.5 text-xs text-[#123C3A]">
                  <p class="font-mono font-semibold text-[#187C68]">${safeId}</p>
                  <p class="font-semibold">${safeCategory}</p>
                  <p class="text-[#52636A]">${escapeHtml(t.officer.popupStatusLabel)}: <span class="font-medium text-[#123C3A]">${safeStatus}</span> &bull; ${escapeHtml(t.officer.popupPriorityLabel)}: <span class="font-medium text-[#123C3A]">${safePriority}</span></p>
                  <a href="${safeHref}" class="inline-block pt-0.5 font-semibold text-[#187C68] underline">${escapeHtml(t.common.viewDetails)} &rarr;</a>
                </div>`;
              }
        }
        wards={wards}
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
  );
}
