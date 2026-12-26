"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Clock,
  Droplets,
  ExternalLink,
  FileText,
  MapPin,
  Plus,
  RefreshCw,
  Search,
} from "lucide-react";
import { AnimatedCounter } from "@/components/AnimatedCounter";
import { useAuth } from "@/components/AuthProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError, complaintsApi } from "@/lib/api";
import { translateCategory, translateStatus } from "@/lib/i18n";
import {
  getLocalizedWeekdays,
  localizeApiError,
  localizeLakeName,
} from "@/lib/i18n/dynamicHelpers";
import { getSocket } from "@/lib/socket";
import type { Complaint, ComplaintSummary } from "@/types/complaint";

type DurationFilter = "all" | "7d" | "30d";

const UDAIPUR_LAKES = [
  {
    id: "pichola",
    image: "/images/city-palace-lake-pichola.jpg",
  },
  {
    id: "fateh-sagar",
    image: "/images/fateh-sagar-lake-udaipur.jpeg",
  },
  {
    id: "swaroop-sagar",
    image: "/images/jag-mandir-sunset.jpg",
  },
  {
    id: "udai-sagar",
    image: "/images/fateh-sagar-lake-udaipur.jpeg",
  },
];

function getProgressPercent(complaint: Complaint): number {
  if (complaint.status === "resolved") return 100;
  if (complaint.status === "in_progress") return 75;
  if (
    complaint.assignmentStatus === "assigned" &&
    Boolean(complaint.assignedOfficer)
  ) {
    return 50;
  }
  return 25;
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

function computeWeeklyBuckets(complaints: Complaint[]): {
  counts: number[];
  maxCount: number;
  peakIndex: number;
  totalThisWeek: number;
} {
  const counts = [0, 0, 0, 0, 0, 0, 0];
  const now = new Date();
  const startOfWeek = new Date(now);
  const dayOffset = (now.getDay() + 6) % 7; // Mon = 0 .. Sun = 6
  startOfWeek.setDate(now.getDate() - dayOffset);
  startOfWeek.setHours(0, 0, 0, 0);

  const endOfWeek = new Date(startOfWeek);
  endOfWeek.setDate(startOfWeek.getDate() + 7);

  for (const c of complaints) {
    const dt = new Date(c.createdAt);
    if (dt >= startOfWeek && dt < endOfWeek) {
      const idx = (dt.getDay() + 6) % 7;
      counts[idx] += 1;
    }
  }

  let maxCount = 0;
  let peakIndex = -1;
  let totalThisWeek = 0;
  counts.forEach((value, idx) => {
    totalThisWeek += value;
    if (value > maxCount) {
      maxCount = value;
      peakIndex = idx;
    }
  });

  return { counts, maxCount, peakIndex, totalThisWeek };
}

function ProgressRing({ percent }: { percent: number }) {
  const radius = 8;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (percent / 100) * circumference;

  return (
    <div className="inline-flex items-center gap-2">
      <svg
        width="22"
        height="22"
        viewBox="0 0 22 22"
        className="-rotate-90 shrink-0"
        aria-hidden="true"
      >
        <circle
          cx="11"
          cy="11"
          r={radius}
          fill="none"
          stroke="rgba(18,60,58,0.12)"
          strokeWidth="2.5"
        />
        <circle
          cx="11"
          cy="11"
          r={radius}
          fill="none"
          stroke={percent === 100 ? "#187C68" : "#123C3A"}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
        />
      </svg>
      <span className="text-xs font-semibold text-[#123C3A] tabular-nums">
        {percent}%
      </span>
    </div>
  );
}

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
  const [searchQuery, setSearchQuery] = useState("");
  const [durationFilter, setDurationFilter] = useState<DurationFilter>("all");

  const dateLocale = locale === "hi" ? "hi-IN" : "en-IN";
  const weekdayLabels = getLocalizedWeekdays(locale);
  const localeRef = useRef(locale);
  const unavailableRef = useRef(t.common.unavailable);
  useEffect(() => {
    localeRef.current = locale;
    unavailableRef.current = t.common.unavailable;
  }, [locale, t.common.unavailable]);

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
      const message = localizeApiError(
        localeRef.current,
        err,
        unavailableRef.current
      );
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [refreshAuth]);

  useEffect(() => {
    let active = true;
    let refreshTimer: ReturnType<typeof setTimeout> | null = null;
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
        const message = localizeApiError(
          localeRef.current,
          err,
          unavailableRef.current
        );
        setError(message);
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
    socket.on("complaint.manual_review_required", scheduleRefresh);
    socket.on("complaint.status_updated", scheduleRefresh);

    return () => {
      active = false;
      if (refreshTimer) clearTimeout(refreshTimer);
      socket.off("connect", onReconnect);
      socket.off("complaint.assigned", scheduleRefresh);
      socket.off("complaint.manual_review_required", scheduleRefresh);
      socket.off("complaint.status_updated", scheduleRefresh);
    };
  }, [refreshAuth]);

  const kpiCards = [
    {
      label: t.landing.statsTotal,
      value: summary.total,
      icon: FileText,
      tintClass: "bg-gradient-to-br from-[#8DDDD0]/25 to-white/70",
    },
    {
      label: t.landing.statsPending,
      value: summary.pending,
      icon: Clock,
      tintClass: "bg-gradient-to-br from-amber-100/50 to-white/75",
    },
    {
      label: t.landing.statsInProgress,
      value: summary.in_progress,
      icon: MapPin,
      tintClass: "bg-gradient-to-br from-[#187C68]/12 to-white/75",
    },
    {
      label: t.landing.statsResolved,
      value: summary.resolved,
      icon: CheckCircle2,
      tintClass: "bg-gradient-to-br from-[#F7F8F3] to-[#8DDDD0]/15",
    },
  ];

  const weekly = useMemo(() => computeWeeklyBuckets(complaints), [complaints]);

  const filteredComplaints = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const nowMs = new Date().getTime();
    const windowMs =
      durationFilter === "7d"
        ? 7 * 24 * 60 * 60 * 1000
        : durationFilter === "30d"
          ? 30 * 24 * 60 * 60 * 1000
          : null;

    return complaints.filter((c) => {
      if (windowMs !== null) {
        const age = nowMs - new Date(c.createdAt).getTime();
        if (age > windowMs) return false;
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
  }, [complaints, durationFilter, locale, searchQuery]);

  function getStatusLabel(status: Complaint["status"]): string {
    return translateStatus(locale, status);
  }

  return (
    <div className="mx-auto w-full max-w-[1280px] space-y-5">
      {error && (
        <div
          role="alert"
          className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-red-200/90 bg-red-50/80 p-4 text-sm text-[#991B1B] sm:flex-row sm:items-center"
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
              void loadComplaints();
            }}
            className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-red-200 bg-white px-4 text-xs font-medium text-[#991B1B] transition-colors hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]"
          >
            <RefreshCw
              className="h-[18px] w-[18px] shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            {t.common.retry}
          </button>
        </div>
      )}

      {/* Top Row — 4 soft pastel-tinted frosted glass KPI cards */}
      <section
        aria-label={t.landing.statsHeading}
        className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4"
      >
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className={`flex items-center gap-4 rounded-2xl border border-[#123C3A]/10 p-4 backdrop-blur-md shadow-[0_6px_22px_-14px_rgba(18,60,58,0.14)] ${card.tintClass}`}
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-[#123C3A] shadow-sm">
                <Icon
                  className="h-[18px] w-[18px] shrink-0"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-[#52636A]">
                  {card.label}
                </p>
                {loading ? (
                  <Skeleton className="mt-1 h-7 w-12 rounded-md" />
                ) : (
                  <p className="font-sans text-2xl font-bold leading-tight tracking-tight text-[#123C3A] tabular-nums">
                    <AnimatedCounter value={card.value} />
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </section>

      {/* Middle Bento Section — 8 Cols Weekly Reports + 4 Cols Lake Status */}
      <section className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
        {/* Left (8 Cols) — Weekly lake reports capsule bar chart */}
        <div className="flex min-w-0 flex-col justify-between rounded-2xl border border-[#123C3A]/8 bg-white/80 p-4 backdrop-blur-md shadow-[0_6px_22px_-14px_rgba(18,60,58,0.12)] sm:p-5 lg:col-span-8">
          <div className="flex flex-wrap items-start justify-between gap-2 pb-4">
            <div>
              <h2 className="jr-sans text-base font-semibold tracking-tight text-[#123C3A]">
                {t.citizen.weeklyReportsTitle}
              </h2>
              <p className="mt-0.5 text-xs text-[#52636A]">
                {t.citizen.weeklyReportsSubtitle}
              </p>
            </div>
            <span className="rounded-full border border-[#123C3A]/10 bg-[#F7F8F3] px-3 py-1 text-xs font-semibold text-[#123C3A] tabular-nums">
              {weekly.totalThisWeek}
            </span>
          </div>

          <div className="relative flex-1 pt-4">
            {/* Subtle dashed max reference line */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-6 border-t border-dashed border-[#123C3A]/15"
            />
            {weekly.maxCount > 0 && (
              <span
                aria-hidden="true"
                className="absolute right-0 top-0 text-[11px] font-medium text-[#52636A] tabular-nums"
              >
                {weekly.maxCount}
              </span>
            )}

            <div className="grid h-48 grid-cols-7 items-end gap-2 pt-6 sm:gap-4">
              {weekly.counts.map((count, idx) => {
                const isPeak = count > 0 && idx === weekly.peakIndex;
                const heightPct =
                  weekly.maxCount > 0 && count > 0
                    ? Math.max(18, Math.round((count / weekly.maxCount) * 100))
                    : 0;

                return (
                  <div
                    key={weekdayLabels[idx]}
                    className="flex h-full flex-col items-center justify-end gap-2"
                  >
                    <div
                      title={`${weekdayLabels[idx]}: ${count}`}
                      className="flex h-full w-full max-w-[40px] flex-col justify-end rounded-full bg-[#F7F8F3]/90 p-0.5"
                    >
                      {count > 0 ? (
                        <div
                          style={{ height: `${heightPct}%` }}
                          className={`w-full rounded-full transition-all duration-300 ${
                            isPeak ? "bg-[#187C68]" : "bg-[#8DDDD0]"
                          }`}
                        />
                      ) : (
                        <div className="h-2 w-full rounded-full bg-[#123C3A]/8" />
                      )}
                    </div>
                    <span
                      className={`text-[11px] tabular-nums ${
                        isPeak
                          ? "font-semibold text-[#123C3A]"
                          : "font-medium text-[#52636A]"
                      }`}
                    >
                      {weekdayLabels[idx]}
                    </span>
                  </div>
                );
              })}
            </div>

            {!loading && weekly.totalThisWeek === 0 && (
              <div className="mt-3 flex items-center justify-center gap-2 rounded-full bg-[#F7F8F3]/90 px-4 py-2 text-xs text-[#52636A]">
                <Droplets
                  className="h-[18px] w-[18px] shrink-0 text-[#187C68]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>{t.citizen.weeklyReportsEmpty}</span>
              </div>
            )}
          </div>
        </div>

        {/* Right (4 Cols) — Lake status card */}
        <div className="flex min-w-0 flex-col justify-between rounded-2xl border border-[#123C3A]/8 bg-white/80 p-4 backdrop-blur-md shadow-[0_6px_22px_-14px_rgba(18,60,58,0.12)] sm:p-5 lg:col-span-4">
          <div>
            <div className="pb-3">
              <h2 className="jr-sans text-base font-semibold tracking-tight text-[#123C3A]">
                {t.citizen.lakeStatusTitle}
              </h2>
              <p className="mt-0.5 text-xs text-[#52636A]">
                {t.citizen.lakeStatusSubtitle}
              </p>
            </div>

            <ul className="divide-y divide-[#123C3A]/8">
              {UDAIPUR_LAKES.map((lake) => {
                const lakeName = localizeLakeName(locale, lake.id);
                return (
                <li
                  key={lake.id}
                  className="flex items-center justify-between gap-3 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <Image
                      src={lake.image}
                      alt={lakeName}
                      width={36}
                      height={36}
                      className="h-9 w-9 shrink-0 rounded-full object-cover ring-1 ring-[#123C3A]/10"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#123C3A]">
                        {lakeName}
                      </p>
                      <p className="truncate text-[11px] text-[#52636A]">
                        {t.citizen.lakeBasinCaption}
                      </p>
                    </div>
                  </div>
                  <Link
                    href="/citizen/map"
                    aria-label={`${t.citizen.lakeActionHint} - ${lakeName}`}
                    title={t.citizen.lakeActionHint}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#52636A] transition-colors hover:bg-[#123C3A]/5 hover:text-[#123C3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]"
                  >
                    <ExternalLink
                      className="h-[18px] w-[18px] shrink-0"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </Link>
                </li>
                );
              })}
            </ul>
          </div>

          <Link
            href="/citizen/map"
            className="mt-4 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full border border-[#123C3A]/15 bg-white/80 text-xs font-semibold text-[#123C3A] transition-colors hover:border-[#187C68]/40 hover:bg-[#F7F8F3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]"
          >
            <Plus
              className="h-[18px] w-[18px] shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>{t.citizen.viewAllLakes}</span>
          </Link>
        </div>
      </section>

      {/* Bottom Row — Recent reports clean table */}
      <section className="min-w-0 overflow-hidden rounded-2xl border border-[#123C3A]/8 bg-white/80 backdrop-blur-md shadow-[0_6px_22px_-14px_rgba(18,60,58,0.12)]">
        <div className="flex flex-col justify-between gap-3 border-b border-[#123C3A]/8 px-4 py-3.5 sm:flex-row sm:items-center sm:px-5 sm:py-4">
          <h2 className="jr-sans text-base font-semibold tracking-tight text-[#123C3A]">
            {t.citizen.recentReports}
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex items-center">
              <Search
                className="pointer-events-none absolute left-3 h-[18px] w-[18px] shrink-0 text-[#52636A]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <input
                id="dashboard-reports-search"
                name="dashboardReportsSearch"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.citizen.searchPlaceholder}
                aria-label={t.citizen.searchPlaceholder}
                className="h-9 w-full rounded-full border border-[#123C3A]/10 bg-[#F7F8F3]/75 pl-9 pr-3 text-xs text-[#123C3A] placeholder:text-[#52636A]/75 focus-visible:border-[#187C68] focus-visible:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]/20 sm:w-52"
              />
            </div>

            <div className="relative inline-flex items-center">
              <select
                id="dashboard-reports-duration"
                name="dashboardReportsDuration"
                value={durationFilter}
                onChange={(e) =>
                  setDurationFilter(e.target.value as DurationFilter)
                }
                aria-label={t.citizen.durationAll}
                className="h-9 appearance-none rounded-full border border-[#123C3A]/10 bg-[#F7F8F3]/75 pl-3.5 pr-9 text-xs font-medium text-[#123C3A] focus-visible:border-[#187C68] focus-visible:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]/20"
              >
                <option value="all">{t.citizen.durationAll}</option>
                <option value="7d">{t.citizen.duration7d}</option>
                <option value="30d">{t.citizen.duration30d}</option>
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-3 h-4 w-4 shrink-0 text-[#52636A]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </div>
          </div>
        </div>

        {loading ? (
          <div className="space-y-3 p-5" aria-label={t.citizen.loadingReports}>
            <Skeleton className="h-14 w-full rounded-xl" />
            <Skeleton className="h-14 w-full rounded-xl" />
            <Skeleton className="h-14 w-full rounded-xl" />
          </div>
        ) : complaints.length === 0 ? (
          <div className="p-5 sm:p-6">
            <div className="rounded-2xl border border-dashed border-[#123C3A]/12 bg-[linear-gradient(180deg,rgba(141,221,208,0.14)_0%,rgba(247,248,243,0.7)_100%)] px-6 py-10 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white text-[#123C3A] shadow-sm">
                <Droplets
                  className="h-[18px] w-[18px] shrink-0"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </div>
              <h3 className="jr-sans mt-3.5 text-sm font-semibold text-[#123C3A]">
                {t.citizen.emptyReports}
              </h3>
              <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[#52636A]">
                {t.citizen.emptyReportsHint}
              </p>
              <Link
                href="/citizen/report"
                className="mt-5 inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[#123C3A] px-5 text-xs font-medium text-white shadow-[0_8px_18px_-10px_rgba(18,60,58,0.6)] transition-colors hover:bg-[#187C68] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68] focus-visible:ring-offset-2"
              >
                <Plus
                  className="h-[18px] w-[18px] shrink-0"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>{t.citizen.reportFirstIssue}</span>
              </Link>
            </div>
          </div>
        ) : filteredComplaints.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-[#52636A]">
            {t.citizen.noMatchingReports}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#123C3A]/8 bg-[#F7F8F3]/60 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#52636A]">
                  <th className="px-5 py-3">{t.citizen.colIssue}</th>
                  <th className="px-4 py-3">{t.citizen.colProgress}</th>
                  <th className="px-4 py-3">{t.citizen.colDate}</th>
                  <th className="px-4 py-3">{t.citizen.colLocation}</th>
                  <th className="px-4 py-3">{t.citizen.colStatus}</th>
                  <th className="px-5 py-3 text-right">{t.citizen.colActions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#123C3A]/8">
                {filteredComplaints.map((c) => {
                  const pct = getProgressPercent(c);
                  return (
                    <tr
                      key={c._id}
                      className="transition-colors hover:bg-[#F7F8F3]/75"
                    >
                      <td className="max-w-[260px] px-5 py-3.5">
                        <p className="truncate text-sm font-semibold text-[#123C3A]">
                          {translateCategory(locale, c.category)}
                        </p>
                        <p className="truncate font-mono text-[11px] text-[#52636A] tabular-nums">
                          {c.complaintId}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <ProgressRing percent={pct} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-xs text-[#52636A] tabular-nums">
                        {new Date(c.createdAt).toLocaleDateString(dateLocale)}
                      </td>
                      <td className="max-w-[160px] truncate px-4 py-3.5 text-xs text-[#52636A]">
                        {c.wardName || t.citizen.locationUnassigned}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${getStatusPillClass(
                            c.status
                          )}`}
                        >
                          {getStatusLabel(c.status)}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-right">
                        <Link
                          href={`/citizen/complaints/${c._id}`}
                          className="inline-flex h-8 items-center rounded-full border border-[#123C3A]/12 bg-white px-3 text-xs font-medium text-[#123C3A] transition-colors hover:border-[#187C68]/40 hover:bg-[#F7F8F3]"
                        >
                          {t.citizen.viewAction}
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
