"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  ChevronDown,
  Droplets,
  FileText,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useLanguage } from "@/components/LanguageProvider";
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
import {
  localizeApiError,
  localizeManualReviewReason,
} from "@/lib/i18n/dynamicHelpers";
import { COMPLAINT_CATEGORIES, type Complaint } from "@/types/complaint";

const STATUS_FILTERS: CitizenStatusFilter[] = [
  "all",
  "pending",
  "in_progress",
  "resolved",
];

function getProgressStep(complaint: Complaint): 1 | 2 | 3 | 4 {
  if (complaint.status === "resolved") return 4;
  if (complaint.status === "in_progress") return 3;
  if (
    complaint.assignmentStatus === "assigned" &&
    Boolean(complaint.assignedOfficer)
  ) {
    return 2;
  }
  return 1;
}

function getStatusPillClass(status: Complaint["status"]): string {
  if (status === "resolved") {
    return "border border-[#187C68]/25 bg-[#187C68]/12 text-[#123C3A]";
  }
  if (status === "in_progress") {
    return "border border-[#187C68]/20 bg-[#8DDDD0]/25 text-[#123C3A]";
  }
  return "border border-amber-200/90 bg-amber-50/90 text-amber-800";
}

function ComplaintThumbnail({
  src,
  alt,
}: {
  src?: string;
  alt: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-[#8DDDD0]/20 text-[#123C3A]">
        <FileText
          className="h-[18px] w-[18px] shrink-0"
          strokeWidth={1.75}
          aria-hidden="true"
        />
      </div>
    );
  }

  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className="h-16 w-16 shrink-0 rounded-xl object-cover ring-1 ring-[#123C3A]/10"
    />
  );
}

export default function CitizenComplaintsListPage() {
  const { refreshAuth } = useAuth();
  const { locale, t } = useLanguage();
  const localeRef = useRef(locale);
  const unavailableRef = useRef(t.common.unavailable);

  useEffect(() => {
    localeRef.current = locale;
    unavailableRef.current = t.common.unavailable;
  }, [locale, t.common.unavailable]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [statusFilter, setStatusFilter] = useState<CitizenStatusFilter>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchExpanded, setIsSearchExpanded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const dateLocale = locale === "hi" ? "hi-IN" : "en-IN";

  const progressLabels = [
    t.citizen.progressSubmitted,
    t.citizen.progressAssigned,
    t.citizen.progressInProgress,
    t.citizen.progressResolved,
  ];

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
      setError(
        localizeApiError(localeRef.current, err, unavailableRef.current)
      );
    } finally {
      setLoading(false);
    }
  }, [refreshAuth]);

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
        setError(
          localizeApiError(localeRef.current, err, unavailableRef.current)
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshAuth]);

  const filteredComplaints = useMemo(() => {
    const byStatus = filterCitizenComplaints(complaints, statusFilter);
    const q = searchQuery.trim().toLowerCase();

    return byStatus.filter((c) => {
      if (categoryFilter !== "all" && c.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      const categoryLabel = translateCategory(locale, c.category).toLowerCase();
      return (
        c.complaintId.toLowerCase().includes(q) ||
        categoryLabel.includes(q) ||
        c.description.toLowerCase().includes(q) ||
        (c.wardName || "").toLowerCase().includes(q)
      );
    });
  }, [categoryFilter, complaints, locale, searchQuery, statusFilter]);

  const hasActiveFilters =
    statusFilter !== "all" ||
    categoryFilter !== "all" ||
    searchQuery.trim().length > 0;

  function clearFilters() {
    setStatusFilter("all");
    setCategoryFilter("all");
    setSearchQuery("");
  }

  function getStatusLabel(status: Complaint["status"]): string {
    return translateStatus(locale, status);
  }

  return (
    <div className="mx-auto w-full max-w-[1280px] space-y-5">
      {/* Clean sans-serif page header with inline report count */}
      <header className="space-y-1">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="jr-sans text-2xl font-semibold tracking-tight text-[#123C3A] sm:text-[28px]">
            {t.citizen.myComplaintsTitle}
          </h1>
          {!loading && !error && (
            <span className="inline-flex h-6 shrink-0 items-center rounded-full border border-[#123C3A]/10 bg-white/80 px-2.5 text-[11px] font-medium text-[#52636A] tabular-nums backdrop-blur-md">
              {formatLocalizedReportCount(locale, filteredComplaints.length)}
            </span>
          )}
        </div>
        <p className="text-sm text-[#52636A]">
          {t.citizen.myComplaintsSubtitle}
        </p>
      </header>

      {/* Filter & Search Glass Bar — expandable search on mobile/tablet, spacious inline on desktop */}
      <section
        aria-label={t.citizen.submissionsTitle}
        className="flex flex-col gap-3 rounded-2xl border border-[#123C3A]/10 bg-white/80 p-3 shadow-[0_6px_22px_-14px_rgba(18,60,58,0.12)] backdrop-blur-md lg:flex-row lg:items-center"
      >
        {/* Row 1 (mobile/tablet): Search toggle + status pills OR full-width expanded search */}
        <div className="flex w-full min-w-0 items-center gap-2 lg:w-auto lg:flex-1">
          {/* Mobile/tablet collapsed search icon button */}
          {!isSearchExpanded && (
            <button
              type="button"
              onClick={() => setIsSearchExpanded(true)}
              aria-label={t.citizen.searchComplaintsPlaceholder}
              title={t.citizen.searchComplaintsPlaceholder}
              className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#123C3A]/10 bg-[#F7F8F3]/80 text-[#123C3A] transition-colors hover:border-[#187C68]/40 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]/25 lg:hidden"
            >
              <Search
                className="h-4 w-4 shrink-0"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </button>
          )}

          {/* Mobile/tablet expanded full-width search input */}
          {isSearchExpanded && (
            <div className="relative w-full lg:hidden">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#52636A]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <input
                id="complaints-search-mobile"
                name="complaintsSearchMobile"
                type="search"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    setSearchQuery("");
                    setIsSearchExpanded(false);
                  }
                }}
                placeholder={t.citizen.searchComplaintsPlaceholder}
                aria-label={t.citizen.searchComplaintsPlaceholder}
                className="h-10 w-full rounded-full border border-[#187C68]/40 bg-white pl-10 pr-10 text-xs text-[#123C3A] placeholder:text-[#52636A]/75 transition-colors focus-visible:border-[#187C68] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]/20"
              />
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setIsSearchExpanded(false);
                }}
                aria-label={t.common.clearFilters}
                title={t.common.clearFilters}
                className="absolute right-1.5 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-[#52636A] transition-colors hover:bg-[#123C3A]/8 hover:text-[#123C3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]/25"
              >
                <X className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Desktop always-visible spacious search input */}
          <div className="relative hidden lg:block lg:w-72 lg:shrink-0">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#52636A]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <input
              id="complaints-search"
              name="complaintsSearch"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setSearchQuery("");
                }
              }}
              placeholder={t.citizen.searchComplaintsPlaceholder}
              aria-label={t.citizen.searchComplaintsPlaceholder}
              className={`h-10 w-full rounded-full border border-[#123C3A]/10 bg-[#F7F8F3]/80 pl-10 text-xs text-[#123C3A] placeholder:text-[#52636A]/75 transition-colors focus-visible:border-[#187C68] focus-visible:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]/20 ${
                searchQuery ? "pr-9" : "pr-4"
              }`}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label={t.common.clearFilters}
                className="absolute right-2 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-[#52636A] transition-colors hover:bg-[#123C3A]/8 hover:text-[#123C3A]"
              >
                <X className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Status Pill Tabs (hidden on mobile/tablet while search is expanded) */}
          <div
            className={`jr-no-scrollbar min-w-0 flex-1 flex-nowrap items-center gap-1.5 overflow-x-auto ${
              isSearchExpanded ? "hidden lg:flex" : "flex"
            }`}
          >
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
                  className={`h-9 shrink-0 cursor-pointer whitespace-nowrap rounded-full px-3.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68] ${
                    active
                      ? "bg-[#123C3A] text-white shadow-[0_6px_14px_-8px_rgba(18,60,58,0.55)]"
                      : "text-[#52636A] hover:bg-[#8DDDD0]/15 hover:text-[#123C3A]"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Row 2 (mobile) / Right (desktop): Category filter dropdown */}
        <div className="relative inline-flex w-full shrink-0 items-center sm:w-48 lg:ml-auto">
          <select
            id="complaints-category"
            name="complaintsCategory"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label={t.citizen.allCategories}
            className="h-10 w-full appearance-none rounded-full border border-[#123C3A]/10 bg-[#F7F8F3]/80 pl-4 pr-9 text-xs font-medium text-[#123C3A] transition-colors focus-visible:border-[#187C68] focus-visible:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]/20"
          >
            <option value="all">{t.citizen.allCategories}</option>
            {COMPLAINT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {translateCategory(locale, cat)}
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-3 h-4 w-4 shrink-0 text-[#52636A]"
            strokeWidth={1.75}
            aria-hidden="true"
          />
        </div>
      </section>

      {/* Main Content */}
      {loading ? (
        <div className="space-y-3" aria-label={t.citizen.loadingReports}>
          <Skeleton className="h-28 w-full rounded-2xl" />
          <Skeleton className="h-28 w-full rounded-2xl" />
          <Skeleton className="h-28 w-full rounded-2xl" />
        </div>
      ) : error ? (
        <div
          role="alert"
          className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-red-200/90 bg-red-50/85 p-4 text-sm text-[#991B1B] sm:flex-row sm:items-center"
        >
          <span className="flex items-center gap-2">
            <AlertCircle
              className="h-[18px] w-[18px] shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>{error}</span>
          </span>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              void fetchComplaints();
            }}
            className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-red-200 bg-white px-4 text-xs font-medium text-[#991B1B] transition-colors hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]"
          >
            <RefreshCw
              className="h-[18px] w-[18px] shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>{t.common.retry}</span>
          </button>
        </div>
      ) : filteredComplaints.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#123C3A]/15 bg-white/60 p-6 text-center backdrop-blur-md sm:p-10">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#8DDDD0]/20 text-[#123C3A] ring-4 ring-white/80">
            <Droplets
              className="h-[18px] w-[18px] shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </div>
          <h2 className="jr-sans mt-4 text-base font-semibold text-[#123C3A]">
            {complaints.length === 0
              ? t.citizen.emptyReports
              : t.citizen.noComplaintsFound}
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-[#52636A]">
            {complaints.length === 0
              ? t.citizen.emptyReportsHint
              : t.citizen.noMatchingReports}
          </p>
          {hasActiveFilters && complaints.length > 0 ? (
            <button
              type="button"
              onClick={clearFilters}
              className="mt-6 inline-flex h-10 cursor-pointer items-center justify-center rounded-full border border-[#123C3A]/15 bg-white px-5 text-xs font-semibold text-[#123C3A] transition-colors hover:border-[#187C68]/40 hover:bg-[#F7F8F3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]"
            >
              {t.common.clearFilters}
            </button>
          ) : (
            <Link
              href="/citizen/report"
              className="mt-6 inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#123C3A] px-6 text-sm font-medium text-white shadow-[0_10px_22px_-12px_rgba(18,60,58,0.58)] transition-colors hover:bg-[#187C68] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68] focus-visible:ring-offset-2"
            >
              <Plus
                className="h-[18px] w-[18px] shrink-0"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>{t.citizen.reportFirstIssue}</span>
            </Link>
          )}
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredComplaints.map((c) => {
            const currentStep = getProgressStep(c);
            const categoryLabel = translateCategory(locale, c.category);
            return (
              <article
                key={c._id}
                className="group min-w-0 rounded-2xl border border-[#123C3A]/8 bg-white/85 p-4 backdrop-blur-md transition-all hover:border-[#187C68]/30 hover:shadow-[0_12px_28px_-16px_rgba(18,60,58,0.18)] sm:p-5"
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:gap-5">
                  {/* Left: Evidence thumbnail */}
                  <ComplaintThumbnail
                    src={c.beforeImage}
                    alt={`${categoryLabel} (${c.complaintId})`}
                  />

                  {/* Center: Meta + compact horizontal stepper */}
                  <div className="min-w-0 flex-1 space-y-2.5">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <h2 className="jr-sans text-base font-semibold tracking-tight text-[#123C3A]">
                          {categoryLabel}
                        </h2>
                        <span className="font-mono text-xs font-medium text-[#187C68] tabular-nums">
                          {c.complaintId}
                        </span>
                        {(c.isDemoZone || c.isDemoWardFallback) && (
                          <span className="rounded-full border border-amber-200/90 bg-amber-50/90 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800">
                            {t.statuses.demoZoneBadge}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#52636A]">
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin
                            className="h-[18px] w-[18px] shrink-0 text-[#187C68]"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                          <span className="truncate">
                            {c.wardName || t.citizen.locationUnassigned}
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-1.5 tabular-nums">
                          <Calendar
                            className="h-[18px] w-[18px] shrink-0 text-[#52636A]"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                          <span>
                            {new Date(c.createdAt).toLocaleDateString(
                              dateLocale
                            )}
                          </span>
                        </span>
                      </div>
                    </div>

                    {/* Compact 4-step progress stepper */}
                    <div
                      aria-label={`${progressLabels[currentStep - 1]} (${currentStep}/4)`}
                      className="grid max-w-lg grid-cols-4 gap-2"
                    >
                      {progressLabels.map((stepLabel, idx) => {
                        const stepNum = idx + 1;
                        const done = stepNum <= currentStep;
                        const isCurrent = stepNum === currentStep;
                        return (
                          <div key={stepLabel} className="min-w-0 space-y-1">
                            <div
                              aria-hidden="true"
                              className={`h-1.5 w-full rounded-full ${
                                done ? "bg-[#187C68]" : "bg-[#123C3A]/10"
                              }`}
                            />
                            <p
                              className={`truncate text-[10px] sm:text-[11px] ${
                                isCurrent
                                  ? "font-semibold text-[#123C3A]"
                                  : done
                                    ? "font-medium text-[#187C68]"
                                    : "text-[#52636A]/70"
                              }`}
                            >
                              {stepLabel}
                            </p>
                          </div>
                        );
                      })}
                    </div>

                    {c.manualReviewReason && (
                      <p className="text-xs text-[#52636A]">
                        {t.citizen.reviewNotePrefix}{" "}
                        {localizeManualReviewReason(
                          locale,
                          c.manualReviewReason
                        )}
                      </p>
                    )}
                  </div>

                  {/* Right: Status pill + View Details button */}
                  <div className="flex shrink-0 flex-row items-center justify-between gap-3 border-t border-[#123C3A]/8 pt-3 lg:flex-col lg:items-end lg:justify-center lg:border-t-0 lg:pt-0">
                    <span
                      className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-medium ${getStatusPillClass(
                        c.status
                      )}`}
                    >
                      {getStatusLabel(c.status)}
                    </span>

                    <Link
                      href={`/citizen/complaints/${c._id}`}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#123C3A]/12 bg-white px-4 text-xs font-medium text-[#123C3A] transition-colors hover:border-[#187C68]/40 hover:bg-[#F7F8F3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]"
                    >
                      <span>{t.citizen.viewDetails}</span>
                      <ArrowRight
                        className="h-[18px] w-[18px] shrink-0 transition-transform group-hover:translate-x-0.5"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
