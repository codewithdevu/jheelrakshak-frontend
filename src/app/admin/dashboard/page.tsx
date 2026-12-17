"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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

  function renderWardBar(
    w: AdminAnalytics["wardStats"][number],
    key: string,
    badge?: React.ReactNode
  ) {
    const pct = s?.total ? Math.round((w.total / s.total) * 100) : 0;
    const summaryLabel = t.admin.wardStatsSummary
      .replace("{total}", String(w.total))
      .replace("{resolved}", String(w.resolved));

    return (
      <div key={key} className="space-y-1.5 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-[#0F382F]">{w.wardName}</span>
            {badge}
          </div>
          <span className="text-xs text-[#455F59] tabular-nums">
            {summaryLabel}
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-[#EEEAE0]">
          <div
            className="h-full bg-[#1E6F64] transition-all duration-500"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#DCD8CD] pb-5 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#B85338]">
            {t.nav.adminSubtitle}
          </p>
          <h1 className="font-serif text-2xl font-bold tracking-tight text-[#0F382F] sm:text-3xl">
            {t.admin.dashboardTitle}
          </h1>
          <p className="text-sm text-[#455F59]">{t.admin.dashboardSubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href="/admin/manual-review">
            <Button variant="terracotta" size="sm">
              <ClipboardCheck className="h-4 w-4" />
              {t.nav.manualReview}
            </Button>
          </Link>
          <Link href="/admin/wards">
            <Button variant="outline" size="sm">
              <MapPin className="h-4 w-4" />
              {t.nav.wards}
            </Button>
          </Link>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex flex-col items-start justify-between gap-3 rounded-xl border border-[#B85338]/35 bg-[#B85338]/10 p-4 text-sm text-[#8F351F] sm:flex-row sm:items-center"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </span>
          <Button variant="outline" size="sm" onClick={loadAnalytics}>
            <RefreshCw className="h-4 w-4" />
            {t.common.retry}
          </Button>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-[#DCD8CD] border-t-2 border-t-[#1E6F64] bg-[#FFFDF8]">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-[#455F59]">
              {t.admin.totalComplaints}
            </CardTitle>
            <ClipboardList className="h-4 w-4 text-[#1E6F64]" />
          </CardHeader>
          <CardContent className="space-y-1">
            {loading ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <div className="font-serif text-2xl font-bold text-[#0F382F]">
                <AnimatedCounter value={s?.total ?? 0} />
              </div>
            )}
            <p className="text-xs text-[#455F59]">
              {t.admin.awaitingReview}{" "}
              <Link
                href="/admin/manual-review"
                className="font-semibold text-[#1E6F64] underline-offset-2 hover:underline tabular-nums"
              >
                {loading ? "—" : s?.manualReview ?? 0}
              </Link>
            </p>
            {!loading && (s?.manualReview ?? 0) > 0 && (
              <p className="text-[11px] leading-snug text-[#6F5014]">
                {t.admin.outsideWardNote}
              </p>
            )}
            {!loading && (s?.demoFallback ?? 0) > 0 && (
              <p className="text-[11px] text-[#455F59]">
                {t.admin.demoFallbackCountLabel} {s?.demoFallback}
              </p>
            )}
          </CardContent>
        </Card>

        <Card className="border-[#DCD8CD] border-t-2 border-t-[#0F382F] bg-[#FFFDF8]">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-[#455F59]">
              {t.admin.resolutionRate}
            </CardTitle>
            <CheckCircle2 className="h-4 w-4 text-[#1E6F64]" />
          </CardHeader>
          <CardContent className="space-y-1">
            {loading ? (
              <Skeleton className="h-8 w-20" />
            ) : (
              <div className="font-serif text-2xl font-bold text-[#0F382F] tabular-nums">
                {s?.resolutionRate ?? 0}%
              </div>
            )}
            <p className="text-xs text-[#455F59]">
              {t.admin.resolvedCountLabel}{" "}
              <span className="tabular-nums">
                {loading ? "—" : s?.resolved ?? 0}
              </span>
            </p>
          </CardContent>
        </Card>

        <Card className="border-[#DCD8CD] border-t-2 border-t-[#B38734] bg-[#FFFDF8]">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-[#455F59]">
              {t.admin.avgResolutionTime}
            </CardTitle>
            <Clock className="h-4 w-4 text-[#B38734]" />
          </CardHeader>
          <CardContent className="space-y-1">
            {loading ? (
              <Skeleton className="h-8 w-24" />
            ) : (
              <div className="font-serif text-2xl font-bold text-[#0F382F] tabular-nums">
                {s?.avgResolutionHours ?? 0} {t.admin.hoursSuffix}
              </div>
            )}
            <p className="text-xs text-[#455F59]">
              {t.admin.inProgressCountLabel}{" "}
              <span className="tabular-nums">
                {loading ? "—" : s?.inProgress ?? 0}
              </span>
            </p>
          </CardContent>
        </Card>

        <Card className="border-[#DCD8CD] border-t-2 border-t-[#B85338] bg-[#FFFDF8]">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-[#455F59]">
              {t.officer.highPriority}
            </CardTitle>
            <AlertTriangle className="h-4 w-4 text-[#B85338]" />
          </CardHeader>
          <CardContent className="space-y-1">
            {loading ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <div className="font-serif text-2xl font-bold text-[#B85338]">
                <AnimatedCounter value={s?.highPriority ?? 0} />
              </div>
            )}
            <p className="text-xs text-[#455F59]">
              {t.admin.pendingCountLabel}{" "}
              <span className="tabular-nums">
                {loading ? "—" : s?.pending ?? 0}
              </span>
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="border-[#DCD8CD] bg-[#FFFDF8]">
          <CardHeader className="border-b border-[#DCD8CD]/70 pb-4">
            <CardTitle className="flex items-center gap-2 text-base text-[#0F382F]">
              <TrendingUp className="h-4 w-4 text-[#1E6F64]" />
              {t.admin.wardAnalyticsTitle}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 pt-5">
            {loading ? (
              <div className="space-y-3" aria-label={t.admin.loadingAnalytics}>
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : !data || data.wardStats.length === 0 ? (
              <EmptyState
                icon={<MapPin className="h-6 w-6" />}
                title={t.admin.noWardAnalytics}
              />
            ) : (
              <>
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#455F59]">
                    {t.admin.officialWardsHeading}
                  </p>
                  {officialWardStats.length === 0 ? (
                    <p className="text-xs text-[#6A7E78]">
                      {t.admin.noOfficialWardMatches}
                    </p>
                  ) : (
                    officialWardStats.map((w, idx) =>
                      renderWardBar(
                        w,
                        `official-${w._id ?? idx}`,
                        <Badge variant="secondary">
                          {t.admin.officialBadge}
                        </Badge>
                      )
                    )
                  )}
                </div>

                {demoZoneStats.length > 0 && (
                  <div className="space-y-2.5 border-t border-[#DCD8CD] pt-3.5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#6F5014]">
                      {t.admin.demoZonesHeading}
                    </p>
                    {demoZoneStats.map((w, idx) =>
                      renderWardBar(
                        w,
                        `demo-${w._id ?? idx}`,
                        <Badge variant="gold">
                          {t.statuses.demoZoneBadge}
                        </Badge>
                      )
                    )}
                  </div>
                )}

                {unassignedWardStats.length > 0 && (
                  <div className="space-y-2.5 border-t border-[#DCD8CD] pt-3.5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#455F59]">
                      {t.admin.unassignedHeading}
                    </p>
                    {unassignedWardStats.map((w, idx) =>
                      renderWardBar(
                        {
                          ...w,
                          wardName: t.admin.awaitingAssignmentLabel,
                        },
                        `unassigned-${idx}`
                      )
                    )}
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>

        <Card className="border-[#DCD8CD] bg-[#FFFDF8]">
          <CardHeader className="border-b border-[#DCD8CD]/70 pb-4">
            <CardTitle className="flex items-center gap-2 text-base text-[#0F382F]">
              <Flame className="h-4 w-4 text-[#B85338]" />
              {t.admin.hotspotsTitle}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 pt-5">
            {loading ? (
              <div className="space-y-3" aria-label={t.admin.loadingAnalytics}>
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
              </div>
            ) : !data || data.hotspots.length === 0 ? (
              <EmptyState
                icon={<Flame className="h-6 w-6" />}
                title={t.admin.noHotspots}
              />
            ) : (
              <div className="divide-y divide-[#DCD8CD]">
                {data.hotspots.map((h, idx) => (
                  <div
                    key={idx}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="font-mono text-xs font-semibold text-[#1E6F64]">
                        {h._id.lat}, {h._id.lng}
                      </p>
                      <p className="text-xs text-[#455F59]">
                        {h.categories
                          .map((cat) => translateCategory(locale, cat))
                          .join(", ")}
                      </p>
                    </div>
                    <Badge variant="gold">
                      {formatLocalizedReportCount(locale, h.count)}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="border-[#DCD8CD] bg-[#FFFDF8]">
        <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-[#DCD8CD]/70 pb-4">
          <CardTitle className="text-base text-[#0F382F]">
            {t.admin.officerPerformanceTitle}
          </CardTitle>
          <Link
            href="/admin/officers"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E6F64] transition-colors hover:text-[#0F382F]"
          >
            {t.nav.officers}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </CardHeader>
        <CardContent className="pt-4">
          {loading ? (
            <div className="space-y-3">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : !data || data.officerPerformance.length === 0 ? (
            <EmptyState
              icon={<ClipboardList className="h-6 w-6" />}
              title={t.admin.noOfficerMetrics}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#DCD8CD] bg-[#EEEAE0]/60 text-xs font-semibold uppercase tracking-wider text-[#455F59]">
                  <tr>
                    <th className="px-3 py-2.5">{t.admin.tableOfficer}</th>
                    <th className="px-3 py-2.5">{t.admin.tableAssigned}</th>
                    <th className="px-3 py-2.5">{t.admin.tableResolved}</th>
                    <th className="px-3 py-2.5">{t.admin.tableRate}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCD8CD]">
                  {data.officerPerformance.map((o) => (
                    <tr
                      key={o._id}
                      className="transition-colors hover:bg-[#EEEAE0]/45"
                    >
                      <td className="px-3 py-3 font-medium text-[#0F382F]">
                        {o.name || o.email}
                      </td>
                      <td className="px-3 py-3 tabular-nums">{o.assigned}</td>
                      <td className="px-3 py-3 tabular-nums">{o.resolved}</td>
                      <td className="px-3 py-3 font-semibold text-[#1E6F64] tabular-nums">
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
        </CardContent>
      </Card>

      {data && data.recentComplaints?.length > 0 && (
        <Card className="border-[#DCD8CD] bg-[#FFFDF8]">
          <CardHeader className="border-b border-[#DCD8CD]/70 pb-4">
            <CardTitle className="text-base text-[#0F382F]">
              {t.admin.recentComplaintsTitle}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="divide-y divide-[#DCD8CD]">
              {data.recentComplaints.slice(0, 6).map((rc) => (
                <div
                  key={rc._id}
                  className="flex flex-col justify-between gap-2 py-3 text-sm sm:flex-row sm:items-center"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-[#1E6F64]">
                      {rc.complaintId}
                    </span>
                    <span className="font-medium text-[#0F382F]">
                      {translateCategory(locale, rc.category)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <Badge variant="outline">
                      {translatePriority(locale, rc.priority)}
                    </Badge>
                    <Badge variant="secondary">
                      {translateStatus(locale, rc.status)}
                    </Badge>
                    <span className="text-[#6A7E78] tabular-nums">
                      {new Date(rc.createdAt).toLocaleDateString(dateLocale)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
