"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ChevronDown,
  ClipboardList,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError, complaintsApi } from "@/lib/api";
import {
  formatLocalizedReportCount,
  translateCategory,
  translatePriority,
  translateStatus,
} from "@/lib/i18n";
import { localizeApiError } from "@/lib/i18n/dynamicHelpers";
import type { Complaint } from "@/types/complaint";

const PRIORITY_PILL_CLASSES: Record<Complaint["priority"], string> = {
  critical: "border border-red-200/90 bg-red-50/90 text-[#991B1B]",
  high: "border border-red-200/90 bg-red-50/90 text-[#991B1B]",
  medium: "border border-amber-200/90 bg-amber-50/90 text-amber-800",
  low: "border border-[#123C3A]/12 bg-[#F7F8F3] text-[#52636A]",
};

const STATUS_PILL_CLASSES: Record<Complaint["status"], string> = {
  pending: "border border-amber-200/90 bg-amber-50/90 text-amber-800",
  in_progress: "border border-[#187C68]/20 bg-[#8DDDD0]/25 text-[#123C3A]",
  resolved: "border border-[#187C68]/25 bg-[#187C68]/12 text-[#123C3A]",
};

export default function OfficerComplaintsPage() {
  const router = useRouter();
  const { refreshAuth } = useAuth();
  const { locale, t } = useLanguage();
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [status, setStatus] = useState("");
  const [priority, setPriority] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const localeRef = useRef(locale);
  const unavailableRef = useRef(t.common.unavailable);

  useEffect(() => {
    localeRef.current = locale;
    unavailableRef.current = t.common.unavailable;
  }, [locale, t.common.unavailable]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const dateLocale = locale === "hi" ? "hi-IN" : "en-IN";
  const hasFilters = Boolean(status || priority || search.trim());

  const fetchComplaints = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await complaintsApi.getAssigned({
        status: status || undefined,
        priority: priority || undefined,
        search: debouncedSearch || undefined,
      });
      setComplaints(res.data.complaints);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        void refreshAuth();
        return;
      }
      setError(localizeApiError(localeRef.current, err, unavailableRef.current));
    } finally {
      setLoading(false);
    }
  }, [status, priority, debouncedSearch, refreshAuth]);

  useEffect(() => {
    let active = true;
    complaintsApi
      .getAssigned({
        status: status || undefined,
        priority: priority || undefined,
        search: debouncedSearch || undefined,
      })
      .then((res) => {
        if (!active) return;
        setComplaints(res.data.complaints);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401) {
          void refreshAuth();
          return;
        }
        setError(localizeApiError(localeRef.current, err, unavailableRef.current));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [status, priority, debouncedSearch, refreshAuth]);

  function clearFilters() {
    setStatus("");
    setPriority("");
    setSearch("");
  }

  return (
    <div className="space-y-6">
      {/* Clean Lakeglass Page Header */}
      <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div className="min-w-0 space-y-1">
          <h1 className="jr-sans text-2xl font-semibold tracking-tight text-[#123C3A] sm:text-[28px]">
            {t.officer.assignedComplaintsTitle}
          </h1>
          <p className="break-words text-sm text-[#52636A]">
            {t.officer.assignedComplaintsSubtitle}
          </p>
        </div>

        {!loading && !error && (
          <span className="inline-flex h-8 w-fit shrink-0 items-center whitespace-nowrap rounded-full border border-[#123C3A]/10 bg-white/80 px-3.5 text-xs font-medium text-[#123C3A] tabular-nums backdrop-blur-md">
            {formatLocalizedReportCount(locale, complaints.length)}
          </span>
        )}
      </header>

      {/* Clean inline filter row (no redundant wrapper card or FILTERS label) */}
      <div
        role="search"
        aria-label={t.officer.filtersTitle}
        className="flex flex-col gap-2.5 sm:flex-row sm:items-center"
      >
        <div className="relative flex min-w-0 flex-1 items-center sm:max-w-sm">
          <Search
            className="pointer-events-none absolute left-3.5 z-10 h-[18px] w-[18px] shrink-0 text-[#52636A]"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <input
            id="officer-search"
            name="search"
            type="search"
            aria-label={t.officer.searchLabel}
            placeholder={t.officer.searchPlaceholder}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-11 w-full rounded-full border border-[#123C3A]/10 bg-white/80 pl-10 pr-4 text-xs text-[#123C3A] placeholder:text-[#52636A]/70 backdrop-blur-md transition-colors focus:border-[#187C68] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#187C68]/20 sm:h-10"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
          <div className="relative flex min-w-[132px] flex-1 items-center sm:w-40 sm:flex-none">
            <select
              id="officer-status-filter"
              name="status"
              aria-label={t.officer.statusFilterLabel}
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="h-11 w-full truncate appearance-none rounded-full border border-[#123C3A]/10 bg-white/80 pl-4 pr-9 text-xs font-medium text-[#123C3A] backdrop-blur-md transition-colors focus:border-[#187C68] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#187C68]/20 sm:h-10"
            >
              <option value="">{t.officer.allStatuses}</option>
              <option value="pending">{translateStatus(locale, "pending")}</option>
              <option value="in_progress">
                {translateStatus(locale, "in_progress")}
              </option>
              <option value="resolved">
                {translateStatus(locale, "resolved")}
              </option>
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-3 h-[18px] w-[18px] shrink-0 text-[#52636A]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </div>

          <div className="relative flex min-w-[132px] flex-1 items-center sm:w-40 sm:flex-none">
            <select
              id="officer-priority-filter"
              name="priority"
              aria-label={t.officer.priorityFilterLabel}
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              className="h-11 w-full truncate appearance-none rounded-full border border-[#123C3A]/10 bg-white/80 pl-4 pr-9 text-xs font-medium text-[#123C3A] backdrop-blur-md transition-colors focus:border-[#187C68] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#187C68]/20 sm:h-10"
            >
              <option value="">{t.officer.allPriorities}</option>
              <option value="critical">
                {translatePriority(locale, "critical")}
              </option>
              <option value="high">{translatePriority(locale, "high")}</option>
              <option value="medium">
                {translatePriority(locale, "medium")}
              </option>
              <option value="low">{translatePriority(locale, "low")}</option>
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-3 h-[18px] w-[18px] shrink-0 text-[#52636A]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </div>

          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-xs font-medium text-[#52636A] transition-colors hover:bg-[#8DDDD0]/20 hover:text-[#123C3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68] sm:h-9"
            >
              <X
                className="h-[18px] w-[18px] shrink-0"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>{t.common.clearFilters}</span>
            </button>
          )}
        </div>
      </div>

      {/* Complaints List / Table */}
      <section className="overflow-hidden rounded-2xl border border-[#123C3A]/10 bg-white/85 backdrop-blur-md shadow-[0_6px_22px_-14px_rgba(18,60,58,0.12)]">
        {loading ? (
          <div className="space-y-3 p-4 sm:p-6" aria-label={t.officer.loadingComplaints}>
            <Skeleton className="h-14 w-full rounded-xl" />
            <Skeleton className="h-14 w-full rounded-xl" />
            <Skeleton className="h-14 w-full rounded-xl" />
          </div>
        ) : error ? (
          <div
            role="alert"
            className="flex flex-col items-start justify-between gap-3 p-4 text-sm text-[#991B1B] sm:flex-row sm:items-center sm:p-6"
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
              onClick={fetchComplaints}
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
        ) : complaints.length === 0 ? (
          <div className="p-5 sm:p-8">
            <EmptyState
              icon={
                <ClipboardList
                  className="h-[18px] w-[18px] shrink-0"
                  strokeWidth={1.75}
                />
              }
              title={t.officer.noMatchingComplaints}
              description={t.officer.assignedComplaintsSubtitle}
              action={
                hasFilters ? (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="inline-flex h-9 cursor-pointer items-center rounded-full border border-[#123C3A]/15 bg-white px-4 text-xs font-medium text-[#123C3A] transition-colors hover:bg-[#8DDDD0]/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]"
                  >
                    {t.common.clearFilters}
                  </button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <>
            {/* Mobile cards */}
            <div className="divide-y divide-[#123C3A]/8 md:hidden">
              {complaints.map((c) => (
                <Link
                  key={c._id}
                  href={`/officer/complaints/${c._id}`}
                  className="block space-y-2.5 p-4 transition-colors hover:bg-[#F7F8F3]/75 active:bg-[#F7F8F3]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="shrink-0 font-mono text-xs font-semibold text-[#187C68] tabular-nums">
                      {c.complaintId}
                    </span>
                    <span className="shrink-0 whitespace-nowrap text-[11px] text-[#52636A] tabular-nums">
                      {new Date(c.createdAt).toLocaleDateString(dateLocale)}
                    </span>
                  </div>
                  <p className="break-words text-sm font-semibold text-[#123C3A]">
                    {translateCategory(locale, c.category)}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                          PRIORITY_PILL_CLASSES[c.priority] ??
                          PRIORITY_PILL_CLASSES.low
                        }`}
                      >
                        {translatePriority(locale, c.priority)}
                      </span>
                      <span
                        className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                          STATUS_PILL_CLASSES[c.status] ??
                          STATUS_PILL_CLASSES.pending
                        }`}
                      >
                        {translateStatus(locale, c.status)}
                      </span>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-medium text-[#187C68]">
                      <span>{t.notifications.viewAction}</span>
                      <span aria-hidden="true">→</span>
                    </span>
                  </div>
                </Link>
              ))}
            </div>

            {/* Desktop / Tablet clean table */}
            <div className="hidden overflow-x-auto overscroll-x-contain md:block">
              <table className="w-full min-w-[540px] border-collapse text-left text-sm">
                <thead className="border-b border-[#123C3A]/8 bg-[#F7F8F3]/80 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#52636A]">
                  <tr>
                    <th className="px-5 py-3">{t.officer.tableId}</th>
                    <th className="px-4 py-3">{t.officer.tableCategory}</th>
                    <th className="px-4 py-3">{t.officer.tablePriority}</th>
                    <th className="px-4 py-3">{t.officer.tableStatus}</th>
                    <th className="px-4 py-3">{t.officer.tableSubmitted}</th>
                    <th className="px-5 py-3 text-right">
                      {t.officer.tableActions}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#123C3A]/8">
                  {complaints.map((c) => (
                    <tr
                      key={c._id}
                      onClick={() => router.push(`/officer/complaints/${c._id}`)}
                      className="cursor-pointer transition-colors hover:bg-[#F7F8F3]/80"
                    >
                      <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#187C68] tabular-nums">
                        <Link
                          href={`/officer/complaints/${c._id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="hover:underline"
                        >
                          {c.complaintId}
                        </Link>
                      </td>
                      <td className="px-4 py-3.5 font-medium text-[#123C3A]">
                        {translateCategory(locale, c.category)}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                            PRIORITY_PILL_CLASSES[c.priority] ??
                            PRIORITY_PILL_CLASSES.low
                          }`}
                        >
                          {translatePriority(locale, c.priority)}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                            STATUS_PILL_CLASSES[c.status] ??
                            STATUS_PILL_CLASSES.pending
                          }`}
                        >
                          {translateStatus(locale, c.status)}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#52636A] tabular-nums">
                        {new Date(c.createdAt).toLocaleDateString(dateLocale)}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <Link
                          href={`/officer/complaints/${c._id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#187C68] transition-colors hover:text-[#123C3A]"
                        >
                          <span>{t.notifications.viewAction}</span>
                          <span aria-hidden="true">→</span>
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
