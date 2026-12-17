"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Bell,
  CheckCircle2,
  ClipboardList,
  Clock,
  Map,
  RefreshCw,
  Wrench,
} from "lucide-react";
import { AnimatedCounter } from "@/components/AnimatedCounter";
import { useAuth } from "@/components/AuthProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { useNotifications } from "@/components/NotificationProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError, complaintsApi } from "@/lib/api";
import {
  translateCategory,
  translatePriority,
  translateStatus,
} from "@/lib/i18n";
import { getSocket } from "@/lib/socket";
import type { Complaint } from "@/types/complaint";
import type { OfficerSummary } from "@/types/notification";

const PRIORITY_VARIANT: Record<
  Complaint["priority"],
  "danger" | "warning" | "secondary"
> = {
  critical: "danger",
  high: "danger",
  medium: "warning",
  low: "secondary",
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
      setError(err instanceof Error ? err.message : t.common.unavailable);
    } finally {
      setLoading(false);
    }
  }, [refreshAuth, t.common.unavailable]);

  useEffect(() => {
    let active = true;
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
        const msg = err instanceof Error ? err.message : t.common.unavailable;
        setError(msg);
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();

    const socket = getSocket();
    const onAssigned = () => {
      void load();
    };
    socket.on("connect", load);
    socket.on("complaint.assigned", onAssigned);
    return () => {
      active = false;
      socket.off("connect", load);
      socket.off("complaint.assigned", onAssigned);
    };
  }, [refreshAuth, t.common.unavailable]);

  const metrics = [
    {
      label: t.officer.totalAssigned,
      value: summary.total,
      icon: ClipboardList,
      iconClass: "text-[#1E6F64]",
      borderClass: "border-t-[#1E6F64]",
      valueClass: "text-[#0F382F]",
    },
    {
      label: t.landing.statsPending,
      value: summary.pending,
      icon: Clock,
      iconClass: "text-[#B38734]",
      borderClass: "border-t-[#B38734]",
      valueClass: "text-[#0F382F]",
    },
    {
      label: t.landing.statsInProgress,
      value: summary.in_progress,
      icon: Wrench,
      iconClass: "text-[#0F382F]",
      borderClass: "border-t-[#0F382F]",
      valueClass: "text-[#0F382F]",
    },
    {
      label: t.landing.statsResolved,
      value: summary.resolved,
      icon: CheckCircle2,
      iconClass: "text-[#1E6F64]",
      borderClass: "border-t-[#1E6F64]",
      valueClass: "text-[#0F382F]",
    },
    {
      label: t.officer.highPriority,
      value: summary.highPriority,
      icon: AlertTriangle,
      iconClass: "text-[#B85338]",
      borderClass: "border-t-[#B85338]",
      valueClass: "text-[#B85338]",
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#DCD8CD] pb-5 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#1E6F64]">
            {t.nav.officerSubtitle}
          </p>
          <h1 className="font-serif text-2xl font-bold tracking-tight text-[#0F382F] sm:text-3xl">
            {t.officer.dashboardTitle}
          </h1>
          <p className="text-sm text-[#455F59]">{t.officer.dashboardSubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href="/officer/complaints">
            <Button variant="default" size="sm">
              <ClipboardList className="h-4 w-4" />
              {t.nav.complaints}
            </Button>
          </Link>
          <Link href="/officer/map">
            <Button variant="outline" size="sm">
              <Map className="h-4 w-4" />
              {t.nav.mapView}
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
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setLoading(true);
              void reloadAssigned();
            }}
          >
            <RefreshCw className="h-4 w-4" />
            {t.common.retry}
          </Button>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {metrics.map((metric) => {
          const Icon = metric.icon;
          return (
            <Card
              key={metric.label}
              className={`border-[#DCD8CD] border-t-2 ${metric.borderClass} bg-[#FFFDF8]`}
            >
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-xs font-semibold uppercase tracking-wider text-[#455F59]">
                  {metric.label}
                </CardTitle>
                <Icon className={`h-4 w-4 ${metric.iconClass}`} />
              </CardHeader>
              <CardContent>
                {loading ? (
                  <Skeleton className="h-8 w-14" />
                ) : (
                  <div className={`font-serif text-2xl font-bold ${metric.valueClass}`}>
                    <AnimatedCounter value={metric.value} />
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="border-[#DCD8CD] bg-[#FFFDF8]">
          <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-[#DCD8CD]/70 pb-4">
            <CardTitle className="text-base font-semibold text-[#0F382F]">
              {t.officer.recentAssignments}
            </CardTitle>
            <Link
              href="/officer/complaints"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E6F64] transition-colors hover:text-[#0F382F]"
            >
              {t.common.viewAll}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="pt-4">
            {loading ? (
              <div className="space-y-3" aria-label={t.officer.loadingAssignments}>
                <Skeleton className="h-16 w-full rounded-xl" />
                <Skeleton className="h-16 w-full rounded-xl" />
                <Skeleton className="h-16 w-full rounded-xl" />
              </div>
            ) : complaints.length === 0 ? (
              <EmptyState
                icon={<ClipboardList className="h-6 w-6" />}
                title={t.officer.noAssignments}
                description={t.officer.dashboardSubtitle}
              />
            ) : (
              <div className="divide-y divide-[#DCD8CD]">
                {complaints.map((c) => (
                  <Link
                    key={c._id}
                    href={`/officer/complaints/${c._id}`}
                    className="flex flex-col justify-between gap-2 rounded-lg py-3.5 transition-colors hover:bg-[#EEEAE0]/60 sm:flex-row sm:items-center sm:px-2.5"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-[#1E6F64]">
                          {c.complaintId}
                        </span>
                        {c.wardName && (
                          <span className="text-[11px] text-[#6A7E78]">
                            • {c.wardName}
                          </span>
                        )}
                      </div>
                      <p className="truncate text-sm font-semibold text-[#0F382F]">
                        {translateCategory(locale, c.category)}
                      </p>
                      <p className="line-clamp-1 text-xs text-[#455F59]">
                        {c.description}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-1.5 sm:flex-col sm:items-end">
                      <Badge variant={PRIORITY_VARIANT[c.priority] ?? "secondary"}>
                        {translatePriority(locale, c.priority)}
                      </Badge>
                      <span className="text-[11px] text-[#6A7E78]">
                        {translateStatus(locale, c.status)}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-[#DCD8CD] bg-[#FFFDF8]">
          <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-[#DCD8CD]/70 pb-4">
            <CardTitle className="flex items-center gap-2 text-base font-semibold text-[#0F382F]">
              <Bell className="h-4 w-4 text-[#1E6F64]" />
              {t.officer.recentNotifications}
            </CardTitle>
            <Link
              href="/officer/notifications"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E6F64] transition-colors hover:text-[#0F382F]"
            >
              {t.common.viewAll}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="pt-4">
            {notifLoading ? (
              <div className="space-y-3" aria-label={t.notifications.loading}>
                <Skeleton className="h-14 w-full rounded-xl" />
                <Skeleton className="h-14 w-full rounded-xl" />
              </div>
            ) : notifications.length === 0 ? (
              <EmptyState
                icon={<Bell className="h-6 w-6" />}
                title={t.officer.noNotifications}
                description={t.officer.notificationsSubtitle}
              />
            ) : (
              <div className="divide-y divide-[#DCD8CD]">
                {notifications.map((n) => (
                  <div
                    key={n._id}
                    className={`flex items-start justify-between gap-3 py-3 text-sm ${
                      n.isRead ? "opacity-80" : "border-l-2 border-[#1E6F64] pl-3"
                    }`}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="font-medium text-[#0F382F]">{n.title}</p>
                      <p className="text-xs leading-relaxed text-[#455F59]">
                        {n.message}
                      </p>
                      <p className="text-[11px] text-[#6A7E78]">
                        {new Date(n.createdAt).toLocaleString(dateLocale)}
                      </p>
                    </div>
                    {n.complaintId && (
                      <Link
                        href={`/officer/complaints/${n.complaintId}`}
                        className="shrink-0 text-xs font-semibold text-[#1E6F64] hover:underline"
                      >
                        {t.notifications.viewAction}
                      </Link>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
