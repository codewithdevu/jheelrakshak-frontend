"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Clock,
  Flame,
  MapPin,
  RefreshCw,
  TrendingUp,
} from "lucide-react";
import { AnimatedCounter } from "@/components/AnimatedCounter";
import { useAuth } from "@/components/AuthProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { AdminAnalytics, ApiError, adminApi } from "@/lib/api";
import {
  formatLocalizedReportCount,
  translateCategory,
  translatePriority,
  translateStatus,
} from "@/lib/i18n";
import { localizeApiError } from "@/lib/i18n/dynamicHelpers";
import { getSocket } from "@/lib/socket";

function getStatusPillClass(status: string): string {
  if (status === "resolved") {
    return "border border-[#187C68]/25 bg-[#187C68]/12 text-[#123C3A]";
  }
  if (status === "in_progress") {
    return "border border-[#187C68]/20 bg-[#8DDDD0]/25 text-[#123C3A]";
  }
  return "border border-amber-200/90 bg-amber-50/90 text-amber-800";
}

export default function AdminDashboardPage() {
  const { refreshAuth } = useAuth();
  const { locale, t } = useLanguage();
  const [data, setData] = useState<AdminAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const dateLocale = locale === "hi" ? "hi-IN" : "en-IN";
  const localeRef = useRef(locale);
  const unavailableRef = useRef(t.common.unavailable);
  useEffect(() => {
    localeRef.current = locale;
    unavailableRef.current = t.common.unavailable;
  }, [locale, t.common.unavailable]);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.getAnalytics();
      setData(res.data);
      setError(null);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        void refreshAuth();
        return;
      }
      setError(localizeApiError(localeRef.current, err, unavailableRef.current));
    } finally {
      setLoading(false);
    }
  }, [refreshAuth]);

  useEffect(() => {
    let active = true;
    let refreshTimer: ReturnType<typeof setTimeout> | null = null;
    function load() {
      adminApi
        .getAnalytics()
        .then((res) => {
          if (!active) return;
          setData(res.data);
          setError(null);
        })
        .catch((err) => {
          if (!active) return;
          if (err instanceof ApiError && err.status === 401) {
            void refreshAuth();
            return;
          }
          const msg = localizeApiError(
            localeRef.current,
            err,
            unavailableRef.current
          );
          setError(msg);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }

    load();
    const socket = getSocket();
    let hasConnectedOnce = socket.connected;
    const scheduleRefresh = () => {
      if (refreshTimer) return;
      refreshTimer = setTimeout(() => {
        refreshTimer = null;
        load();
      }, 300);
    };
    const onReconnect = () => {
      if (!hasConnectedOnce) {
        hasConnectedOnce = true;
        return;
      }
      scheduleRefresh();
    };
    socket.on("connect", onReconnect);
    socket.on("complaint.received", scheduleRefresh);
    socket.on("complaint.assigned", scheduleRefresh);
    socket.on("complaint.manual_review_required", scheduleRefresh);
    socket.on("complaint.status_updated", scheduleRefresh);

    return () => {
      active = false;
      if (refreshTimer) clearTimeout(refreshTimer);
      socket.off("connect", onReconnect);
      socket.off("complaint.received", scheduleRefresh);
      socket.off("complaint.assigned", scheduleRefresh);
      socket.off("complaint.manual_review_required", scheduleRefresh);
      socket.off("complaint.status_updated", scheduleRefresh);
    };
  }, [refreshAuth]);

  const s = data?.summary;
  const officialWardStats =
    data?.wardStats.filter((w) => w._id !== null && w.isDemo !== true) ?? [];
  const demoZoneStats =
    data?.wardStats.filter((w) => w._id !== null && w.isDemo === true) ?? [];
  const unassignedWardStats =
    data?.wardStats.filter((w) => w._id === null) ?? [];

  const highPriorityCount = s?.highPriority ?? 0;

  function renderWardBar(
    w: AdminAnalytics["wardStats"][number],
    key: string,
    fillClass: string,
    badge?: React.ReactNode
  ) {
    const pct = s?.total ? Math.round((w.total / s.total) * 100) : 0;
    const summaryLabel = t.admin.wardStatsSummary
      .replace("{total}", String(w.total))
      .replace("{resolved}", String(w.resolved));

    return (
      <div key={key} className="space-y-2 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-[#123C3A]">{w.wardName}</span>
            {badge}
          </div>
          <div className="flex items-center gap-2 text-xs font-medium text-[#52636A] tabular-nums">
            <span>{summaryLabel}</span>
            <span className="rounded-full bg-[#123C3A]/6 px-2 py-0.5 text-[11px] font-semibold text-[#123C3A]">
              {pct}%
            </span>
          </div>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#123C3A]/10">
          <div
            className={`h-full rounded-full transition-all duration-500 ${fillClass}`}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header — clean spacious jr-sans title (nav CTAs live in sidebar) */}
      <header className="min-w-0 space-y-1">
        <h1 className="jr-sans text-2xl font-semibold tracking-tight text-[#123C3A] sm:text-[28px]">
          {t.admin.dashboardTitle}
        </h1>
        <p className="break-words text-sm text-[#52636A]">{t.admin.dashboardSubtitle}</p>
      </header>

      {error && (
        <div
          role="alert"
          className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-red-200/90 bg-red-50/85 p-4 text-sm text-[#991B1B] sm:flex-row sm:items-center"
        >
          <span className="flex min-w-0 items-start gap-2">
            <AlertCircle
              className="mt-0.5 h-[18px] w-[18px] shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span className="min-w-0 break-words">{error}</span>
          </span>
          <button
            type="button"
            onClick={loadAnalytics}
            className="inline-flex h-10 w-full shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-red-200 bg-white px-4 text-xs font-medium text-[#991B1B] transition-colors hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68] sm:h-9 sm:w-auto"
          >
            <RefreshCw
              className="h-[18px] w-[18px] shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>{t.common.retry}</span>
          </button>
        </div>
      )}

      {/* 4 Uniform Equal-Height Lakeglass Bento KPI Cards */}
      <section
        aria-label={t.admin.dashboardTitle}
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {/* 1. Total Complaints */}
        <div className="flex h-full items-center gap-3.5 rounded-2xl border border-[#123C3A]/12 bg-gradient-to-br from-[#8DDDD0]/28 via-white/95 to-white p-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md sm:items-start sm:gap-4 sm:p-5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#123C3A] shadow-sm ring-1 ring-[#123C3A]/8">
            <ClipboardList
              className="h-[18px] w-[18px] shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </span>
          <div className="min-w-0 flex-1 space-y-1">
            <p className="jr-sans truncate text-xs font-medium text-[#52636A]">
              {t.admin.totalComplaints}
            </p>
            {loading ? (
              <Skeleton className="h-9 w-14 rounded-md" />
            ) : (
              <p className="jr-sans text-2xl font-bold leading-tight tracking-tight text-[#123C3A] tabular-nums sm:text-3xl">
                <AnimatedCounter value={s?.total ?? 0} />
              </p>
            )}
            <div className="jr-sans flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#52636A]">
              <span>
                {t.admin.awaitingReview}{" "}
                <Link
                  href="/admin/manual-review"
                  className="font-semibold text-[#187C68] underline-offset-2 hover:underline tabular-nums"
                >
                  {loading ? "—" : s?.manualReview ?? 0}
                </Link>
              </span>
              {!loading && (s?.demoFallback ?? 0) > 0 && (
                <span className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full border border-[#123C3A]/10 bg-white/90 px-2 py-0.5 text-[10px] font-medium text-[#52636A] tabular-nums">
                  {t.admin.demoFallbackCountLabel} {s?.demoFallback}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* 2. Resolution Rate */}
        <div className="flex h-full items-center gap-3.5 rounded-2xl border border-[#123C3A]/12 bg-gradient-to-br from-[#187C68]/16 via-white/95 to-white p-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md sm:items-start sm:gap-4 sm:p-5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#187C68] shadow-sm ring-1 ring-[#123C3A]/8">
            <CheckCircle2
              className="h-[18px] w-[18px] shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </span>
          <div className="min-w-0 flex-1 space-y-1">
            <p className="jr-sans truncate text-xs font-medium text-[#52636A]">
              {t.admin.resolutionRate}
            </p>
            {loading ? (
              <Skeleton className="h-9 w-16 rounded-md" />
            ) : (
              <p className="jr-sans text-2xl font-bold leading-tight tracking-tight text-[#123C3A] tabular-nums sm:text-3xl">
                {s?.resolutionRate ?? 0}%
              </p>
            )}
            <p className="jr-sans text-xs text-[#52636A]">
              {t.admin.resolvedCountLabel}{" "}
              <span className="font-medium text-[#123C3A] tabular-nums">
                {loading ? "—" : s?.resolved ?? 0}
              </span>
            </p>
          </div>
        </div>

        {/* 3. Avg Resolution Time */}
        <div className="flex h-full items-center gap-3.5 rounded-2xl border border-[#123C3A]/12 bg-gradient-to-br from-[#8DDDD0]/14 via-[#F7F8F3]/90 to-white p-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md sm:items-start sm:gap-4 sm:p-5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#123C3A] shadow-sm ring-1 ring-[#123C3A]/8">
            <Clock
              className="h-[18px] w-[18px] shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </span>
          <div className="min-w-0 flex-1 space-y-1">
            <p className="jr-sans truncate text-xs font-medium text-[#52636A]">
              {t.admin.avgResolutionTime}
            </p>
            {loading ? (
              <Skeleton className="h-9 w-20 rounded-md" />
            ) : (
              <p className="jr-sans text-2xl font-bold leading-tight tracking-tight text-[#123C3A] tabular-nums sm:text-3xl">
                {s?.avgResolutionHours ?? 0}{" "}
                <span className="text-base font-semibold text-[#52636A] sm:text-lg">
                  {t.admin.hoursSuffix}
                </span>
              </p>
            )}
            <p className="jr-sans text-xs text-[#52636A]">
              {t.admin.inProgressCountLabel}{" "}
              <span className="font-medium text-[#123C3A] tabular-nums">
                {loading ? "—" : s?.inProgress ?? 0}
              </span>
            </p>
          </div>
        </div>

        {/* 4. High Priority */}
        <div
          className={`flex h-full items-center gap-3.5 rounded-2xl border border-[#123C3A]/12 p-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md sm:items-start sm:gap-4 sm:p-5 ${
            highPriorityCount > 0
              ? "bg-gradient-to-br from-amber-100/45 via-white/95 to-white"
              : "bg-gradient-to-br from-[#123C3A]/6 via-white/95 to-white"
          }`}
        >
          <span
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white shadow-sm ring-1 ring-[#123C3A]/8 ${
              highPriorityCount > 0 ? "text-amber-700" : "text-[#52636A]"
            }`}
          >
            <AlertTriangle
              className="h-[18px] w-[18px] shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </span>
          <div className="min-w-0 flex-1 space-y-1">
            <p className="jr-sans truncate text-xs font-medium text-[#52636A]">
              {t.officer.highPriority}
            </p>
            {loading ? (
              <Skeleton className="h-9 w-14 rounded-md" />
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <p className="jr-sans text-2xl font-bold leading-tight tracking-tight text-[#123C3A] tabular-nums sm:text-3xl">
                  <AnimatedCounter value={highPriorityCount} />
                </p>
                {highPriorityCount > 0 && (
                  <span className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full border border-amber-200/90 bg-amber-50/90 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                    {t.officer.highPriority}
                  </span>
                )}
              </div>
            )}
            <p className="jr-sans text-xs text-[#52636A]">
              {t.admin.pendingCountLabel}{" "}
              <span className="font-medium text-[#123C3A] tabular-nums">
                {loading ? "—" : s?.pending ?? 0}
              </span>
            </p>
          </div>
        </div>
      </section>

      {/* Lower Row 1 — Balanced Equal-Height Ward & Zone Analytics (7) + Geographic Hotspots (5) */}
      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
        <section className="flex h-full min-w-0 flex-col rounded-2xl border border-[#123C3A]/12 bg-white/90 p-4 shadow-sm backdrop-blur-md sm:p-6 lg:col-span-7">
          <div className="mb-5 flex items-center gap-2 border-b border-[#123C3A]/8 pb-4">
            <TrendingUp
              className="h-[18px] w-[18px] shrink-0 text-[#187C68]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <h2 className="jr-sans text-base font-semibold tracking-tight text-[#123C3A]">
              {t.admin.wardAnalyticsTitle}
            </h2>
          </div>

          <div className="space-y-5">
            {loading ? (
              <div className="space-y-3" aria-label={t.admin.loadingAnalytics}>
                <Skeleton className="h-10 w-full rounded-xl" />
                <Skeleton className="h-10 w-full rounded-xl" />
              </div>
            ) : !data || data.wardStats.length === 0 ? (
              <EmptyState
                icon={
                  <MapPin
                    className="h-[18px] w-[18px] shrink-0"
                    strokeWidth={1.75}
                  />
                }
                title={t.admin.noWardAnalytics}
              />
            ) : (
              <>
                <div className="space-y-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#52636A]">
                    {t.admin.officialWardsHeading}
                  </p>
                  {officialWardStats.length === 0 ? (
                    <p className="text-xs text-[#52636A]">
                      {t.admin.noOfficialWardMatches}
                    </p>
                  ) : (
                    officialWardStats.map((w, idx) =>
                      renderWardBar(
                        w,
                        `official-${w._id ?? idx}`,
                        "bg-[#187C68]",
                        <span className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full border border-[#187C68]/25 bg-[#8DDDD0]/25 px-2 py-0.5 text-[10px] font-semibold text-[#123C3A]">
                          {t.admin.officialBadge}
                        </span>
                      )
                    )
                  )}
                </div>

                {demoZoneStats.length > 0 && (
                  <div className="space-y-3 border-t border-[#123C3A]/8 pt-4">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#52636A]">
                      {t.admin.demoZonesHeading}
                    </p>
                    {demoZoneStats.map((w, idx) =>
                      renderWardBar(
                        w,
                        `demo-${w._id ?? idx}`,
                        "bg-[#8DDDD0]",
                        <span className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full border border-amber-200/90 bg-amber-50/90 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                          {t.statuses.demoZoneBadge}
                        </span>
                      )
                    )}
                  </div>
                )}

                {unassignedWardStats.length > 0 && (
                  <div className="space-y-3 border-t border-[#123C3A]/8 pt-4">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#52636A]">
                      {t.admin.unassignedHeading}
                    </p>
                    {unassignedWardStats.map((w, idx) =>
                      renderWardBar(
                        {
                          ...w,
                          wardName: t.admin.awaitingAssignmentLabel,
                        },
                        `unassigned-${idx}`,
                        "bg-[#123C3A]/45"
                      )
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </section>

        <section className="flex h-full min-w-0 flex-col rounded-2xl border border-[#123C3A]/12 bg-white/90 p-4 shadow-sm backdrop-blur-md sm:p-6 lg:col-span-5">
          <div className="mb-5 flex flex-col items-start gap-1.5 border-b border-[#123C3A]/8 pb-4 sm:flex-row sm:items-center sm:justify-between sm:gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <Flame
                className="h-[18px] w-[18px] shrink-0 text-[#187C68]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <h2 className="jr-sans break-words text-base font-semibold tracking-tight text-[#123C3A]">
                {t.admin.hotspotsTitle}
              </h2>
            </div>
            <Link
              href="/map"
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-medium text-[#187C68] transition-colors hover:text-[#123C3A]"
            >
              <span>{t.admin.openLiveMap}</span>
              <span aria-hidden="true">→</span>
            </Link>
          </div>

          <div className="space-y-2.5">
            {loading ? (
              <div className="space-y-3" aria-label={t.admin.loadingAnalytics}>
                <Skeleton className="h-14 w-full rounded-xl" />
                <Skeleton className="h-14 w-full rounded-xl" />
              </div>
            ) : !data || data.hotspots.length === 0 ? (
              <EmptyState
                icon={
                  <Flame
                    className="h-[18px] w-[18px] shrink-0"
                    strokeWidth={1.75}
                  />
                }
                title={t.admin.noHotspots}
              />
            ) : (
              data.hotspots.map((h, idx) => {
                const dotClass =
                  h.count >= 3
                    ? "bg-rose-500"
                    : h.count >= 2
                      ? "bg-amber-500"
                      : "bg-[#187C68]";
                return (
                  <div
                    key={idx}
                    className="flex flex-col gap-2.5 rounded-xl border border-[#123C3A]/8 bg-[#F7F8F3]/85 px-3.5 py-3 text-sm transition-colors hover:bg-[#8DDDD0]/12 sm:flex-row sm:items-center sm:justify-between sm:px-4"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#8DDDD0]/25 text-[#123C3A]">
                        <MapPin
                          className="h-[18px] w-[18px] shrink-0"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      </span>
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span
                            aria-hidden="true"
                            className={`h-2 w-2 shrink-0 rounded-full ${dotClass}`}
                          />
                          <p className="font-mono text-xs font-semibold text-[#123C3A] tabular-nums">
                            {h._id.lat}, {h._id.lng}
                          </p>
                        </div>
                        <p className="truncate text-xs text-[#52636A]">
                          {h.categories
                            .map((cat) => translateCategory(locale, cat))
                            .join(", ")}
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex w-fit shrink-0 items-center whitespace-nowrap rounded-full border border-[#123C3A]/10 bg-white px-3 py-1 text-xs font-semibold text-[#123C3A] shadow-2xs tabular-nums">
                      {formatLocalizedReportCount(locale, h.count)}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* Lower Row 2 — Officer Performance */}
      <section className="min-w-0 rounded-2xl border border-[#123C3A]/12 bg-white/90 p-4 shadow-sm backdrop-blur-md sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-2 border-b border-[#123C3A]/8 pb-4">
          <h2 className="jr-sans text-base font-semibold tracking-tight text-[#123C3A]">
            {t.admin.officerPerformanceTitle}
          </h2>
          <Link
            href="/admin/officers"
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium text-[#187C68] transition-colors hover:bg-[#8DDDD0]/20 hover:text-[#123C3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]"
          >
            <span>{t.nav.officers}</span>
            <ArrowRight
              className="h-[18px] w-[18px] shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </Link>
        </div>

        {loading ? (
          <div className="space-y-3">
            <Skeleton className="h-10 w-full rounded-xl" />
            <Skeleton className="h-10 w-full rounded-xl" />
          </div>
        ) : !data || data.officerPerformance.length === 0 ? (
          <EmptyState
            icon={
              <ClipboardList
                className="h-[18px] w-[18px] shrink-0"
                strokeWidth={1.75}
              />
            }
            title={t.admin.noOfficerMetrics}
          />
        ) : (
          <div className="-mx-4 overflow-x-auto overscroll-x-contain sm:mx-0">
            <div className="inline-block min-w-full px-4 align-middle sm:px-0">
              <table className="w-full min-w-[296px] border-collapse text-left text-xs sm:min-w-0 sm:text-sm">
                <thead className="border-b border-[#123C3A]/10 text-[10px] font-semibold uppercase tracking-[0.06em] text-[#52636A] sm:text-[11px]">
                  <tr>
                    <th className="py-3 pr-2 sm:pr-4">{t.admin.tableOfficer}</th>
                    <th className="whitespace-nowrap px-1.5 py-3 text-right sm:px-4">
                      {t.admin.tableAssigned}
                    </th>
                    <th className="whitespace-nowrap px-1.5 py-3 text-right sm:px-4">
                      {t.admin.tableResolved}
                    </th>
                    <th className="whitespace-nowrap py-3 pl-1.5 text-right sm:pl-4">
                      {t.admin.tableRate}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#123C3A]/8">
                  {data.officerPerformance.map((o) => (
                    <tr
                      key={o._id}
                      className="transition-colors hover:bg-[#F7F8F3]/75"
                    >
                      <td className="py-3 pr-2 font-medium leading-snug text-[#123C3A] sm:py-3.5 sm:pr-4">
                        {o.name || o.email}
                      </td>
                      <td className="whitespace-nowrap px-1.5 py-3 text-right text-[#52636A] tabular-nums sm:px-4 sm:py-3.5">
                        {o.assigned}
                      </td>
                      <td className="whitespace-nowrap px-1.5 py-3 text-right text-[#52636A] tabular-nums sm:px-4 sm:py-3.5">
                        {o.resolved}
                      </td>
                      <td className="whitespace-nowrap py-3 pl-1.5 text-right font-semibold text-[#187C68] tabular-nums sm:py-3.5 sm:pl-4">
                        {o.assigned
                          ? `${Math.round((o.resolved / o.assigned) * 100)}%`
                          : "0%"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Recent Intake Queue */}
      {data && (
        <section className="min-w-0 rounded-2xl border border-[#123C3A]/12 bg-white/90 p-4 shadow-sm backdrop-blur-md sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#123C3A]/8 pb-4">
            <h2 className="jr-sans text-base font-semibold tracking-tight text-[#123C3A]">
              {t.admin.recentComplaintsTitle}
            </h2>
            <Link
              href="/admin/complaints"
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium text-[#187C68] transition-colors hover:bg-[#8DDDD0]/20 hover:text-[#123C3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]"
            >
              <span>{t.admin.viewAllComplaints}</span>
              <ArrowRight
                className="h-[18px] w-[18px] shrink-0"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </Link>
          </div>

          {((s?.queued ?? 0) + (s?.processing ?? 0) > 0 ||
            (s?.failed ?? 0) > 0) && (
            <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
              {(s?.queued ?? 0) + (s?.processing ?? 0) > 0 && (
                <Link
                  href="/admin/complaints"
                  className="inline-flex items-center gap-1.5 rounded-full border border-amber-200/90 bg-amber-50/90 px-3 py-1 font-medium text-amber-800 hover:bg-amber-100/70"
                >
                  <span>
                    {t.admin.workerPendingNotice.replace(
                      "{count}",
                      String((s?.queued ?? 0) + (s?.processing ?? 0))
                    )}
                  </span>
                </Link>
              )}
              {(s?.failed ?? 0) > 0 && (
                <Link
                  href="/admin/complaints"
                  className="inline-flex items-center gap-1.5 rounded-full border border-red-200/90 bg-red-50/90 px-3 py-1 font-medium text-[#991B1B] hover:bg-red-100/70"
                >
                  <span>
                    {t.admin.workerFailedNotice.replace(
                      "{count}",
                      String(s?.failed ?? 0)
                    )}
                  </span>
                </Link>
              )}
            </div>
          )}

          {data.recentComplaints?.length === 0 ? (
            <EmptyState
              icon={
                <ClipboardList
                  className="h-[18px] w-[18px] shrink-0"
                  strokeWidth={1.75}
                />
              }
              title={t.admin.noRecentComplaints}
            />
          ) : (
            <div className="space-y-2.5">
              {data.recentComplaints.slice(0, 6).map((rc) => (
                <div
                  key={rc._id}
                  className="flex flex-col justify-between gap-2 rounded-xl border border-[#123C3A]/6 bg-[#F7F8F3]/75 px-4 py-3 text-sm sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 flex-wrap items-center gap-2.5">
                    <span className="shrink-0 font-mono text-xs font-semibold text-[#187C68] tabular-nums">
                      {rc.complaintId}
                    </span>
                    <span className="min-w-0 break-words font-medium text-[#123C3A]">
                      {translateCategory(locale, rc.category)}
                    </span>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2 text-xs">
                    {rc.processingStatus &&
                      rc.processingStatus !== "completed" && (
                        <span
                          className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-0.5 font-medium ${
                            rc.processingStatus === "failed"
                              ? "border border-red-200/90 bg-red-50/90 text-[#991B1B]"
                              : "border border-amber-200/90 bg-amber-50/90 text-amber-800"
                          }`}
                        >
                          {rc.processingStatus === "failed"
                            ? t.admin.processingFailed
                            : rc.processingStatus === "processing"
                              ? t.admin.processingInProgress
                              : t.admin.processingQueued}
                        </span>
                      )}
                    <span className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full border border-[#123C3A]/12 bg-white px-2.5 py-0.5 font-medium text-[#52636A]">
                      {translatePriority(locale, rc.priority)}
                    </span>
                    <span
                      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-0.5 font-medium ${getStatusPillClass(
                        rc.status
                      )}`}
                    >
                      {translateStatus(locale, rc.status)}
                    </span>
                    <span className="whitespace-nowrap text-[#52636A] tabular-nums">
                      {new Date(rc.createdAt).toLocaleDateString(dateLocale)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
