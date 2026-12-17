"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, FileText, PlusCircle, RefreshCw } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { CitizenNav } from "@/components/CitizenNav";
import { ComplaintStatusBadges } from "@/components/ComplaintStatusBadge";
import { useLanguage } from "@/components/LanguageProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError, complaintsApi } from "@/lib/api";
import {
  formatLocalizedReportCount,
  translateCategory,
  translateStatus,
} from "@/lib/i18n";
import {
  type CitizenStatusFilter,
  filterCitizenComplaints,
} from "@/lib/i18n/citizenHelpers";
import type { Complaint } from "@/types/complaint";

const STATUS_FILTERS: CitizenStatusFilter[] = [
  "all",
  "pending",
  "in_progress",
  "resolved",
];

export default function CitizenComplaintsListPage() {
  const { refreshAuth } = useAuth();
  const { locale, t } = useLanguage();
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [statusFilter, setStatusFilter] = useState<CitizenStatusFilter>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const dateLocale = locale === "hi" ? "hi-IN" : "en-IN";

  const fetchComplaints = useCallback(async () => {
    try {
      const res = await complaintsApi.getMy();
      setComplaints(res.data.complaints);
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
    complaintsApi
      .getMy()
      .then((res) => {
        if (active) {
          setComplaints(res.data.complaints);
          setError(null);
        }
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401) {
          void refreshAuth();
          return;
        }
        setError(err instanceof Error ? err.message : t.common.unavailable);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshAuth, t.common.unavailable]);

  const filteredComplaints = filterCitizenComplaints(complaints, statusFilter);

  return (
    <div className="min-h-screen bg-[#F6F4EE] text-[#0F382F]">
      <CitizenNav />
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <div className="flex flex-col justify-between gap-4 border-b border-[#DCD8CD] pb-5 sm:flex-row sm:items-end">
          <div className="space-y-1">
            <h1 className="font-serif text-2xl font-bold tracking-tight text-[#0F382F] sm:text-3xl">
              {t.citizen.myComplaintsTitle}
            </h1>
            <p className="text-sm text-[#455F59]">
              {t.citizen.myComplaintsSubtitle}
            </p>
          </div>
          <Link href="/citizen/report" className="shrink-0">
            <Button variant="terracotta" size="sm">
              <PlusCircle className="h-4 w-4" />
              {t.nav.reportIssue}
            </Button>
          </Link>
        </div>

        <Card className="border-[#DCD8CD] bg-[#FFFDF8]">
          <CardHeader className="flex flex-col justify-between gap-3 border-b border-[#DCD8CD]/70 pb-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2.5">
              <CardTitle className="text-base text-[#0F382F]">
                {t.citizen.submissionsTitle}
              </CardTitle>
              {!loading && !error && (
                <span className="rounded-full border border-[#DCD8CD] bg-[#EEEAE0] px-2.5 py-0.5 text-xs font-medium text-[#354B46]">
                  {formatLocalizedReportCount(locale, filteredComplaints.length)}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {STATUS_FILTERS.map((key) => {
                const active = statusFilter === key;
                const label =
                  key === "all"
                    ? t.citizen.filterAll
                    : translateStatus(locale, key);
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setStatusFilter(key)}
                    className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                      active
                        ? "bg-[#0F382F] text-[#F6F4EE]"
                        : "border border-[#DCD8CD] bg-[#FFFDF8] text-[#455F59] hover:border-[#1E6F64]/45 hover:text-[#0F382F]"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </CardHeader>

          <CardContent className="pt-4">
            {loading ? (
              <div className="space-y-3" aria-label={t.citizen.loadingReports}>
                <Skeleton className="h-20 w-full rounded-xl" />
                <Skeleton className="h-20 w-full rounded-xl" />
                <Skeleton className="h-20 w-full rounded-xl" />
              </div>
            ) : error ? (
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
                    void fetchComplaints();
                  }}
                >
                  <RefreshCw className="h-4 w-4" />
                  {t.common.retry}
                </Button>
              </div>
            ) : filteredComplaints.length === 0 ? (
              <EmptyState
                icon={<FileText className="h-6 w-6" />}
                title={t.citizen.noComplaintsFound}
                description={
                  complaints.length === 0
                    ? t.citizen.emptyReports
                    : t.citizen.myComplaintsSubtitle
                }
                action={
                  statusFilter !== "all" && complaints.length > 0 ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setStatusFilter("all")}
                    >
                      {t.common.clearFilters}
                    </Button>
                  ) : (
                    <Link href="/citizen/report">
                      <Button variant="terracotta" size="sm">
                        <PlusCircle className="h-4 w-4" />
                        {t.citizen.reportFirstIssue}
                      </Button>
                    </Link>
                  )
                }
              />
            ) : (
              <div className="divide-y divide-[#DCD8CD]">
                {filteredComplaints.map((c) => (
                  <Link
                    key={c._id}
                    href={`/citizen/complaints/${c._id}`}
                    className="flex flex-col justify-between gap-3 rounded-lg py-4 transition-colors hover:bg-[#EEEAE0]/60 sm:flex-row sm:items-center sm:px-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <span className="font-mono text-xs font-semibold text-[#1E6F64]">
                        {c.complaintId}
                      </span>
                      <p className="font-semibold text-[#0F382F]">
                        {translateCategory(locale, c.category)}
                      </p>
                      <p className="line-clamp-1 text-xs text-[#455F59]">
                        {c.description}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-start gap-2 text-xs sm:items-end">
                      <ComplaintStatusBadges complaint={c} showReason />
                      <span className="text-[#6A7E78]">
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
