"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { AlertCircle, Droplets, Info, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PublicComplaint, publicApi } from "@/lib/api";
import {
  GEOGRAPHIC_DISCLAIMER,
  resolvePublicMapViewState,
} from "@/lib/publicMapState";
import { COMPLAINT_CATEGORIES } from "@/types/complaint";

const PublicComplaintsMap = dynamic(
  () => import("@/components/PublicComplaintsMap"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[520px] items-center justify-center rounded-xl border border-[#D5E0D9] bg-[#DCEBE3]/30 text-sm text-[#4A635C]">
        Loading public lake map...
      </div>
    ),
  }
);

export default function PublicMapPage() {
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
          err instanceof Error
            ? err.message
            : "Failed to load public complaints"
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [status, category, reloadNonce]);

  const hasActiveFilters = Boolean(status || category);
  const viewState = resolvePublicMapViewState({
    loading,
    error,
    count: complaints.length,
    hasActiveFilters,
  });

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
    <div className="min-h-screen bg-[#F4F5EF] text-[#123D32]">
      <header className="border-b border-[#D5E0D9] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2 font-bold text-xl">
            <Droplets className="h-6 w-6 text-[#237C70]" />
            <span>JheelRakshak</span>
          </Link>
          <div className="flex items-center gap-3">
            <Link href="/citizen/report">
              <Button size="sm">Report an Issue</Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-5 px-4 py-8 sm:px-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Public Lake Protection Map
            </h1>
            <p className="text-sm text-[#4A635C]">
              Anonymized environmental reports around Udaipur&apos;s lakes.
            </p>
          </div>

          <search aria-label="Filter public complaints">
            <div className="flex flex-wrap items-end gap-3">
              <div className="flex min-w-40 flex-1 flex-col gap-1 sm:flex-none">
                <label
                  htmlFor="status-filter"
                  className="text-xs font-medium text-[#4A635C]"
                >
                  Status
                </label>
                <select
                  id="status-filter"
                  name="status-filter"
                  value={status}
                  onChange={(e) => handleStatusChange(e.target.value)}
                  className="h-11 rounded-lg border border-[#D5E0D9] bg-white px-3 text-sm text-[#123D32] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#237C70]"
                >
                  <option value="">All Statuses</option>
                  <option value="pending">Pending</option>
                  <option value="in_progress">In Progress</option>
                  <option value="resolved">Resolved</option>
                </select>
              </div>

              <div className="flex min-w-48 flex-1 flex-col gap-1 sm:flex-none">
                <label
                  htmlFor="category-filter"
                  className="text-xs font-medium text-[#4A635C]"
                >
                  Category
                </label>
                <select
                  id="category-filter"
                  name="category-filter"
                  value={category}
                  onChange={(e) => handleCategoryChange(e.target.value)}
                  className="h-11 rounded-lg border border-[#D5E0D9] bg-white px-3 text-sm text-[#123D32] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#237C70]"
                >
                  <option value="">All Categories</option>
                  {COMPLAINT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </search>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#D5E0D9] bg-white px-4 py-2.5 text-xs">
          <p
            role="status"
            aria-live="polite"
            className="font-semibold text-[#123D32] tabular-nums"
          >
            {viewState.countLabel}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="font-medium text-[#237C70] underline-offset-2 hover:underline"
            >
              Clear filters
            </button>
          )}
        </div>

        {viewState.status === "empty" && (
          <div
            role="status"
            className="rounded-xl border border-[#D5E0D9] bg-white px-4 py-3 text-sm text-[#123D32]"
          >
            <p className="font-semibold">{viewState.title}</p>
            <p className="mt-0.5 text-xs text-[#4A635C]">
              {viewState.description}
            </p>
          </div>
        )}

        {viewState.status === "loading" ? (
          <div className="flex h-[520px] items-center justify-center rounded-xl border border-[#D5E0D9] bg-white text-sm text-[#4A635C]">
            Loading anonymized reports...
          </div>
        ) : viewState.status === "error" ? (
          <div
            role="alert"
            className="flex h-[520px] flex-col items-center justify-center gap-4 rounded-xl border border-[#D5E0D9] bg-white px-6 text-center"
          >
            <AlertCircle className="h-8 w-8 text-[#B91C1C]" />
            <div className="space-y-1">
              <p className="text-base font-semibold text-[#123D32]">
                Unable to load public complaints
              </p>
              <p className="text-sm text-[#4A635C]">{viewState.message}</p>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={handleRetry}>
              <RefreshCw className="h-4 w-4" />
              Retry
            </Button>
          </div>
        ) : (
          <PublicComplaintsMap complaints={complaints} />
        )}

        <p className="flex items-start gap-2 rounded-lg border border-[#D5E0D9] bg-[#DCEBE3]/40 px-3.5 py-2.5 text-xs leading-relaxed text-[#4A635C]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#237C70]" aria-hidden="true" />
          <span>{GEOGRAPHIC_DISCLAIMER}</span>
        </p>
      </main>
    </div>
  );
}
