"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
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

function getStatusPillClass(status: Complaint["status"]): string {
  if (status === "resolved") {
    return "border border-[#187C68]/25 bg-[#187C68]/12 text-[#123C3A]";
  }
  if (status === "in_progress") {
    return "border border-[#187C68]/20 bg-[#8DDDD0]/25 text-[#123C3A]";
  }
  return "border border-amber-200/90 bg-amber-50/90 text-amber-800";
}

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
  const selectClass =
    "h-10 w-full appearance-none rounded-xl border border-[#123C3A]/15 bg-white pl-3 pr-9 text-xs font-medium text-[#123C3A] transition-colors focus-visible:border-[#187C68] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]/20";

  return (
    <div className="space-y-6">
      <header className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-end sm:gap-4">
        <div className="min-w-0 space-y-1">
          <h1 className="jr-sans text-2xl font-semibold tracking-tight text-[#123C3A] sm:text-3xl">
            {t.admin.allComplaintsTitle}
          </h1>
          <p className="break-words text-sm text-[#52636A]">
            {t.admin.allComplaintsSubtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadComplaints(false)}
          disabled={loading}
          className="inline-flex h-10 w-full shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border border-[#123C3A]/15 bg-white/80 px-5 text-xs font-medium text-[#123C3A] backdrop-blur-md transition-colors hover:bg-[#8DDDD0]/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68] disabled:pointer-events-none disabled:opacity-60 sm:w-auto"
        >
          <RefreshCw
            className={`h-[18px] w-[18px] shrink-0 ${loading ? "animate-spin" : ""}`}
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <span>{t.common.refresh}</span>
        </button>
      </header>

      {summary && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#123C3A]/12 bg-white/90 px-3 py-1 text-xs font-semibold text-[#123C3A] tabular-nums">
            <span>{t.landing.statsTotal}:</span>
            <span>{summary.total}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200/90 bg-amber-50/90 px-3 py-1 text-xs font-semibold text-amber-800 tabular-nums">
            <span>{t.admin.processingQueued}:</span>
            <span>{summary.queued + summary.processing}</span>
          </span>
          {summary.failed > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-red-200/90 bg-red-50/90 px-3 py-1 text-xs font-semibold text-[#991B1B] tabular-nums">
              <span>{t.admin.processingFailed}:</span>
              <span>{summary.failed}</span>
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#187C68]/25 bg-[#8DDDD0]/25 px-3 py-1 text-xs font-semibold text-[#123C3A] tabular-nums">
            <span>{t.admin.assignmentStatusManualReview}:</span>
            <span>{summary.manualReview}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#187C68]/20 bg-[#187C68]/10 px-3 py-1 text-xs font-semibold text-[#123C3A] tabular-nums">
            <span>{t.admin.assignmentStatusAssigned}:</span>
            <span>{summary.assigned}</span>
          </span>
        </div>
      )}

      {/* Filters */}
      <section className="rounded-2xl border border-[#123C3A]/10 bg-white/85 p-3.5 shadow-sm backdrop-blur-md sm:p-4">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-12">
          <div className="relative lg:col-span-4">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#52636A]"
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
              className="h-10 w-full rounded-xl border border-[#123C3A]/15 bg-white pl-9 pr-9 text-xs text-[#123C3A] placeholder:text-[#52636A]/70 focus-visible:border-[#187C68] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]/20"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setDebouncedSearch("");
                  setPage(1);
                }}
                aria-label={t.common.clearFilters}
                className="absolute right-2 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-[#52636A] hover:bg-[#123C3A]/8 hover:text-[#123C3A]"
              >
                <X className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="relative lg:col-span-2">
            <select
              id="admin-filter-status"
              name="status"
              aria-label={t.officer.statusFilterLabel}
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              className={selectClass}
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
              className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#52636A]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </div>

          <div className="relative lg:col-span-2">
            <select
              id="admin-filter-processing"
              name="processingStatus"
              aria-label={t.admin.processingLabel}
              value={processingStatus}
              onChange={(e) => {
                setProcessingStatus(e.target.value);
                setPage(1);
              }}
              className={selectClass}
            >
              <option value="">{t.admin.allProcessingStatuses}</option>
              <option value="queued">{t.admin.processingQueued}</option>
              <option value="processing">{t.admin.processingInProgress}</option>
              <option value="completed">{t.admin.processingCompleted}</option>
              <option value="failed">{t.admin.processingFailed}</option>
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#52636A]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </div>

          <div className="relative lg:col-span-2">
            <select
              id="admin-filter-assignment"
              name="assignmentStatus"
              aria-label={t.admin.assignmentLabel}
              value={assignmentStatus}
              onChange={(e) => {
                setAssignmentStatus(e.target.value);
                setPage(1);
              }}
              className={selectClass}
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
              className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#52636A]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </div>

          <div className="relative lg:col-span-2">
            <select
              id="admin-filter-priority"
              name="priority"
              aria-label={t.officer.priorityFilterLabel}
              value={priority}
              onChange={(e) => {
                setPriority(e.target.value);
                setPage(1);
              }}
              className={selectClass}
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
              className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#52636A]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </div>
        </div>

        {hasFilters && (
          <div className="mt-2.5 flex justify-end">
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full px-3 text-xs font-medium text-[#187C68] hover:bg-[#8DDDD0]/20 hover:text-[#123C3A]"
            >
              <X className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
              <span>{t.common.clearFilters}</span>
            </button>
          </div>
        )}
      </section>

      {/* Main List */}
      <section className="min-w-0 rounded-2xl border border-[#123C3A]/12 bg-white/90 p-4 shadow-sm backdrop-blur-md sm:p-6">
        {loading ? (
          <div className="space-y-3" aria-label={t.common.loading}>
            <Skeleton className="h-14 w-full rounded-xl" />
            <Skeleton className="h-14 w-full rounded-xl" />
            <Skeleton className="h-14 w-full rounded-xl" />
          </div>
        ) : error ? (
          <div
            role="alert"
            className="flex flex-col items-start justify-between gap-3 rounded-xl border border-red-200/90 bg-red-50/85 p-4 text-sm text-[#991B1B] sm:flex-row sm:items-center"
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
              className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-red-200 bg-white px-4 text-xs font-medium text-[#991B1B] hover:bg-red-50"
            >
              <RefreshCw
                className="h-4 w-4 shrink-0"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>{t.common.retry}</span>
            </button>
          </div>
        ) : dedupedComplaints.length === 0 ? (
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
                  className="inline-flex h-9 cursor-pointer items-center rounded-full border border-[#123C3A]/15 bg-white px-4 text-xs font-medium text-[#123C3A] hover:bg-[#F7F8F3]"
                >
                  {t.common.clearFilters}
                </button>
              ) : undefined
            }
          />
        ) : (
          <div className="space-y-4">
            <div className="-mx-4 overflow-x-auto sm:mx-0">
              <div className="inline-block min-w-full px-4 align-middle sm:px-0">
                <table className="w-full min-w-[760px] border-collapse text-left text-xs sm:text-sm">
                  <thead className="border-b border-[#123C3A]/10 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#52636A]">
                    <tr>
                      <th className="py-3 pr-3">{t.officer.tableId}</th>
                      <th className="px-3 py-3">{t.officer.tableCategory}</th>
                      <th className="px-3 py-3">{t.officer.tableStatus}</th>
                      <th className="px-3 py-3">{t.admin.processingLabel}</th>
                      <th className="px-3 py-3">{t.admin.assignmentLabel}</th>
                      <th className="px-3 py-3">{t.admin.tableWard}</th>
                      <th className="px-3 py-3">{t.officer.tableSubmitted}</th>
                      <th className="py-3 pl-3 text-right">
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
                      return (
                        <tr
                          key={c._id}
                          className="transition-colors hover:bg-[#F7F8F3]/75"
                        >
                          <td className="whitespace-nowrap py-3 pr-3 font-mono text-xs font-semibold text-[#187C68] tabular-nums">
                            {c.complaintId}
                          </td>
                          <td className="px-3 py-3">
                            <p className="font-medium text-[#123C3A]">
                              {translateCategory(locale, c.category)}
                            </p>
                            <p className="text-[11px] text-[#52636A]">
                              {translatePriority(locale, c.priority)}
                            </p>
                          </td>
                          <td className="whitespace-nowrap px-3 py-3">
                            <span
                              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${getStatusPillClass(
                                c.status
                              )}`}
                            >
                              {translateStatus(locale, c.status)}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-3 py-3">
                            <span
                              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${getProcessingPillClass(
                                c.processingStatus
                              )}`}
                            >
                              {getProcessingLabel(c.processingStatus)}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-3 py-3 text-xs text-[#123C3A]">
                            {localizeAssignmentStatus(
                              c.assignmentStatus,
                              locale
                            )}
                          </td>
                          <td className="px-3 py-3 text-xs text-[#52636A]">
                            <div>{c.wardName || t.admin.unassignedLabel}</div>
                            {reviewCode &&
                              reviewCode !== "awaiting_manual_review" && (
                                <span
                                  className={`mt-1 inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-medium ${getManualReviewCodeBadgeTone(
                                    reviewCode
                                  )}`}
                                >
                                  {localizeManualReviewCode(locale, reviewCode)}
                                </span>
                              )}
                          </td>
                          <td className="whitespace-nowrap px-3 py-3 text-xs text-[#52636A] tabular-nums">
                            {new Date(c.createdAt).toLocaleDateString(
                              dateLocale
                            )}
                          </td>
                          <td className="whitespace-nowrap py-3 pl-3 text-right">
                            {needsManualReview ? (
                              <Link
                                href="/admin/manual-review"
                                className="inline-flex h-8 items-center gap-1 rounded-full bg-[#123C3A] px-3 text-[11px] font-medium text-white hover:bg-[#187C68]"
                              >
                                <span>{t.admin.openManualReview}</span>
                                <ArrowRight
                                  className="h-3 w-3"
                                  strokeWidth={2}
                                  aria-hidden="true"
                                />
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
            </div>

            {pagination && pagination.totalPages > 1 && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#123C3A]/8 pt-4 text-xs text-[#52636A]">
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
          </div>
        )}
      </section>
    </div>
  );
}
