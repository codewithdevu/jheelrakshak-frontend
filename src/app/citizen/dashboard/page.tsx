"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileText,
  MapPin,
  PlusCircle,
  RefreshCw,
} from "lucide-react";
import { AnimatedCounter } from "@/components/AnimatedCounter";
import { useAuth } from "@/components/AuthProvider";
import { CitizenNav } from "@/components/CitizenNav";
import { ComplaintStatusBadges } from "@/components/ComplaintStatusBadge";
import { useLanguage } from "@/components/LanguageProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError, complaintsApi } from "@/lib/api";
import { translateCategory } from "@/lib/i18n";
import { getSocket } from "@/lib/socket";
import type { Complaint, ComplaintSummary } from "@/types/complaint";

export default function CitizenDashboardPage() {
  const { refreshAuth } = useAuth();
  const { locale, t } = useLanguage();
  const [summary, setSummary] = useState<ComplaintSummary>({
    total: 0,
    pending: 0,
    in_progress: 0,
    resolved: 0,
  });
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const dateLocale = locale === "hi" ? "hi-IN" : "en-IN";

  const loadComplaints = useCallback(async () => {
    try {
      const res = await complaintsApi.getMy();
      setSummary(res.data.summary);
      setComplaints(res.data.complaints);
      setError(null);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        void refreshAuth();
        return;
      }
      const message =
        err instanceof Error ? err.message : t.common.unavailable;
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [refreshAuth, t.common.unavailable]);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await complaintsApi.getMy();
        if (!active) return;
        setSummary(res.data.summary);
        setComplaints(res.data.complaints);
        setError(null);
      } catch (err) {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401) {
          void refreshAuth();
          return;
        }
        const message =
          err instanceof Error ? err.message : t.common.unavailable;
        setError(message);
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();

    const socket = getSocket();
    socket.on("connect", load);
    socket.on("complaint.assigned", load);
    socket.on("complaint.manual_review_required", load);
    socket.on("complaint.status_updated", load);

    return () => {
      active = false;
      socket.off("connect", load);
      socket.off("complaint.assigned", load);
      socket.off("complaint.manual_review_required", load);
      socket.off("complaint.status_updated", load);
    };
  }, [refreshAuth, t.common.unavailable]);

  const metrics = [
    {
      label: t.landing.statsTotal,
      value: summary.total,
      icon: FileText,
      iconClass: "text-[#1E6F64]",
      accentClass: "border-t-[#1E6F64]",
    },
    {
      label: t.landing.statsPending,
      value: summary.pending,
      icon: Clock,
      iconClass: "text-[#B38734]",
      accentClass: "border-t-[#B38734]",
    },
    {
      label: t.landing.statsInProgress,
      value: summary.in_progress,
      icon: MapPin,
      iconClass: "text-[#0F382F]",
      accentClass: "border-t-[#0F382F]",
    },
    {
      label: t.landing.statsResolved,
      value: summary.resolved,
      icon: CheckCircle2,
      iconClass: "text-[#1E6F64]",
      accentClass: "border-t-[#1E6F64]",
    },
  ];

  return (
    <div className="min-h-screen bg-[#F6F4EE] text-[#0F382F]">
      <CitizenNav />
      <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
        <div className="flex flex-col justify-between gap-4 border-b border-[#DCD8CD] pb-6 sm:flex-row sm:items-end">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#1E6F64]">
              {t.meta.civicEdition}
            </p>
            <h1 className="font-serif text-2xl font-bold tracking-tight text-[#0F382F] sm:text-3xl">
              {t.citizen.dashboardTitle}
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-[#455F59]">
              {t.citizen.dashboardSubtitle}
            </p>
          </div>
          <Link href="/citizen/report" className="shrink-0">
            <Button variant="terracotta" size="lg">
              <PlusCircle className="h-4 w-4" />
              {t.citizen.reportNewIssue}
            </Button>
          </Link>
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
                void loadComplaints();
              }}
            >
              <RefreshCw className="h-4 w-4" />
              {t.common.retry}
            </Button>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {metrics.map((metric) => {
            const Icon = metric.icon;
            return (
              <Card
                key={metric.label}
                className={`border-[#DCD8CD] border-t-2 ${metric.accentClass} bg-[#FFFDF8]`}
              >
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-xs font-semibold uppercase tracking-wider text-[#455F59]">
                    {metric.label}
                  </CardTitle>
                  <Icon className={`h-4 w-4 ${metric.iconClass}`} />
                </CardHeader>
                <CardContent>
                  {loading ? (
                    <Skeleton className="h-9 w-16" />
                  ) : (
                    <div className="font-serif text-3xl font-bold text-[#0F382F]">
                      <AnimatedCounter value={metric.value} />
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>

        <Card className="border-[#DCD8CD] bg-[#FFFDF8]">
          <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-[#DCD8CD]/70 pb-4">
            <CardTitle className="text-base font-semibold text-[#0F382F]">
              {t.citizen.recentReports}
            </CardTitle>
            {complaints.length > 0 && (
              <Link
                href="/citizen/complaints"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E6F64] transition-colors hover:text-[#0F382F]"
              >
                {t.common.viewAll}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </CardHeader>
          <CardContent className="pt-4">
            {loading ? (
              <div className="space-y-3" aria-label={t.citizen.loadingReports}>
                <Skeleton className="h-20 w-full rounded-xl" />
                <Skeleton className="h-20 w-full rounded-xl" />
                <Skeleton className="h-20 w-full rounded-xl" />
              </div>
            ) : complaints.length === 0 ? (
              <EmptyState
                icon={<FileText className="h-6 w-6" />}
                title={t.citizen.emptyReports}
                description={t.citizen.dashboardSubtitle}
                action={
                  <Link href="/citizen/report">
                    <Button variant="terracotta" size="sm">
                      <PlusCircle className="h-4 w-4" />
                      {t.citizen.reportFirstIssue}
                    </Button>
                  </Link>
                }
              />
            ) : (
              <div className="divide-y divide-[#DCD8CD]">
                {complaints.map((c) => (
                  <Link
                    key={c._id}
                    href={`/citizen/complaints/${c._id}`}
                    className="flex flex-col justify-between gap-3 rounded-lg py-4 transition-colors hover:bg-[#EEEAE0]/60 sm:flex-row sm:items-center sm:px-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-[#1E6F64]">
                          {c.complaintId}
                        </span>
                        <span className="font-semibold text-[#0F382F]">
                          {translateCategory(locale, c.category)}
                        </span>
                      </div>
                      <p className="line-clamp-1 text-sm text-[#455F59]">
                        {c.description}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
                      <ComplaintStatusBadges complaint={c} showReason />
                      <span className="text-xs text-[#6A7E78]">
                        {new Date(c.createdAt).toLocaleDateString(dateLocale)}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
