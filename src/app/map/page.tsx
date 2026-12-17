"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { AlertCircle, Info, RefreshCw } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { PublicHeader } from "@/components/PublicHeader";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { PublicComplaint, publicApi } from "@/lib/api";
import {
  formatLocalizedReportCount,
  translateCategory,
  translateStatus,
} from "@/lib/i18n";
import { resolvePublicMapViewState } from "@/lib/publicMapState";
import { COMPLAINT_CATEGORIES } from "@/types/complaint";

function PublicMapSkeleton() {
  return (
    <div className="flex h-[520px] flex-col justify-between rounded-xl border border-[#DCD8CD] bg-white p-5">
      <div className="flex items-center justify-between">
        <Skeleton className="h-5 w-44" />
        <Skeleton className="h-5 w-24" />
      </div>
      <Skeleton className="h-80 w-full" />
      <Skeleton className="h-8 w-64" />
    </div>
  );
}

const PublicComplaintsMap = dynamic(
  () => import("@/components/PublicComplaintsMap"),
  {
    ssr: false,
    loading: () => <PublicMapSkeleton />,
  }
);

export default function PublicMapPage() {
  const { locale, t } = useLanguage();
  const [complaints, setComplaints] = useState<PublicComplaint[]>([]);
  const [status, setStatus] = useState("");
  const [category, setCategory] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    let active = true;
    publicApi
      .getComplaints({
        status: status || undefined,
        category: category || undefined,
      })
      .then((res) => {
        if (!active) return;
        setComplaints(res.data.complaints);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : t.publicMap.errorTitle
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [status, category, reloadNonce, t.publicMap.errorTitle]);

  const hasActiveFilters = Boolean(status || category);
  const viewState = resolvePublicMapViewState({
    loading,
    error,
    count: complaints.length,
    hasActiveFilters,
  });

  const localizedCountLabel =
    viewState.status === "loading"
      ? t.publicMap.loadingReports
      : viewState.status === "error"
        ? t.common.unavailable
        : formatLocalizedReportCount(locale, complaints.length);

  function handleStatusChange(nextStatus: string) {
    setLoading(true);
    setError(null);
    setStatus(nextStatus);
  }

  function handleCategoryChange(nextCategory: string) {
    setLoading(true);
    setError(null);
    setCategory(nextCategory);
  }

  function handleClearFilters() {
    if (!hasActiveFilters) return;
    setLoading(true);
    setError(null);
    setStatus("");
    setCategory("");
  }

  function handleRetry() {
    setLoading(true);
    setError(null);
    setReloadNonce((prev) => prev + 1);
  }

  return (
    <div className="min-h-screen bg-[#F6F4EE] text-[#0F382F]">
      <PublicHeader activeRoute="/map" />

      <main className="mx-auto max-w-6xl space-y-5 px-3 py-6 sm:px-6 sm:py-8">
        <div className="jr-fade-in flex flex-col justify-between gap-4 border-b border-[#DCD8CD] pb-5 lg:flex-row lg:items-end">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#B85338]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#B85338]" aria-hidden="true" />
              {t.meta.civicEdition}
            </span>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0F382F] sm:text-3xl">
              {t.publicMap.title}
            </h1>
            <p className="text-sm text-[#4B615A]">{t.publicMap.subtitle}</p>
          </div>

          <search aria-label={t.publicMap.filterRegionLabel} className="w-full lg:w-auto">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-end">
              <div className="flex min-w-0 flex-col gap-1 lg:w-44">
                <label
                  htmlFor="status-filter"
                  className="text-xs font-medium text-[#4B615A]"
                >
                  {t.publicMap.statusLabel}
                </label>
                <select
                  id="status-filter"
                  name="status-filter"
                  value={status}
                  onChange={(e) => handleStatusChange(e.target.value)}
                  className="h-11 w-full rounded-lg border border-[#DCD8CD] bg-white px-3 text-sm text-[#0F382F] focus-visible:border-[#1E6F64] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E6F64]/30"
                >
                  <option value="">{t.publicMap.allStatuses}</option>
                  <option value="pending">{translateStatus(locale, "pending")}</option>
                  <option value="in_progress">
                    {translateStatus(locale, "in_progress")}
                  </option>
                  <option value="resolved">{translateStatus(locale, "resolved")}</option>
                </select>
              </div>

              <div className="flex min-w-0 flex-col gap-1 lg:w-56">
                <label
                  htmlFor="category-filter"
                  className="text-xs font-medium text-[#4B615A]"
                >
                  {t.publicMap.categoryLabel}
                </label>
                <select
                  id="category-filter"
                  name="category-filter"
                  value={category}
                  onChange={(e) => handleCategoryChange(e.target.value)}
                  className="h-11 w-full rounded-lg border border-[#DCD8CD] bg-white px-3 text-sm text-[#0F382F] focus-visible:border-[#1E6F64] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E6F64]/30"
                >
                  <option value="">{t.publicMap.allCategories}</option>
                  {COMPLAINT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {translateCategory(locale, c)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </search>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#DCD8CD] bg-white px-4 py-2.5 text-xs">
          <p
            role="status"
            aria-live="polite"
            className="font-semibold text-[#0F382F] tabular-nums"
          >
            {localizedCountLabel}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="font-semibold text-[#B85338] underline-offset-2 hover:underline"
            >
              {t.common.clearFilters}
            </button>
          )}
        </div>

        {viewState.status === "empty" && (
          <div role="status">
            <EmptyState
              title={t.publicMap.emptyTitle}
              description={t.publicMap.emptyDescription}
              className="bg-white py-5"
              action={
                hasActiveFilters ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleClearFilters}
                  >
                    {t.common.clearFilters}
                  </Button>
                ) : undefined
              }
            />
          </div>
        )}

        {viewState.status === "loading" ? (
          <div
            role="status"
            aria-label={t.publicMap.loadingReports}
            className="space-y-3"
          >
            <p className="text-xs font-medium text-[#4B615A]">
              {t.publicMap.loadingReports}
            </p>
            <PublicMapSkeleton />
          </div>
        ) : viewState.status === "error" ? (
          <div
            role="alert"
            className="flex h-[520px] flex-col items-center justify-center gap-4 rounded-xl border border-[#DCD8CD] bg-white px-6 text-center"
          >
            <AlertCircle className="h-8 w-8 text-[#B42318]" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-base font-semibold text-[#0F382F]">
                {t.publicMap.errorTitle}
              </p>
              <p className="text-sm text-[#4B615A]">{viewState.message}</p>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={handleRetry}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              {t.common.retry}
            </Button>
          </div>
        ) : (
          <PublicComplaintsMap complaints={complaints} />
        )}

        <p className="flex items-start gap-2.5 rounded-lg border border-[#DCD8CD] bg-[#EEEAE0]/70 px-3.5 py-2.5 text-xs leading-relaxed text-[#4B615A]">
          <Info
            className="mt-0.5 h-4 w-4 shrink-0 text-[#1E6F64]"
            aria-hidden="true"
          />
          <span>{t.publicMap.disclaimer}</span>
        </p>
      </main>
    </div>
  );
}
