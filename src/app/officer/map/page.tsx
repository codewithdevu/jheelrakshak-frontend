"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { preconnect } from "react-dom";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  Crosshair,
  Layers,
  Loader2,
  MapPin,
  RefreshCw,
  X,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { ScrollablePillBar } from "@/components/map/ScrollablePillBar";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError, complaintsApi } from "@/lib/api";
import {
  formatLocalizedReportCount,
  translateCategory,
  translatePriority,
  translateStatus,
} from "@/lib/i18n";
import {
  localizeApiError,
  localizeLakeName,
} from "@/lib/i18n/dynamicHelpers";
import {
  OFFICER_PRIORITY_MARKER_COLORS as OFFICER_PRIORITY_COLORS,
  getMapTilerKey,
} from "@/lib/mapStyle";
import type { Complaint } from "@/types/complaint";

interface LakePreset {
  id: string;
  label: string;
  center: [number, number];
  zoom: number;
}

const UDAIPUR_LAKE_PRESETS: LakePreset[] = [
  { id: "all", label: "All Lakes", center: [24.5854, 73.681], zoom: 13 },
  { id: "pichola", label: "Lake Pichola", center: [24.572, 73.6795], zoom: 14 },
  { id: "fateh-sagar", label: "Fateh Sagar", center: [24.6015, 73.6725], zoom: 14 },
  { id: "swaroop-sagar", label: "Swaroop Sagar", center: [24.5877, 73.6766], zoom: 15 },
  { id: "udai-sagar", label: "Udai Sagar", center: [24.5688, 73.8114], zoom: 14 },
];

const PRIORITY_LEGEND_KEYS = ["critical", "high", "medium", "low"] as const;

const PRIORITY_PILL_CLASSES: Record<Complaint["priority"], string> = {
  critical: "border border-red-200/90 bg-red-50/90 text-[#991B1B]",
  high: "border border-red-200/90 bg-red-50/90 text-[#991B1B]",
  medium: "border border-amber-200/90 bg-amber-50/90 text-amber-800",
  low: "border border-[#123C3A]/12 bg-[#F7F8F3] text-[#52636A]",
};

const STATUS_PILL_CLASSES: Record<Complaint["status"], string> = {
  pending: "border border-amber-200/90 bg-amber-50/90 text-amber-800",
  in_progress: "border border-[#187C68]/20 bg-[#8DDDD0]/25 text-[#123C3A]",
  resolved: "border border-[#187C68]/25 bg-[#187C68]/12 text-[#123C3A]",
};

function OfficerMapPlaceholder() {
  return (
    <div className="flex h-full w-full items-center justify-center bg-[#EBF2EF] p-6">
      <Skeleton className="h-10 w-48 rounded-full" />
    </div>
  );
}

const OfficerComplaintsMap = dynamic(
  () => import("@/components/OfficerComplaintsMap"),
  {
    ssr: false,
    loading: () => <OfficerMapPlaceholder />,
  }
);

export default function OfficerMapPage() {
  const { refreshAuth } = useAuth();
  const { locale, t } = useLanguage();
  const localeRef = useRef(locale);
  const unavailableRef = useRef(t.common.unavailable);

  useEffect(() => {
    localeRef.current = locale;
    unavailableRef.current = t.common.unavailable;
  }, [locale, t.common.unavailable]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeLakeId, setActiveLakeId] = useState<string>("all");
  const [flyToTarget, setFlyToTarget] = useState<{
    center: [number, number];
    zoom: number;
    nonce: number;
  } | null>(null);
  const [selectedComplaint, setSelectedComplaint] = useState<Complaint | null>(
    null
  );
  const [userLocation, setUserLocation] = useState<[number, number] | null>(
    null
  );
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [mapLayer, setMapLayer] = useState<"map" | "satellite">("map");

  const dateLocale = locale === "hi" ? "hi-IN" : "en-IN";

  if (getMapTilerKey()) {
    preconnect("https://api.maptiler.com", { crossOrigin: "anonymous" });
  }

  const loadMap = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await complaintsApi.getAssigned({
        status: status || undefined,
      });
      setComplaints(res.data.complaints);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        void refreshAuth();
        return;
      }
      setError(
        localizeApiError(localeRef.current, err, unavailableRef.current)
      );
    } finally {
      setLoading(false);
    }
  }, [status, refreshAuth]);

  useEffect(() => {
    let active = true;
    complaintsApi
      .getAssigned({ status: status || undefined })
      .then((res) => {
        if (!active) return;
        setComplaints(res.data.complaints);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401) {
          void refreshAuth();
          return;
        }
        setError(
          localizeApiError(localeRef.current, err, unavailableRef.current)
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [status, refreshAuth]);

  function handleLakeJump(lake: LakePreset) {
    setActiveLakeId(lake.id);
    setFlyToTarget((prev) => ({
      center: lake.center,
      zoom: lake.zoom,
      nonce: (prev?.nonce ?? 0) + 1,
    }));
  }

  function handleStatusToggle(nextStatus: string) {
    setLoading(true);
    setError(null);
    setSelectedComplaint(null);
    setStatus((prev) => (prev === nextStatus ? "" : nextStatus));
  }

  function handleLocateMe() {
    setLocationError(null);
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setLocationError(t.publicMap.locationDeniedError);
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords: [number, number] = [
          pos.coords.latitude,
          pos.coords.longitude,
        ];
        setUserLocation(coords);
        setActiveLakeId("");
        setFlyToTarget((prev) => ({
          center: coords,
          zoom: 15,
          nonce: (prev?.nonce ?? 0) + 1,
        }));
        setLocating(false);
      },
      () => {
        setLocating(false);
        setLocationError(t.publicMap.locationDeniedError);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  function handleSelectComplaint(complaint: Complaint) {
    setSelectedComplaint(complaint);
    setFlyToTarget((prev) => ({
      center: [
        complaint.location.coordinates[1],
        complaint.location.coordinates[0],
      ],
      zoom: 15,
      nonce: (prev?.nonce ?? 0) + 1,
    }));
  }

  const statusButtons = [
    { key: "pending", label: t.publicMap.statusOpen },
    { key: "in_progress", label: translateStatus(locale, "in_progress") },
    { key: "resolved", label: translateStatus(locale, "resolved") },
  ];

  return (
    <div className="relative h-[calc(100dvh-88px)] min-h-[380px] w-full overflow-hidden rounded-2xl border border-[#123C3A]/10 bg-[#EBF2EF] shadow-[0_12px_36px_-18px_rgba(18,60,58,0.18)]">
      {/* Map Layer */}
      {error ? (
        <div
          role="alert"
          className="flex h-full w-full flex-col items-center justify-center gap-4 bg-[#F7F8F3] px-6 text-center"
        >
          <AlertCircle
            className="h-8 w-8 text-[#991B1B]"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <p className="text-sm text-[#52636A]">{error}</p>
          <button
            type="button"
            onClick={loadMap}
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-[#123C3A] px-5 text-xs font-medium text-white transition-colors hover:bg-[#187C68]"
          >
            <RefreshCw
              className="h-[18px] w-[18px] shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>{t.common.retry}</span>
          </button>
        </div>
      ) : (
        <OfficerComplaintsMap
          complaints={complaints}
          explorerMode
          selectedId={selectedComplaint?._id ?? null}
          onSelectComplaint={handleSelectComplaint}
          flyToTarget={flyToTarget}
          userLocation={userLocation}
          mapLayer={mapLayer}
        />
      )}

      {/* Floating Top Control Bar */}
      <div className="pointer-events-none absolute left-3 right-3 top-3 z-[400] flex flex-col gap-2 md:left-4 md:right-4 md:top-4 md:flex-row md:items-center md:justify-between md:gap-3">
        {/* Left: Lake Quick-Jump Pills */}
        <ScrollablePillBar
          ariaLabel={t.publicMap.allLakes}
          trackClassName="gap-1.5"
        >
          {UDAIPUR_LAKE_PRESETS.map((lake) => {
            const label = localizeLakeName(locale, lake.id);
            const active = activeLakeId === lake.id;
            return (
              <button
                key={lake.id}
                type="button"
                aria-pressed={active}
                onClick={(e) => {
                  e.currentTarget.scrollIntoView({
                    behavior: "smooth",
                    inline: "nearest",
                    block: "nearest",
                  });
                  handleLakeJump(lake);
                }}
                className={`shrink-0 cursor-pointer whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68] ${
                  active
                    ? "bg-[#123C3A] text-white shadow-xs"
                    : "text-[#52636A] hover:bg-[#8DDDD0]/20 hover:text-[#123C3A]"
                }`}
              >
                {label}
              </button>
            );
          })}
        </ScrollablePillBar>

        {/* Right: Status Filter Toggles + My Location GPS */}
        <div className="pointer-events-auto flex min-w-0 max-w-full shrink-0 flex-nowrap items-center gap-1.5">
          <ScrollablePillBar
            role="group"
            ariaLabel={t.officer.statusFilterLabel}
            trackClassName="gap-1"
          >
            {statusButtons.map((btn) => {
              const active = status === btn.key;
              return (
                <button
                  key={btn.key}
                  type="button"
                  aria-pressed={active}
                  onClick={(e) => {
                    e.currentTarget.scrollIntoView({
                      behavior: "smooth",
                      inline: "nearest",
                      block: "nearest",
                    });
                    handleStatusToggle(btn.key);
                  }}
                  className={`shrink-0 cursor-pointer whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68] ${
                    active
                      ? "bg-[#187C68] text-white"
                      : "text-[#52636A] hover:bg-[#8DDDD0]/20 hover:text-[#123C3A]"
                  }`}
                >
                  {btn.label}
                </button>
              );
            })}
          </ScrollablePillBar>

          <button
            type="button"
            onClick={handleLocateMe}
            disabled={locating}
            aria-label={t.publicMap.myLocation}
            title={t.publicMap.myLocation}
            className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#123C3A]/10 bg-white/80 text-[#123C3A] shadow-sm backdrop-blur-md transition-colors hover:bg-white hover:text-[#187C68] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68] disabled:opacity-60"
          >
            {locating ? (
              <Loader2
                className="h-[18px] w-[18px] shrink-0 animate-spin"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            ) : (
              <Crosshair
                className="h-[18px] w-[18px] shrink-0"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            )}
          </button>
        </div>
      </div>

      {/* Dismissible Geolocation Error Banner (only when triggered) */}
      {locationError && (
        <div
          role="alert"
          className="pointer-events-auto absolute left-3 right-3 top-[106px] z-[400] flex items-start justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50/95 px-3 py-2 text-[11px] font-medium text-amber-900 shadow-sm backdrop-blur-md md:left-4 md:right-auto md:top-[68px] md:max-w-md"
        >
          <span className="min-w-0 break-words leading-snug">{locationError}</span>
          <button
            type="button"
            onClick={() => setLocationError(null)}
            aria-label={t.publicMap.dismissNotice}
            className="inline-flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-full opacity-75 transition-opacity hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Compact Map / Satellite Layer Toggle */}
      <button
        type="button"
        onClick={() =>
          setMapLayer((prev) => (prev === "map" ? "satellite" : "map"))
        }
        aria-label={t.publicMap.layerToggleAriaLabel}
        aria-pressed={mapLayer === "satellite"}
        title={t.publicMap.layerToggleAriaLabel}
        className="pointer-events-auto absolute bottom-[164px] right-3 z-[400] inline-flex h-[38px] cursor-pointer items-center gap-1.5 rounded-[12px] border border-[#123C3A]/12 bg-white/94 px-2.5 text-[11px] font-semibold text-[#123C3A] shadow-[0_6px_18px_-6px_rgba(18,60,58,0.2)] transition-colors hover:border-[#187C68]/40 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68] sm:h-[34px]"
      >
        <Layers
          className="h-3.5 w-3.5 shrink-0 text-[#187C68]"
          strokeWidth={2}
          aria-hidden="true"
        />
        <span className="whitespace-nowrap">
          {mapLayer === "map"
            ? t.publicMap.layerSatellite
            : t.publicMap.layerMap}
        </span>
      </button>

      {/* Floating Bottom-Left Priority Legend + Inline Count */}
      <div
        aria-label={t.officer.priorityLegendTitle}
        className="pointer-events-auto absolute bottom-12 left-2.5 z-[400] max-w-[calc(100%-3.5rem)] overflow-hidden rounded-xl border border-[#123C3A]/10 bg-white/94 px-2 py-1 text-[10px] text-[#52636A] shadow-sm sm:bottom-4 sm:left-4 sm:max-w-[calc(100%-17.5rem)] sm:px-3 sm:py-2 sm:text-[11px] lg:max-w-[calc(100%-18.5rem)]"
      >
        <div className="jr-no-scrollbar flex flex-nowrap items-center gap-x-1 overflow-x-auto whitespace-nowrap sm:gap-x-2.5">
          {PRIORITY_LEGEND_KEYS.map((key) => (
            <span
              key={key}
              className="inline-flex shrink-0 items-center gap-1"
            >
              <span
                className="inline-block h-2.5 w-2.5 shrink-0 rounded-full border border-white shadow-xs"
                style={{ backgroundColor: OFFICER_PRIORITY_COLORS[key] }}
                aria-hidden="true"
              />
              <span>{translatePriority(locale, key)}</span>
            </span>
          ))}
          <span
            aria-hidden="true"
            className="h-3 w-px shrink-0 bg-[#123C3A]/15"
          />
          <span
            role="status"
            aria-live="polite"
            className="shrink-0 font-semibold text-[#123C3A] tabular-nums"
          >
            {loading
              ? t.officer.loadingMarkers
              : formatLocalizedReportCount(locale, complaints.length)}
          </span>
        </div>
      </div>

      {/* Selected Pin Slide-Over Detail Card */}
      {selectedComplaint && (
        <aside
          aria-label={t.officer.closeComplaintDetailAria.replace(
            "{id}",
            selectedComplaint.complaintId
          )}
          className="jr-fade-in absolute bottom-3 left-3 right-3 z-[450] max-h-[60dvh] overflow-y-auto rounded-2xl border border-[#123C3A]/10 bg-white/92 p-4 shadow-[0_18px_46px_-14px_rgba(18,60,58,0.28)] backdrop-blur-lg md:bottom-auto md:left-auto md:right-4 md:top-[68px] md:max-h-[calc(100%-84px)] md:w-[320px] md:max-w-[calc(100%-2rem)]"
        >
          <button
            type="button"
            onClick={() => setSelectedComplaint(null)}
            aria-label={t.publicMap.closeDetail}
            className="absolute right-3 top-3 z-10 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/90 text-[#123C3A] shadow-xs backdrop-blur-sm transition-colors hover:bg-[#F7F8F3]"
          >
            <X
              className="h-[18px] w-[18px] shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </button>

          {selectedComplaint.beforeImage && (
            <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-[#123C3A]/10 bg-[#F7F8F3]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={selectedComplaint.beforeImage}
                alt={t.officer.citizenEvidenceAlt}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover"
              />
              {selectedComplaint.wardName && (
                <span className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-0.5 text-[10px] font-semibold text-[#123C3A] backdrop-blur-sm">
                  <MapPin
                    className="h-3 w-3 shrink-0 text-[#187C68]"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                  <span>{selectedComplaint.wardName}</span>
                </span>
              )}
            </div>
          )}

          <div className="mt-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                  STATUS_PILL_CLASSES[selectedComplaint.status] ??
                  STATUS_PILL_CLASSES.pending
                }`}
              >
                {translateStatus(locale, selectedComplaint.status)}
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                  PRIORITY_PILL_CLASSES[selectedComplaint.priority] ??
                  PRIORITY_PILL_CLASSES.low
                }`}
              >
                {translatePriority(locale, selectedComplaint.priority)}
              </span>
            </div>

            <div>
              <h2 className="jr-sans text-base font-semibold tracking-tight text-[#123C3A]">
                {translateCategory(locale, selectedComplaint.category)}
              </h2>
              <p className="font-mono text-xs font-medium text-[#187C68] tabular-nums">
                {selectedComplaint.complaintId}
              </p>
            </div>

            {selectedComplaint.description && (
              <p className="line-clamp-2 text-xs leading-relaxed text-[#52636A]">
                {selectedComplaint.description}
              </p>
            )}

            <p className="inline-flex items-center gap-1.5 text-xs text-[#52636A] tabular-nums">
              <Calendar
                className="h-3.5 w-3.5 shrink-0"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>
                {t.publicMap.popupReportedPrefix}{" "}
                {new Date(selectedComplaint.createdAt).toLocaleDateString(
                  dateLocale
                )}
              </span>
            </p>

            <Link
              href={`/officer/complaints/${selectedComplaint._id}`}
              className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full bg-[#123C3A] px-4 text-xs font-medium text-white transition-colors hover:bg-[#187C68] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]"
            >
              <span>{t.publicMap.viewFullReport}</span>
              <ArrowRight
                className="h-[18px] w-[18px] shrink-0"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </Link>
          </div>
        </aside>
      )}
    </div>
  );
}
