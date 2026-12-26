"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Bell,
  CheckCircle2,
  ClipboardList,
  Clock,
  RefreshCw,
  Wrench,
} from "lucide-react";
import { AnimatedCounter } from "@/components/AnimatedCounter";
import { useAuth } from "@/components/AuthProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { useNotifications } from "@/components/NotificationProvider";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError, complaintsApi } from "@/lib/api";
import {
  translateCategory,
  translateStatus,
} from "@/lib/i18n";
import {
  localizeApiError,
  localizeNotificationText,
} from "@/lib/i18n/dynamicHelpers";
import { getSocket } from "@/lib/socket";
import type { Complaint } from "@/types/complaint";
import type { OfficerSummary } from "@/types/notification";

const STATUS_PILL_CLASSES: Record<Complaint["status"], string> = {
  pending: "border border-amber-200/90 bg-amber-50/90 text-amber-800",
  in_progress: "border border-[#187C68]/20 bg-[#8DDDD0]/25 text-[#123C3A]",
  resolved: "border border-[#187C68]/25 bg-[#187C68]/12 text-[#123C3A]",
};

export default function OfficerDashboardPage() {
  const { refreshAuth } = useAuth();
  const { locale, t } = useLanguage();
  const { notifications: allNotifications, loading: notifLoading } =
    useNotifications();
  const notifications = allNotifications.slice(0, 5);
  const [summary, setSummary] = useState<OfficerSummary>({
    total: 0,
    pending: 0,
    in_progress: 0,
    resolved: 0,
    highPriority: 0,
  });
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const dateLocale = locale === "hi" ? "hi-IN" : "en-IN";
  const localeRef = useRef(locale);
  const unavailableRef = useRef(t.common.unavailable);
  useEffect(() => {
    localeRef.current = locale;
    unavailableRef.current = t.common.unavailable;
  }, [locale, t.common.unavailable]);

  const reloadAssigned = useCallback(async () => {
    try {
      const compRes = await complaintsApi.getAssigned();
      setSummary(compRes.data.summary);
      setComplaints(compRes.data.complaints.slice(0, 5));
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
    async function load() {
      try {
        const compRes = await complaintsApi.getAssigned();
        if (!active) return;
        setSummary(compRes.data.summary);
        setComplaints(compRes.data.complaints.slice(0, 5));
        setError(null);
      } catch (err) {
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
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();

    const socket = getSocket();
    let hasConnectedOnce = socket.connected;
    const scheduleRefresh = () => {
      if (refreshTimer) return;
      refreshTimer = setTimeout(() => {
        refreshTimer = null;
        void load();
      }, 250);
    };
    const onReconnect = () => {
      if (!hasConnectedOnce) {
        hasConnectedOnce = true;
        return;
      }
      scheduleRefresh();
    };
    socket.on("connect", onReconnect);
    socket.on("complaint.assigned", scheduleRefresh);
    return () => {
      active = false;
      if (refreshTimer) clearTimeout(refreshTimer);
      socket.off("connect", onReconnect);
      socket.off("complaint.assigned", scheduleRefresh);
    };
  }, [refreshAuth]);

  const metrics = [
    {
      label: t.officer.totalAssigned,
      value: summary.total,
      icon: ClipboardList,
      tintClass: "bg-gradient-to-br from-[#8DDDD0]/22 to-white/80",
      iconClass: "text-[#123C3A]",
    },
    {
      label: t.landing.statsPending,
      value: summary.pending,
      icon: Clock,
      tintClass: "bg-gradient-to-br from-amber-100/50 to-white/80",
      iconClass: "text-amber-700",
    },
    {
      label: t.landing.statsInProgress,
      value: summary.in_progress,
      icon: Wrench,
      tintClass: "bg-gradient-to-br from-[#187C68]/12 to-white/80",
      iconClass: "text-[#187C68]",
    },
    {
      label: t.landing.statsResolved,
      value: summary.resolved,
      icon: CheckCircle2,
      tintClass: "bg-gradient-to-br from-[#F7F8F3] to-[#8DDDD0]/16",
      iconClass: "text-[#123C3A]",
    },
    {
      label: t.officer.highPriority,
      value: summary.highPriority,
      icon: AlertTriangle,
      tintClass:
        summary.highPriority > 0
          ? "bg-gradient-to-br from-rose-50/90 to-white/85"
          : "bg-gradient-to-br from-white/90 to-[#F7F8F3]/85",
      iconClass:
        summary.highPriority > 0 ? "text-[#991B1B]" : "text-[#52636A]",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Visible heading on mobile/tablet; greeting sits in top navbar on desktop */}
      <header className="min-w-0 space-y-1">
        <h1 className="jr-sans text-2xl font-semibold tracking-tight text-[#123C3A] lg:sr-only">
          {t.officer.dashboardTitle}
        </h1>
        <p className="break-words text-sm text-[#52636A]">{t.officer.dashboardSubtitle}</p>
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
            onClick={() => {
              setLoading(true);
              void reloadAssigned();
            }}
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

      {/* 5 Equal-Height Frosted Pastel-Tinted Lakeglass KPI Cards */}
      <section
        aria-label={t.officer.dashboardTitle}
        className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4 xl:grid-cols-5"
      >
        {metrics.map((metric) => {
          const Icon = metric.icon;
          return (
            <div
              key={metric.label}
              className={`flex h-full items-center gap-3.5 rounded-2xl border border-[#123C3A]/10 bg-white/85 p-4 backdrop-blur-md shadow-[0_6px_22px_-14px_rgba(18,60,58,0.14)] ${metric.tintClass}`}
            >
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white shadow-sm ${metric.iconClass}`}
              >
                <Icon
                  className="h-[18px] w-[18px] shrink-0"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </span>
              <div className="min-w-0">
                <p className="jr-sans truncate text-xs font-medium text-[#52636A]">
                  {metric.label}
                </p>
                {loading ? (
                  <Skeleton className="mt-1 h-7 w-12 rounded-md" />
                ) : (
                  <p className="jr-sans text-2xl font-semibold leading-tight tracking-tight text-[#123C3A] tabular-nums">
                    <AnimatedCounter value={metric.value} />
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </section>

      {/* Lower Row — Recent Assignments & Recent Notifications */}
      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-2">
        <section className="min-w-0 rounded-2xl border border-[#123C3A]/10 bg-white/85 p-4 backdrop-blur-md shadow-[0_6px_22px_-14px_rgba(18,60,58,0.12)] sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-2 border-b border-[#123C3A]/8 pb-4">
            <h2 className="jr-sans min-w-0 truncate text-base font-semibold tracking-tight text-[#123C3A]">
              {t.officer.recentAssignments}
            </h2>
            <Link
              href="/officer/complaints"
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium text-[#187C68] transition-colors hover:bg-[#8DDDD0]/20 hover:text-[#123C3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]"
            >
              <span>{t.common.viewAll}</span>
              <ArrowRight
                className="h-[18px] w-[18px] shrink-0"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </Link>
          </div>

          {loading ? (
            <div className="space-y-3" aria-label={t.officer.loadingAssignments}>
              <Skeleton className="h-16 w-full rounded-xl" />
              <Skeleton className="h-16 w-full rounded-xl" />
              <Skeleton className="h-16 w-full rounded-xl" />
            </div>
          ) : complaints.length === 0 ? (
            <EmptyState
              icon={
                <ClipboardList
                  className="h-[18px] w-[18px] shrink-0"
                  strokeWidth={1.75}
                />
              }
              title={t.officer.noAssignments}
              description={t.officer.dashboardSubtitle}
            />
          ) : (
            <div className="divide-y divide-[#123C3A]/8">
              {complaints.map((c) => (
                <Link
                  key={c._id}
                  href={`/officer/complaints/${c._id}`}
                  className="flex flex-col justify-between gap-2.5 rounded-xl py-3.5 transition-colors hover:bg-[#F7F8F3]/80 sm:flex-row sm:items-center sm:px-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="shrink-0 font-mono text-xs font-semibold text-[#187C68] tabular-nums">
                        {c.complaintId}
                      </span>
                      {c.wardName && (
                        <span className="min-w-0 break-words text-[11px] text-[#52636A]">
                          • {c.wardName}
                        </span>
                      )}
                    </div>
                    <p className="truncate text-sm font-semibold text-[#123C3A]">
                      {translateCategory(locale, c.category)}
                    </p>
                    <p className="line-clamp-1 text-xs text-[#52636A]">
                      {c.description}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-col sm:items-end">
                    <span
                      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                        STATUS_PILL_CLASSES[c.status] ??
                        STATUS_PILL_CLASSES.pending
                      }`}
                    >
                      {translateStatus(locale, c.status)}
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-medium text-[#187C68]">
                      <span>{t.notifications.viewAction}</span>
                      <span aria-hidden="true">→</span>
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="min-w-0 rounded-2xl border border-[#123C3A]/10 bg-white/85 p-4 backdrop-blur-md shadow-[0_6px_22px_-14px_rgba(18,60,58,0.12)] sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-2 border-b border-[#123C3A]/8 pb-4">
            <h2 className="jr-sans flex min-w-0 items-center gap-2 text-base font-semibold tracking-tight text-[#123C3A]">
              <Bell
                className="h-[18px] w-[18px] shrink-0 text-[#187C68]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span className="truncate">{t.officer.recentNotifications}</span>
            </h2>
            <Link
              href="/officer/notifications"
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium text-[#187C68] transition-colors hover:bg-[#8DDDD0]/20 hover:text-[#123C3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]"
            >
              <span>{t.common.viewAll}</span>
              <ArrowRight
                className="h-[18px] w-[18px] shrink-0"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </Link>
          </div>

          {notifLoading ? (
            <div className="space-y-3" aria-label={t.notifications.loading}>
              <Skeleton className="h-14 w-full rounded-xl" />
              <Skeleton className="h-14 w-full rounded-xl" />
            </div>
          ) : notifications.length === 0 ? (
            <EmptyState
              icon={
                <Bell
                  className="h-[18px] w-[18px] shrink-0"
                  strokeWidth={1.75}
                />
              }
              title={t.officer.noNotifications}
              description={t.officer.notificationsSubtitle}
            />
          ) : (
            <div className="divide-y divide-[#123C3A]/8">
              {notifications.map((n) => {
                const localized = localizeNotificationText(locale, n);
                return (
                <div
                  key={n._id}
                  className={`flex flex-col gap-2 py-3.5 text-sm sm:flex-row sm:items-start sm:justify-between sm:gap-3 ${
                    n.isRead
                      ? "opacity-75"
                      : "rounded-r-xl border-l-2 border-[#187C68] bg-[#8DDDD0]/10 pl-3.5 pr-2"
                  }`}
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="break-words font-semibold text-[#123C3A]">{localized.title}</p>
                    <p className="break-words text-xs leading-relaxed text-[#52636A]">
                      {localized.message}
                    </p>
                    <p className="text-[11px] text-[#52636A]/80 tabular-nums">
                      {new Date(n.createdAt).toLocaleString(dateLocale)}
                    </p>
                  </div>
                    {n.complaintId && (
                      <Link
                        href={`/officer/complaints/${n.complaintId}`}
                        className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-medium text-[#187C68] transition-colors hover:text-[#123C3A]"
                      >
                        <span>{t.notifications.viewAction}</span>
                        <span aria-hidden="true">→</span>
                      </Link>
                    )}
                </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
