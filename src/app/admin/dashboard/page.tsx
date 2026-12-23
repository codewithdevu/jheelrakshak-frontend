"use client";

import { useCallback, useEffect, useState } from "react";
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
      setError(err instanceof Error ? err.message : t.common.unavailable);
    } finally {
      setLoading(false);
    }
  }, [refreshAuth, t.common.unavailable]);

  useEffect(() => {
    let active = true;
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
          const msg = err instanceof Error ? err.message : t.common.unavailable;
          setError(msg);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }

    load();
    const socket = getSocket();
    socket.on("connect", load);
    socket.on("complaint.received", load);
    socket.on("complaint.assigned", load);
    socket.on("complaint.manual_review_required", load);
    socket.on("complaint.status_updated", load);

    return () => {
      active = false;
      socket.off("connect", load);
      socket.off("complaint.received", load);
      socket.off("complaint.assigned", load);
      socket.off("complaint.manual_review_required", load);
      socket.off("complaint.status_updated", load);
    };
  }, [refreshAuth, t.common.unavailable]);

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
          <span className="text-xs font-medium text-[#52636A] tabular-nums">
            {summaryLabel}
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-[#123C3A]/8">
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
      <header className="space-y-1">
        <h1 className="jr-sans text-2xl font-semibold tracking-tight text-[#123C3A] sm:text-[28px]">
          {t.admin.dashboardTitle}
        </h1>
        <p className="text-sm text-[#52636A]">{t.admin.dashboardSubtitle}</p>
      </header>

      {error && (
        <div
          role="alert"
          className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-red-200/90 bg-red-50/85 p-4 text-sm text-[#991B1B] sm:flex-row sm:items-center"
        >
          <span className="flex items-center gap-2">
            <AlertCircle
              className="h-[18px] w-[18px] shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>{error}</span>
          </span>
          <button
            type="button"
            onClick={loadAnalytics}
            className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-red-200 bg-white px-4 text-xs font-medium text-[#991B1B] transition-colors hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]"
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
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        {/* 1. Total Complaints */}
        <div className="flex h-full items-start gap-4 rounded-2xl border border-[#123C3A]/10 bg-white/85 bg-gradient-to-br from-[#8DDDD0]/20 to-white/75 p-5 backdrop-blur-md shadow-[0_6px_22px_-14px_rgba(18,60,58,0.14)]">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#123C3A] shadow-sm">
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
              <Skeleton className="h-8 w-14 rounded-md" />
            ) : (
              <p className="jr-sans text-2xl font-semibold leading-tight tracking-tight text-[#123C3A] tabular-nums">
                <AnimatedCounter value={s?.total ?? 0} />
              </p>
            )}
            <p className="jr-sans text-xs text-[#52636A]">
              {t.admin.awaitingReview}{" "}
              <Link
                href="/admin/manual-review"
                className="font-semibold text-[#187C68] underline-offset-2 hover:underline tabular-nums"
              >
                {loading ? "—" : s?.manualReview ?? 0}
              </Link>
              {!loading && (s?.demoFallback ?? 0) > 0 && (
                <span className="ml-2 inline-flex items-center rounded-full border border-[#123C3A]/10 bg-white/80 px-2 py-0.5 text-[10px] font-medium text-[#52636A] tabular-nums">
                  {t.admin.demoFallbackCountLabel} {s?.demoFallback}
                </span>
              )}
            </p>
          </div>
        </div>

        {/* 2. Resolution Rate */}
        <div className="flex h-full items-start gap-4 rounded-2xl border border-[#123C3A]/10 bg-white/85 bg-gradient-to-br from-[#187C68]/12 to-white/75 p-5 backdrop-blur-md shadow-[0_6px_22px_-14px_rgba(18,60,58,0.14)]">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#187C68] shadow-sm">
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
              <Skeleton className="h-8 w-16 rounded-md" />
            ) : (
              <p className="jr-sans text-2xl font-semibold leading-tight tracking-tight text-[#123C3A] tabular-nums">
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
        <div className="flex h-full items-start gap-4 rounded-2xl border border-[#123C3A]/10 bg-white/85 bg-gradient-to-br from-[#F7F8F3] to-[#8DDDD0]/14 p-5 backdrop-blur-md shadow-[0_6px_22px_-14px_rgba(18,60,58,0.14)]">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#123C3A] shadow-sm">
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
              <Skeleton className="h-8 w-20 rounded-md" />
            ) : (
              <p className="jr-sans text-2xl font-semibold leading-tight tracking-tight text-[#123C3A] tabular-nums">
                {s?.avgResolutionHours ?? 0} {t.admin.hoursSuffix}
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
        <div className="flex h-full items-start gap-4 rounded-2xl border border-[#123C3A]/10 bg-white/85 bg-gradient-to-br from-white/90 to-[#F7F8F3]/80 p-5 backdrop-blur-md shadow-[0_6px_22px_-14px_rgba(18,60,58,0.14)]">
          <span
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white shadow-sm ${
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
              <Skeleton className="h-8 w-14 rounded-md" />
            ) : (
              <div className="flex items-center gap-2">
                <p className="jr-sans text-2xl font-semibold leading-tight tracking-tight text-[#123C3A] tabular-nums">
                  <AnimatedCounter value={highPriorityCount} />
                </p>
                {highPriorityCount > 0 && (
                  <span className="inline-flex items-center rounded-full border border-amber-200/90 bg-amber-50/90 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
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
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <section className="flex h-full flex-col rounded-2xl border border-[#123C3A]/10 bg-white/85 p-6 backdrop-blur-md shadow-[0_6px_22px_-14px_rgba(18,60,58,0.12)] lg:col-span-7">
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
                        <span className="inline-flex items-center rounded-full border border-[#187C68]/25 bg-[#8DDDD0]/25 px-2 py-0.5 text-[10px] font-semibold text-[#123C3A]">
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
                        <span className="inline-flex items-center rounded-full border border-amber-200/90 bg-amber-50/90 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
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

        <section className="flex h-full flex-col rounded-2xl border border-[#123C3A]/10 bg-white/85 p-6 backdrop-blur-md shadow-[0_6px_22px_-14px_rgba(18,60,58,0.12)] lg:col-span-5">
          <div className="mb-5 flex items-center gap-2 border-b border-[#123C3A]/8 pb-4">
            <Flame
              className="h-[18px] w-[18px] shrink-0 text-[#187C68]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <h2 className="jr-sans text-base font-semibold tracking-tight text-[#123C3A]">
              {t.admin.hotspotsTitle}
            </h2>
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
              data.hotspots.map((h, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#123C3A]/6 bg-[#F7F8F3]/80 px-4 py-3 text-sm"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="font-mono text-xs font-semibold text-[#187C68] tabular-nums">
                      {h._id.lat}, {h._id.lng}
                    </p>
                    <p className="truncate text-xs text-[#52636A]">
                      {h.categories
                        .map((cat) => translateCategory(locale, cat))
                        .join(", ")}
                    </p>
                  </div>
                  <span className="inline-flex shrink-0 items-center rounded-full border border-[#123C3A]/10 bg-white px-3 py-1 text-xs font-medium text-[#123C3A] tabular-nums">
                    {formatLocalizedReportCount(locale, h.count)}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Lower Row 2 — Officer Performance */}
      <section className="rounded-2xl border border-[#123C3A]/10 bg-white/85 p-6 backdrop-blur-md shadow-[0_6px_22px_-14px_rgba(18,60,58,0.12)]">
        <div className="mb-4 flex items-center justify-between gap-2 border-b border-[#123C3A]/8 pb-4">
          <h2 className="jr-sans text-base font-semibold tracking-tight text-[#123C3A]">
            {t.admin.officerPerformanceTitle}
          </h2>
          <Link
            href="/admin/officers"
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-[#187C68] transition-colors hover:bg-[#8DDDD0]/20 hover:text-[#123C3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]"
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
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] border-collapse text-left text-sm">
              <thead className="border-b border-[#123C3A]/10 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#52636A]">
                <tr>
                  <th className="py-3 pr-4">{t.admin.tableOfficer}</th>
                  <th className="px-4 py-3 text-right">{t.admin.tableAssigned}</th>
                  <th className="px-4 py-3 text-right">{t.admin.tableResolved}</th>
                  <th className="py-3 pl-4 text-right">{t.admin.tableRate}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#123C3A]/8">
                {data.officerPerformance.map((o) => (
                  <tr
                    key={o._id}
                    className="transition-colors hover:bg-[#F7F8F3]/75"
                  >
                    <td className="py-3.5 pr-4 font-medium text-[#123C3A]">
                      {o.name || o.email}
                    </td>
                    <td className="px-4 py-3.5 text-right text-[#52636A] tabular-nums">
                      {o.assigned}
                    </td>
                    <td className="px-4 py-3.5 text-right text-[#52636A] tabular-nums">
                      {o.resolved}
                    </td>
                    <td className="py-3.5 pl-4 text-right font-semibold text-[#187C68] tabular-nums">
                      {o.assigned
                        ? `${Math.round((o.resolved / o.assigned) * 100)}%`
                        : "0%"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Recent Intake Queue */}
      {data && data.recentComplaints?.length > 0 && (
        <section className="rounded-2xl border border-[#123C3A]/10 bg-white/85 p-6 backdrop-blur-md shadow-[0_6px_22px_-14px_rgba(18,60,58,0.12)]">
          <div className="mb-4 border-b border-[#123C3A]/8 pb-4">
            <h2 className="jr-sans text-base font-semibold tracking-tight text-[#123C3A]">
              {t.admin.recentComplaintsTitle}
            </h2>
          </div>

          <div className="space-y-2.5">
            {data.recentComplaints.slice(0, 6).map((rc) => (
              <div
                key={rc._id}
                className="flex flex-col justify-between gap-2 rounded-xl border border-[#123C3A]/6 bg-[#F7F8F3]/75 px-4 py-3 text-sm sm:flex-row sm:items-center"
              >
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-mono text-xs font-semibold text-[#187C68] tabular-nums">
                    {rc.complaintId}
                  </span>
                  <span className="font-medium text-[#123C3A]">
                    {translateCategory(locale, rc.category)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center rounded-full border border-[#123C3A]/12 bg-white px-2.5 py-0.5 font-medium text-[#52636A]">
                    {translatePriority(locale, rc.priority)}
                  </span>
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-medium ${getStatusPillClass(
                      rc.status
                    )}`}
                  >
                    {translateStatus(locale, rc.status)}
                  </span>
                  <span className="text-[#52636A] tabular-nums">
                    {new Date(rc.createdAt).toLocaleDateString(dateLocale)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
