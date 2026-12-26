"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import {
  type AdminComplaintsListResponse,
  ApiError,
  adminApi,
} from "@/lib/api";
import {
  formatLocalizedReportCount,
  translateCategory,
  translatePriority,
  translateStatus,
} from "@/lib/i18n";
import { localizeAssignmentStatus } from "@/lib/i18n/adminHelpers";
import {
  localizeApiError,
  localizeManualReviewCode,
} from "@/lib/i18n/dynamicHelpers";
import {
  getManualReviewCodeBadgeTone,
  resolveEffectiveManualReviewCode,
} from "@/lib/jurisdiction";
import { getSocket } from "@/lib/socket";
import type { Complaint } from "@/types/complaint";

const PAGE_LIMIT = 20;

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

function getProcessingPillClass(
  processingStatus?: Complaint["processingStatus"]
): string {
  if (processingStatus === "completed") {
    return "border border-[#187C68]/25 bg-[#187C68]/10 text-[#123C3A]";
  }
  if (processingStatus === "failed") {
    return "border border-red-200/90 bg-red-50/90 text-[#991B1B]";
  }
  if (processingStatus === "processing") {
    return "border border-sky-200/90 bg-sky-50/90 text-sky-800";
  }
  return "border border-amber-200/90 bg-amber-50/90 text-amber-800";
}

export default function AdminComplaintsPage() {
  const { refreshAuth } = useAuth();
  const { locale, t } = useLanguage();
  const localeRef = useRef(locale);
  const unavailableRef = useRef(t.common.unavailable);
  const requestSeqRef = useRef(0);

  useEffect(() => {
    localeRef.current = locale;
    unavailableRef.current = t.common.unavailable;
  }, [locale, t.common.unavailable]);

  const [data, setData] = useState<AdminComplaintsListResponse | null>(null);
  const [status, setStatus] = useState("");
  const [processingStatus, setProcessingStatus] = useState("");
  const [assignmentStatus, setAssignmentStatus] = useState("");
  const [priority, setPriority] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  const dateLocale = locale === "hi" ? "hi-IN" : "en-IN";
  const hasFilters = Boolean(
    status || processingStatus || assignmentStatus || priority || search.trim()
  );

  const loadComplaints = useCallback(
    async (silent = false) => {
      const seq = ++requestSeqRef.current;
      if (!silent) {
        setLoading(true);
      }
      setError(null);
      try {
        const res = await adminApi.listComplaints({
          page,
          limit: PAGE_LIMIT,
          status: status || undefined,
          processingStatus: processingStatus || undefined,
          assignmentStatus: assignmentStatus || undefined,
          priority: priority || undefined,
          search: debouncedSearch.trim() || undefined,
        });
        if (seq !== requestSeqRef.current) return;
        setData(res.data);
      } catch (err) {
        if (seq !== requestSeqRef.current) return;
        if (err instanceof ApiError && err.status === 401) {
          void refreshAuth();
          return;
        }
        setError(
          localizeApiError(localeRef.current, err, unavailableRef.current)
        );
      } finally {
        if (seq === requestSeqRef.current) {
          setLoading(false);
        }
      }
    },
    [
      assignmentStatus,
      debouncedSearch,
      page,
      priority,
      processingStatus,
      refreshAuth,
      status,
    ]
  );

  useEffect(() => {
    const seq = ++requestSeqRef.current;
    adminApi
      .listComplaints({
        page,
        limit: PAGE_LIMIT,
        status: status || undefined,
        processingStatus: processingStatus || undefined,
        assignmentStatus: assignmentStatus || undefined,
        priority: priority || undefined,
        search: debouncedSearch.trim() || undefined,
      })
      .then((res) => {
        if (seq !== requestSeqRef.current) return;
        setData(res.data);
        setError(null);
      })
      .catch((err) => {
        if (seq !== requestSeqRef.current) return;
        if (err instanceof ApiError && err.status === 401) {
          void refreshAuth();
          return;
        }
        setError(
          localizeApiError(localeRef.current, err, unavailableRef.current)
        );
      })
      .finally(() => {
        if (seq === requestSeqRef.current) {
          setLoading(false);
        }
      });
  }, [
    assignmentStatus,
    debouncedSearch,
    page,
    priority,
    processingStatus,
    refreshAuth,
    status,
  ]);

  useEffect(() => {
    let active = true;
    let refreshTimer: ReturnType<typeof setTimeout> | null = null;
    const socket = getSocket();
    let hasConnectedOnce = socket.connected;

    const scheduleRefresh = () => {
      if (refreshTimer) return;
      refreshTimer = setTimeout(() => {
        refreshTimer = null;
        if (active) {
          void loadComplaints(true);
        }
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
    socket.on("complaint.processing_failed", scheduleRefresh);

    return () => {
      active = false;
      if (refreshTimer) clearTimeout(refreshTimer);
      socket.off("connect", onReconnect);
      socket.off("complaint.received", scheduleRefresh);
      socket.off("complaint.assigned", scheduleRefresh);
      socket.off("complaint.manual_review_required", scheduleRefresh);
      socket.off("complaint.status_updated", scheduleRefresh);
      socket.off("complaint.processing_failed", scheduleRefresh);
    };
  }, [loadComplaints]);

  function clearFilters() {
    setStatus("");
    setProcessingStatus("");
    setAssignmentStatus("");
    setPriority("");
    setSearch("");
    setDebouncedSearch("");
    setPage(1);
  }

  function getProcessingLabel(
    value?: Complaint["processingStatus"]
  ): string {
    if (value === "completed") return t.admin.processingCompleted;
    if (value === "processing") return t.admin.processingInProgress;
    if (value === "failed") return t.admin.processingFailed;
    return t.admin.processingQueued;
  }

  const dedupedComplaints = useMemo(() => {
    const raw = data?.complaints ?? [];
    const seen = new Set<string>();
    const out: Complaint[] = [];
    for (const c of raw) {
      if (seen.has(c._id)) continue;
      seen.add(c._id);
      out.push(c);
    }
    return out;
  }, [data?.complaints]);

  const summary = data?.summary;
  const pagination = data?.pagination;
  const pillSelectClass =
    "h-11 w-full truncate appearance-none rounded-full border border-[#123C3A]/10 bg-white/80 pl-4 pr-9 text-xs font-medium text-[#123C3A] backdrop-blur-md transition-colors focus:border-[#187C68] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#187C68]/20 sm:h-10";

  return (
    <div className="space-y-6">
      {/* Clean Lakeglass Page Header matching Officer Complaints */}
      <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div className="min-w-0 space-y-1">
          <h1 className="jr-sans text-2xl font-semibold tracking-tight text-[#123C3A] sm:text-[28px]">
            {t.admin.allComplaintsTitle}
          </h1>
          <p className="break-words text-sm text-[#52636A]">
            {t.admin.allComplaintsSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!loading && !error && (
            <span className="inline-flex h-8 w-fit shrink-0 items-center whitespace-nowrap rounded-full border border-[#123C3A]/10 bg-white/80 px-3.5 text-xs font-medium text-[#123C3A] tabular-nums backdrop-blur-md">
              {formatLocalizedReportCount(
                locale,
                summary?.total ?? dedupedComplaints.length
              )}
            </span>
          )}
          <button
            type="button"
            onClick={() => void loadComplaints(false)}
            disabled={loading}
            className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-[#123C3A]/12 bg-white/80 px-3.5 text-xs font-medium text-[#123C3A] backdrop-blur-md transition-colors hover:bg-[#8DDDD0]/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68] disabled:pointer-events-none disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 shrink-0 ${loading ? "animate-spin" : ""}`}
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>{t.common.refresh}</span>
          </button>
        </div>
      </header>

      {/* Subtle status summary pills */}
      {summary && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#123C3A]/10 bg-white/80 px-3 py-1 text-xs font-medium text-[#123C3A] tabular-nums backdrop-blur-md">
            <span>{t.admin.processingQueued}:</span>
            <span className="font-semibold">
              {summary.queued + summary.processing}
            </span>
          </span>
          {summary.failed > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-red-200/90 bg-red-50/90 px-3 py-1 text-xs font-medium text-[#991B1B] tabular-nums">
              <span>{t.admin.processingFailed}:</span>
              <span className="font-semibold">{summary.failed}</span>
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200/90 bg-amber-50/90 px-3 py-1 text-xs font-medium text-amber-800 tabular-nums">
            <span>{t.admin.assignmentStatusManualReview}:</span>
            <span className="font-semibold">{summary.manualReview}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#187C68]/20 bg-[#187C68]/10 px-3 py-1 text-xs font-medium text-[#123C3A] tabular-nums">
            <span>{t.admin.assignmentStatusAssigned}:</span>
            <span className="font-semibold">{summary.assigned}</span>
          </span>
        </div>
      )}

      {/* Clean inline pill filter row matching Officer Complaints */}
      <div
        role="search"
        aria-label={t.officer.filtersTitle}
        className="flex flex-col gap-2.5 lg:flex-row lg:items-center"
      >
        <div className="relative flex min-w-0 flex-1 items-center lg:max-w-xs">
          <Search
            className="pointer-events-none absolute left-3.5 z-10 h-[18px] w-[18px] shrink-0 text-[#52636A]"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <input
            id="admin-complaints-search"
            name="adminComplaintsSearch"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.admin.searchComplaintsPlaceholder}
            aria-label={t.admin.searchComplaintsPlaceholder}
            className="h-11 w-full rounded-full border border-[#123C3A]/10 bg-white/80 pl-10 pr-4 text-xs text-[#123C3A] placeholder:text-[#52636A]/70 backdrop-blur-md transition-colors focus:border-[#187C68] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#187C68]/20 sm:h-10"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex min-w-[126px] flex-1 items-center sm:w-36 sm:flex-none">
            <select
              id="admin-filter-status"
              name="status"
              aria-label={t.officer.statusFilterLabel}
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              className={pillSelectClass}
            >
              <option value="">{t.officer.allStatuses}</option>
              <option value="pending">
                {translateStatus(locale, "pending")}
              </option>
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

          <div className="relative flex min-w-[126px] flex-1 items-center sm:w-36 sm:flex-none">
            <select
              id="admin-filter-priority"
              name="priority"
              aria-label={t.officer.priorityFilterLabel}
              value={priority}
              onChange={(e) => {
                setPriority(e.target.value);
                setPage(1);
              }}
              className={pillSelectClass}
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

          <div className="relative flex min-w-[126px] flex-1 items-center sm:w-40 sm:flex-none">
            <select
              id="admin-filter-processing"
              name="processingStatus"
              aria-label={t.admin.processingLabel}
              value={processingStatus}
              onChange={(e) => {
                setProcessingStatus(e.target.value);
                setPage(1);
              }}
              className={pillSelectClass}
            >
              <option value="">{t.admin.allProcessingStatuses}</option>
              <option value="queued">{t.admin.processingQueued}</option>
              <option value="processing">
                {t.admin.processingInProgress}
              </option>
              <option value="completed">{t.admin.processingCompleted}</option>
              <option value="failed">{t.admin.processingFailed}</option>
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-3 h-[18px] w-[18px] shrink-0 text-[#52636A]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </div>

          <div className="relative flex min-w-[126px] flex-1 items-center sm:w-40 sm:flex-none">
            <select
              id="admin-filter-assignment"
              name="assignmentStatus"
              aria-label={t.admin.assignmentLabel}
              value={assignmentStatus}
              onChange={(e) => {
                setAssignmentStatus(e.target.value);
                setPage(1);
              }}
              className={pillSelectClass}
            >
              <option value="">{t.admin.allAssignmentStatuses}</option>
              <option value="unassigned">
                {t.admin.assignmentStatusUnassigned}
              </option>
              <option value="manual_review">
                {t.admin.assignmentStatusManualReview}
              </option>
              <option value="assigned">
                {t.admin.assignmentStatusAssigned}
              </option>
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

      {/* Unified frosted Lakeglass List / Table matching Officer Complaints */}
      <section className="overflow-hidden rounded-2xl border border-[#123C3A]/10 bg-white/85 shadow-[0_6px_22px_-14px_rgba(18,60,58,0.12)] backdrop-blur-md">
        {loading ? (
          <div className="space-y-3 p-4 sm:p-6" aria-label={t.common.loading}>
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
              onClick={() => void loadComplaints(false)}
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
        ) : dedupedComplaints.length === 0 ? (
          <div className="p-5 sm:p-8">
            <EmptyState
              icon={
                <ClipboardList
                  className="h-[18px] w-[18px] shrink-0"
                  strokeWidth={1.75}
                />
              }
              title={
                hasFilters
                  ? t.admin.noMatchingComplaintsAdmin
                  : t.admin.emptyAllComplaintsTitle
              }
              description={
                hasFilters ? undefined : t.admin.emptyAllComplaintsDescription
              }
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
            {/* Mobile cards matching Officer Complaints */}
            <div className="divide-y divide-[#123C3A]/8 md:hidden">
              {dedupedComplaints.map((c) => {
                const needsManualReview =
                  c.status !== "resolved" &&
                  (c.assignmentStatus === "manual_review" ||
                    c.requiresManualAssignment);
                const reviewCode = resolveEffectiveManualReviewCode(c);
                const showReviewBadge =
                  reviewCode &&
                  reviewCode !== "awaiting_manual_review" &&
                  (needsManualReview || reviewCode === "outside_jurisdiction");
                return (
                  <div key={c._id} className="space-y-2.5 p-4">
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
                    <p className="text-xs text-[#52636A]">
                      {c.wardName || t.admin.unassignedLabel} ·{" "}
                      {localizeAssignmentStatus(c.assignmentStatus, locale)}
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
                        <span
                          className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-medium ${getProcessingPillClass(
                            c.processingStatus
                          )}`}
                        >
                          {getProcessingLabel(c.processingStatus)}
                        </span>
                        {showReviewBadge && (
                          <span
                            className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-medium ${getManualReviewCodeBadgeTone(
                              reviewCode
                            )}`}
                          >
                            {localizeManualReviewCode(locale, reviewCode)}
                          </span>
                        )}
                      </div>
                      {needsManualReview && (
                        <Link
                          href="/admin/manual-review"
                          className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-medium text-[#187C68] hover:text-[#123C3A]"
                        >
                          <span>{t.admin.openManualReview}</span>
                          <span aria-hidden="true">→</span>
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop / Tablet clean table matching Officer Complaints */}
            <div className="hidden overflow-x-auto overscroll-x-contain md:block">
              <table className="w-full min-w-[740px] border-collapse text-left text-sm">
                <thead className="border-b border-[#123C3A]/8 bg-[#F7F8F3]/80 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#52636A]">
                  <tr>
                    <th className="px-5 py-3">{t.officer.tableId}</th>
                    <th className="px-4 py-3">{t.officer.tableCategory}</th>
                    <th className="px-4 py-3">{t.officer.tablePriority}</th>
                    <th className="px-4 py-3">{t.officer.tableStatus}</th>
                    <th className="px-4 py-3">{t.admin.processingLabel}</th>
                    <th className="px-4 py-3">{t.admin.tableWard}</th>
                    <th className="px-4 py-3">{t.officer.tableSubmitted}</th>
                    <th className="px-5 py-3 text-right">
                      {t.officer.tableActions}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#123C3A]/8">
                  {dedupedComplaints.map((c) => {
                    const needsManualReview =
                      c.status !== "resolved" &&
                      (c.assignmentStatus === "manual_review" ||
                        c.requiresManualAssignment);
                    const reviewCode = resolveEffectiveManualReviewCode(c);
                    const showReviewBadge =
                      reviewCode &&
                      reviewCode !== "awaiting_manual_review" &&
                      (needsManualReview ||
                        reviewCode === "outside_jurisdiction");
                    return (
                      <tr
                        key={c._id}
                        className="transition-colors hover:bg-[#F7F8F3]/80"
                      >
                        <td className="whitespace-nowrap px-5 py-3.5 font-mono text-xs font-semibold text-[#187C68] tabular-nums">
                          {c.complaintId}
                        </td>
                        <td className="px-4 py-3.5 font-medium text-[#123C3A]">
                          {translateCategory(locale, c.category)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                              PRIORITY_PILL_CLASSES[c.priority] ??
                              PRIORITY_PILL_CLASSES.low
                            }`}
                          >
                            {translatePriority(locale, c.priority)}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                              STATUS_PILL_CLASSES[c.status] ??
                              STATUS_PILL_CLASSES.pending
                            }`}
                          >
                            {translateStatus(locale, c.status)}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${getProcessingPillClass(
                              c.processingStatus
                            )}`}
                          >
                            {getProcessingLabel(c.processingStatus)}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-[#52636A]">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span>
                              {c.wardName || t.admin.unassignedLabel}
                            </span>
                            {showReviewBadge && (
                              <span
                                className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-medium ${getManualReviewCodeBadgeTone(
                                  reviewCode
                                )}`}
                              >
                                {localizeManualReviewCode(locale, reviewCode)}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#52636A]/80">
                            {localizeAssignmentStatus(
                              c.assignmentStatus,
                              locale
                            )}
                          </p>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-xs text-[#52636A] tabular-nums">
                          {new Date(c.createdAt).toLocaleDateString(dateLocale)}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-right">
                          {needsManualReview ? (
                            <Link
                              href="/admin/manual-review"
                              className="inline-flex items-center gap-1 text-xs font-medium text-[#187C68] transition-colors hover:text-[#123C3A]"
                            >
                              <span>{t.admin.openManualReview}</span>
                              <span aria-hidden="true">→</span>
                            </Link>
                          ) : (
                            <span className="text-xs text-[#52636A]">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {pagination && pagination.totalPages > 1 && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#123C3A]/8 bg-[#F7F8F3]/40 px-4 py-3 text-xs text-[#52636A] sm:px-5">
                <span className="tabular-nums">
                  {t.admin.pageIndicator
                    .replace("{page}", String(pagination.page))
                    .replace("{totalPages}", String(pagination.totalPages))}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={pagination.page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-full border border-[#123C3A]/15 bg-white px-3.5 font-medium text-[#123C3A] hover:bg-[#F7F8F3] disabled:pointer-events-none disabled:opacity-45"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    <span>{t.admin.prevPage}</span>
                  </button>
                  <button
                    type="button"
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() =>
                      setPage((p) => Math.min(pagination.totalPages, p + 1))
                    }
                    className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-full border border-[#123C3A]/15 bg-white px-3.5 font-medium text-[#123C3A] hover:bg-[#F7F8F3] disabled:pointer-events-none disabled:opacity-45"
                  >
                    <span>{t.admin.nextPage}</span>
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
