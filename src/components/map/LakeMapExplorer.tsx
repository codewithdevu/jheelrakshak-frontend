"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { preconnect } from "react-dom";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  Crosshair,
  Info,
  Layers,
  Loader2,
  MapPin,
  RefreshCw,
  ShieldCheck,
  X,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { ScrollablePillBar } from "@/components/map/ScrollablePillBar";
import { Skeleton } from "@/components/ui/skeleton";
import { PublicComplaint, publicApi } from "@/lib/api";
import {
  formatLocalizedDistance,
  localizeApiError,
  localizeLakeName,
} from "@/lib/i18n/dynamicHelpers";
import {
  formatLocalizedReportCount,
  translateCategory,
  translatePriority,
  translateStatus,
} from "@/lib/i18n";
import { getMapTilerKey } from "@/lib/mapStyle";
import { resolvePublicMapViewState } from "@/lib/publicMapState";

interface LakePreset {
  id: string;
  label: string;
  center: [number, number];
  zoom: number;
  image: string;
}

const UDAIPUR_LAKE_PRESETS: LakePreset[] = [
  {
    id: "all",
    label: "All Lakes",
    center: [24.5854, 73.681],
    zoom: 13,
    image: "/images/fateh-sagar-lake-udaipur.jpeg",
  },
  {
    id: "pichola",
    label: "Lake Pichola",
    center: [24.572, 73.6795],
    zoom: 14,
    image: "/images/city-palace-lake-pichola.jpg",
  },
  {
    id: "fateh-sagar",
    label: "Fateh Sagar",
    center: [24.6015, 73.6725],
    zoom: 14,
    image: "/images/fateh-sagar-lake-udaipur.jpeg",
  },
  {
    id: "swaroop-sagar",
    label: "Swaroop Sagar",
    center: [24.5877, 73.6766],
    zoom: 15,
    image: "/images/jag-mandir-sunset.jpg",
  },
  {
    id: "udai-sagar",
    label: "Udai Sagar",
    center: [24.5688, 73.8114],
    zoom: 14,
    image: "/images/fateh-sagar-lake-udaipur.jpeg",
  },
];

function getNearestLakeBasin(lat: number, lng: number): LakePreset {
  const candidates = UDAIPUR_LAKE_PRESETS.slice(1);
  let best = candidates[0];
  let bestDist = Infinity;
  for (const lake of candidates) {
    const dLat = lake.center[0] - lat;
    const dLng = lake.center[1] - lng;
    const dist = dLat * dLat + dLng * dLng;
    if (dist < bestDist) {
      bestDist = dist;
      best = lake;
    }
  }
  return best;
}

function getStatusPillClass(status: PublicComplaint["status"]): string {
  if (status === "resolved") {
    return "border border-[#187C68]/25 bg-[#8DDDD0]/35 text-[#123C3A]";
  }
  if (status === "in_progress") {
    return "border border-[#187C68]/30 bg-[#187C68]/15 text-[#123C3A]";
  }
  return "border border-[#123C3A]/20 bg-[#123C3A]/10 text-[#123C3A]";
}

function ExplorerMapSkeleton() {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center bg-[#EBF2EF] p-6">
      <Skeleton className="h-10 w-48 rounded-full" />
    </div>
  );
}

const PublicComplaintsMap = dynamic(
  () => import("@/components/PublicComplaintsMap"),
  {
    ssr: false,
    loading: () => <ExplorerMapSkeleton />,
  }
);

export interface LakeMapExplorerProps {
  /** Height utility class controlling the outer map frame height. */
  heightClass?: string;
}

export function LakeMapExplorer({
  heightClass = "h-[calc(100dvh-84px)] min-h-[380px]",
}: LakeMapExplorerProps) {
  const { locale, t } = useLanguage();
  const [complaints, setComplaints] = useState<PublicComplaint[]>([]);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const [activeLakeId, setActiveLakeId] = useState<string>("all");
  const [flyToTarget, setFlyToTarget] = useState<{
    center: [number, number];
    zoom: number;
    nonce: number;
  } | null>(null);
  const [selectedComplaint, setSelectedComplaint] =
    useState<PublicComplaint | null>(null);
  const [userLocation, setUserLocation] = useState<[number, number] | null>(
    null
  );
  const [userAccuracy, setUserAccuracy] = useState<number | null>(null);
  const [mapLayer, setMapLayer] = useState<"map" | "satellite">("map");
  const [locating, setLocating] = useState(false);
  const [locationNotice, setLocationNotice] = useState<{
    kind: "error" | "warning";
    message: string;
  } | null>(null);
  const watchIdRef = useRef<number | null>(null);
  const watchTimerRef = useRef<number | null>(null);
  const bestFixRef = useRef<GeolocationPosition | null>(null);

  function stopLocationWatch() {
    if (
      watchIdRef.current !== null &&
      typeof navigator !== "undefined" &&
      "geolocation" in navigator
    ) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    if (watchTimerRef.current !== null) {
      window.clearTimeout(watchTimerRef.current);
      watchTimerRef.current = null;
    }
  }

  useEffect(() => {
    return () => {
      stopLocationWatch();
    };
  }, []);

  const dateLocale = locale === "hi" ? "hi-IN" : "en-IN";

  if (getMapTilerKey()) {
    preconnect("https://api.maptiler.com", { crossOrigin: "anonymous" });
  }

  useEffect(() => {
    let active = true;
    publicApi
      .getComplaints({
        status: status || undefined,
      })
      .then((res) => {
        if (!active) return;
        setComplaints(res.data.complaints);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(localizeApiError(locale, err, t.publicMap.errorTitle));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [locale, status, reloadNonce, t.publicMap.errorTitle]);

  const viewState = resolvePublicMapViewState({
    loading,
    error,
    count: complaints.length,
    hasActiveFilters: Boolean(status),
  });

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

  function applyResolvedPosition(pos: GeolocationPosition) {
    const accuracy = Math.round(pos.coords.accuracy);
    setLocating(false);

    if (accuracy > 1500) {
      const formatted = formatLocalizedDistance(locale, accuracy);
      setUserLocation(null);
      setUserAccuracy(null);
      setLocationNotice({
        kind: "warning",
        message: t.publicMap.locationLowAccuracyWarning.replace(
          "{accuracy}",
          formatted
        ),
      });
      return;
    }

    const coords: [number, number] = [
      pos.coords.latitude,
      pos.coords.longitude,
    ];
    setUserLocation(coords);
    setUserAccuracy(accuracy);
    setActiveLakeId("");
    setFlyToTarget((prev) => ({
      center: coords,
      zoom: 15,
      nonce: (prev?.nonce ?? 0) + 1,
    }));
  }

  function handleLocateMe() {
    stopLocationWatch();
    bestFixRef.current = null;
    setLocationNotice(null);

    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setLocationNotice({
        kind: "error",
        message: t.publicMap.locationUnavailableError,
      });
      return;
    }

    setLocating(true);

    // Watch briefly (up to 8s) so coarse/cached IP readings can refine to GPS (<= 100m).
    watchTimerRef.current = window.setTimeout(() => {
      const best = bestFixRef.current;
      stopLocationWatch();
      if (best) {
        applyResolvedPosition(best);
      } else {
        setLocating(false);
        setLocationNotice({
          kind: "error",
          message: t.publicMap.locationTimeoutError,
        });
      }
    }, 8000);

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        if (
          !bestFixRef.current ||
          pos.coords.accuracy < bestFixRef.current.coords.accuracy
        ) {
          bestFixRef.current = pos;
        }
        if (pos.coords.accuracy <= 100) {
          stopLocationWatch();
          applyResolvedPosition(pos);
        }
      },
      (geoErr) => {
        stopLocationWatch();
        if (bestFixRef.current) {
          applyResolvedPosition(bestFixRef.current);
          return;
        }
        setLocating(false);
        const message =
          geoErr.code === geoErr.PERMISSION_DENIED
            ? t.publicMap.locationDeniedError
            : geoErr.code === geoErr.TIMEOUT
              ? t.publicMap.locationTimeoutError
              : t.publicMap.locationUnavailableError;
        setLocationNotice({ kind: "error", message });
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  }

  const handleSelectComplaint = useCallback((complaint: PublicComplaint) => {
    setSelectedComplaint(complaint);
    setFlyToTarget((prev) => ({
      center: [
        complaint.location.coordinates[1],
        complaint.location.coordinates[0],
      ],
      zoom: 15,
      nonce: (prev?.nonce ?? 0) + 1,
    }));
  }, []);

  function handleRetry() {
    setLoading(true);
    setError(null);
    setReloadNonce((prev) => prev + 1);
  }

  const statusButtons = [
    { key: "pending", label: t.publicMap.statusOpen },
    { key: "in_progress", label: translateStatus(locale, "in_progress") },
    { key: "resolved", label: translateStatus(locale, "resolved") },
  ];

  const nearestLake = selectedComplaint
    ? getNearestLakeBasin(
        selectedComplaint.location.coordinates[1],
        selectedComplaint.location.coordinates[0]
      )
    : null;

  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl border border-[#123C3A]/10 bg-[#EBF2EF] shadow-[0_12px_36px_-18px_rgba(18,60,58,0.18)] ${heightClass}`}
    >
      {/* Map layer */}
      {viewState.status === "error" ? (
        <div
          role="alert"
          className="flex h-full w-full flex-col items-center justify-center gap-4 bg-[#F7F8F3] px-6 text-center"
        >
          <AlertCircle
            className="h-8 w-8 text-[#B42318]"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <div className="space-y-1">
            <p className="text-base font-semibold text-[#123C3A]">
              {t.publicMap.errorTitle}
            </p>
            <p className="text-sm text-[#52636A]">{viewState.message}</p>
          </div>
          <button
            type="button"
            onClick={handleRetry}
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
        <PublicComplaintsMap
          complaints={complaints}
          heightClass="h-full"
          showLegend={false}
          explorerMode
          selectedId={selectedComplaint?._id ?? null}
          onSelectComplaint={handleSelectComplaint}
          flyToTarget={flyToTarget}
          userLocation={userLocation}
          userAccuracy={userAccuracy}
          mapLayer={mapLayer}
        />
      )}

      {/* Floating Top Control Bar */}
      <div className="pointer-events-none absolute left-3 right-3 top-3 z-[400] flex flex-col gap-2 md:left-4 md:right-4 md:top-4 md:flex-row md:items-center md:justify-between md:gap-3">
        {/* Left: Lake Quick-Jump Pills (inner scroll track keeps equal left/right outer gutters) */}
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
        <div className="pointer-events-auto flex min-w-0 max-w-full flex-nowrap items-center gap-2 md:shrink-0">
          <ScrollablePillBar
            role="group"
            ariaLabel={t.publicMap.statusLabel}
            className="min-w-0 flex-1 md:flex-initial"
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
            className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#123C3A]/10 bg-white/85 text-[#123C3A] shadow-sm backdrop-blur-md transition-colors hover:bg-white hover:text-[#187C68] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68] disabled:opacity-60"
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

      {/* Dismissible geolocation warning/error toast (only visible when triggered) */}
      {locationNotice && (
        <div
          role="alert"
          className={`pointer-events-auto absolute left-3 right-3 top-[106px] z-[400] flex items-start justify-between gap-2 rounded-2xl border px-3 py-2 text-[11px] font-medium shadow-sm backdrop-blur-md md:left-4 md:right-auto md:top-[68px] md:max-w-md ${
            locationNotice.kind === "warning"
              ? "border-amber-200 bg-amber-50/95 text-amber-900"
              : "border-red-200 bg-red-50/95 text-red-900"
          }`}
        >
          <span className="leading-snug">{locationNotice.message}</span>
          <button
            type="button"
            onClick={() => setLocationNotice(null)}
            aria-label={t.publicMap.dismissNotice}
            className="inline-flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-full opacity-75 transition-opacity hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Compact Map / Satellite Layer Toggle (bottom-right above MapLibre zoom + compass controls) */}
      <button
        type="button"
        onClick={() =>
          setMapLayer((prev) => (prev === "map" ? "satellite" : "map"))
        }
        aria-label={t.publicMap.layerToggleAriaLabel}
        aria-pressed={mapLayer === "satellite"}
        title={t.publicMap.layerToggleAriaLabel}
        className="pointer-events-auto absolute bottom-[164px] right-3 z-[400] inline-flex h-[34px] cursor-pointer items-center gap-1.5 rounded-[12px] border border-[#123C3A]/12 bg-white/94 px-2.5 text-[11px] font-semibold text-[#123C3A] shadow-[0_6px_18px_-6px_rgba(18,60,58,0.2)] transition-colors hover:border-[#187C68]/40 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]"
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

      {/* Compact Single-Line Bottom-Left Legend + Inline Report Count */}
      <div className="pointer-events-auto absolute bottom-12 left-2.5 z-[400] max-w-[calc(100%-3.5rem)] overflow-hidden rounded-xl border border-[#123C3A]/10 bg-white/94 px-2 py-1 text-[10px] text-[#52636A] shadow-sm sm:bottom-4 sm:left-4 sm:max-w-[calc(100%-17.5rem)] sm:px-3 sm:py-2 sm:text-[11px] lg:max-w-[calc(100%-18.5rem)]">
        <div className="jr-no-scrollbar flex flex-nowrap items-center gap-x-1 overflow-x-auto whitespace-nowrap sm:gap-x-2.5">
          <ul
            aria-label={t.publicMap.legendAriaLabel}
            className="flex shrink-0 flex-nowrap items-center gap-x-1 whitespace-nowrap sm:gap-x-2.5"
          >
            <li className="inline-flex shrink-0 items-center gap-1">
              <span
                aria-hidden="true"
                className="inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-[#D97706] ring-1 ring-white"
              />
              <span className="sm:hidden">{t.publicMap.legendOpenShort}</span>
              <span className="hidden sm:inline">
                {t.publicMap.legendOpenCritical}
              </span>
            </li>
            <li className="inline-flex shrink-0 items-center gap-1">
              <span
                aria-hidden="true"
                className="inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-[#123C3A] ring-1 ring-white"
              />
              <span>{translateStatus(locale, "in_progress")}</span>
            </li>
            <li className="inline-flex shrink-0 items-center gap-1">
              <span
                aria-hidden="true"
                className="inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-[#187C68] ring-1 ring-[#8DDDD0]"
              />
              <span>{translateStatus(locale, "resolved")}</span>
            </li>
          </ul>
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
              ? t.publicMap.loadingReports
              : formatLocalizedReportCount(locale, complaints.length)}
          </span>
        </div>
        <p className="mt-1 hidden max-w-[540px] items-start gap-1 text-[10px] leading-snug text-[#52636A]/85 sm:flex">
          <Info
            className="mt-0.5 h-3 w-3 shrink-0 text-[#187C68]"
            aria-hidden="true"
          />
          <span>{t.publicMap.disclaimer}</span>
        </p>
      </div>

      {/* Selected Pin Slide-Over Detail Card (Desktop right edge / Mobile bottom sheet) */}
      {selectedComplaint && (
        <aside
          aria-label={selectedComplaint.complaintId}
          className="jr-fade-in absolute bottom-3 left-3 right-3 z-[450] rounded-2xl border border-[#123C3A]/10 bg-white/92 p-4 shadow-[0_18px_46px_-14px_rgba(18,60,58,0.28)] backdrop-blur-lg md:bottom-auto md:left-auto md:right-4 md:top-[68px] md:w-[320px] md:max-w-[calc(100%-2rem)]"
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

          <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-[#8DDDD0]/20">
            {nearestLake ? (
              <Image
                src={nearestLake.image}
                alt={localizeLakeName(locale, nearestLake.id)}
                fill
                sizes="320px"
                className="object-cover"
              />
            ) : null}
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-[linear-gradient(180deg,rgba(18,60,58,0.08)_0%,rgba(18,60,58,0.58)_100%)]"
            />
            <span className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-0.5 text-[10px] font-semibold text-[#123C3A] backdrop-blur-sm">
              <MapPin
                className="h-3 w-3 shrink-0 text-[#187C68]"
                strokeWidth={2}
                aria-hidden="true"
              />
              <span>
                {nearestLake
                  ? localizeLakeName(locale, nearestLake.id)
                  : t.citizen.locationUdaipur}
              </span>
            </span>
          </div>

          <div className="mt-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${getStatusPillClass(
                  selectedComplaint.status
                )}`}
              >
                {translateStatus(locale, selectedComplaint.status)}
              </span>
              <span className="rounded-full border border-[#123C3A]/10 bg-[#F7F8F3] px-2.5 py-0.5 text-[11px] font-medium text-[#52636A]">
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

            <div className="space-y-1 text-xs text-[#52636A]">
              <p className="inline-flex items-center gap-1.5 tabular-nums">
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
              {selectedComplaint.resolvedAt && (
                <p className="flex items-center gap-1.5 tabular-nums text-[#187C68]">
                  <ShieldCheck
                    className="h-3.5 w-3.5 shrink-0"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span>
                    {t.publicMap.resolvedOnPrefix}{" "}
                    {new Date(selectedComplaint.resolvedAt).toLocaleDateString(
                      dateLocale
                    )}
                  </span>
                </p>
              )}
            </div>

            <p className="rounded-xl bg-[#F7F8F3] px-3 py-2 text-[11px] leading-relaxed text-[#52636A]">
              {t.publicMap.anonymizedNote}
            </p>

            <Link
              href={`/citizen/complaints/${selectedComplaint._id}`}
              className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full bg-[#123C3A] px-4 text-xs font-medium text-white transition-colors hover:bg-[#187C68] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]"
            >
              <span>{t.publicMap.viewFullReport}</span>
              <ArrowRight
                className="h-4 w-4 shrink-0"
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
