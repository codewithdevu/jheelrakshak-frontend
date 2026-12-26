"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  MapPin,
  RefreshCw,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { BeforeAfterComparison } from "@/components/BeforeAfterComparison";
import { useLanguage } from "@/components/LanguageProvider";
import { ProcessingTimeline } from "@/components/ProcessingTimeline";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError, complaintsApi } from "@/lib/api";
import { resolveCitizenComplaintStatus } from "@/lib/complaintStatus";
import {
  translateCategory,
  translatePriority,
  translateStatus,
} from "@/lib/i18n";
import {
  localizeApiError,
  localizeManualReviewReason,
  localizeStatusHistoryNote,
} from "@/lib/i18n/dynamicHelpers";
import { getSocket } from "@/lib/socket";
import type { Complaint } from "@/types/complaint";

const STATUS_SEQUENCE: Complaint["status"][] = [
  "pending",
  "in_progress",
  "resolved",
];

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

type TimelineTab = "history" | "routing";

function ComplaintDetailContent() {
  const params = useParams<{ id: string }>();
  const { refreshAuth } = useAuth();
  const { locale, t } = useLanguage();
  const localeRef = useRef(locale);
  const notFoundRef = useRef(t.citizen.complaintNotFound);

  useEffect(() => {
    localeRef.current = locale;
    notFoundRef.current = t.citizen.complaintNotFound;
  }, [locale, t.citizen.complaintNotFound]);

  const [complaint, setComplaint] = useState<Complaint | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TimelineTab>("history");

  const dateLocale = locale === "hi" ? "hi-IN" : "en-IN";
  const routingTabLabel = t.officer.routingLogTab;

  const fetchComplaint = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await complaintsApi.getById(params.id);
      setComplaint(res.data.complaint);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        void refreshAuth();
        return;
      }
      setError(
        localizeApiError(localeRef.current, err, notFoundRef.current)
      );
    } finally {
      setLoading(false);
    }
  }, [params.id, refreshAuth]);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await complaintsApi.getById(params.id);
        if (!active) return;
        setComplaint(res.data.complaint);
        setError(null);
      } catch (err) {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401) {
          void refreshAuth();
          return;
        }
        setError(
          localizeApiError(localeRef.current, err, notFoundRef.current)
        );
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();

    const socket = getSocket();
    let sawInitialConnect = socket.connected;
    const onConnect = () => {
      if (!sawInitialConnect) {
        sawInitialConnect = true;
        return;
      }
      void load();
    };
    const onComplaintEvent = (payload: { mongoId?: string }) => {
      if (!payload?.mongoId || payload.mongoId === params.id) {
        void load();
      }
    };
    socket.on("connect", onConnect);
    socket.on("complaint.assigned", onComplaintEvent);
    socket.on("complaint.manual_review_required", onComplaintEvent);
    socket.on("complaint.status_updated", onComplaintEvent);

    return () => {
      active = false;
      socket.off("connect", onConnect);
      socket.off("complaint.assigned", onComplaintEvent);
      socket.off("complaint.manual_review_required", onComplaintEvent);
      socket.off("complaint.status_updated", onComplaintEvent);
    };
  }, [params.id, refreshAuth]);

  const currentStageIndex = complaint
    ? STATUS_SEQUENCE.indexOf(complaint.status)
    : -1;
  const progressLineWidth =
    currentStageIndex <= 0 ? "0%" : currentStageIndex === 1 ? "50%" : "100%";

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <Link
        href="/citizen/complaints"
        className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#123C3A]/10 bg-white/80 px-4 text-xs font-medium text-[#123C3A] backdrop-blur-md transition-colors hover:bg-[#8DDDD0]/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68] sm:h-9"
      >
        <ArrowLeft
          className="h-[18px] w-[18px] shrink-0"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <span>{t.common.backToComplaints}</span>
      </Link>

      {loading ? (
        <div
          className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12"
          aria-label={t.citizen.detailLoading}
        >
          <div className="space-y-6 lg:col-span-8">
            <Skeleton className="h-52 w-full rounded-2xl" />
            <Skeleton className="h-72 w-full rounded-2xl" />
          </div>
          <div className="lg:col-span-4">
            <Skeleton className="h-80 w-full rounded-2xl" />
          </div>
        </div>
      ) : error || !complaint ? (
        <div className="rounded-2xl border border-[#123C3A]/10 bg-white/85 p-4 backdrop-blur-md sm:p-6">
          <EmptyState
            icon={
              <AlertCircle
                className="h-[18px] w-[18px] shrink-0"
                strokeWidth={1.75}
              />
            }
            title={t.citizen.complaintNotFound}
            description={error || t.citizen.complaintNotFound}
            action={
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => void fetchComplaint()}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-[#123C3A]/15 bg-white px-4 text-xs font-medium text-[#123C3A] transition-colors hover:bg-[#8DDDD0]/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]"
                >
                  <RefreshCw
                    className="h-[18px] w-[18px] shrink-0"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span>{t.common.retry}</span>
                </button>
                <Link
                  href="/citizen/complaints"
                  className="inline-flex h-9 items-center rounded-full bg-[#123C3A] px-4 text-xs font-medium text-white transition-colors hover:bg-[#187C68]"
                >
                  {t.common.backToComplaints}
                </Link>
              </div>
            }
          />
        </div>
      ) : (
        (() => {
          const statusInfo = resolveCitizenComplaintStatus(complaint);
          return (
            /* 12-Column Lakeglass Bento Grid matching Officer Complaint Detail */
            <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12 lg:items-start">
              {/* LEFT (8 Cols): Compact Header + Before/After Evidence */}
              <div className="space-y-6 lg:col-span-8">
                {/* 1. Compact Header Card */}
                <section className="min-w-0 rounded-2xl border border-[#123C3A]/10 bg-white/85 p-4 shadow-[0_6px_22px_-14px_rgba(18,60,58,0.12)] backdrop-blur-md sm:p-6">
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-[#187C68] tabular-nums">
                          {complaint.complaintId}
                        </span>
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                            PRIORITY_PILL_CLASSES[complaint.priority] ??
                            PRIORITY_PILL_CLASSES.low
                          }`}
                        >
                          {translatePriority(locale, complaint.priority)}
                        </span>
                        {statusInfo.isDemoRouting && (
                          <span className="inline-flex items-center rounded-full border border-amber-200/90 bg-amber-50/90 px-2.5 py-0.5 text-[10px] font-semibold text-amber-800">
                            {t.statuses.demoZoneBadge}
                          </span>
                        )}
                      </div>
                      <h1 className="jr-sans text-2xl font-semibold tracking-tight text-[#123C3A]">
                        {translateCategory(locale, complaint.category)}
                      </h1>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${
                          STATUS_PILL_CLASSES[complaint.status] ??
                          STATUS_PILL_CLASSES.pending
                        }`}
                      >
                        {translateStatus(locale, complaint.status)}
                      </span>
                    </div>
                  </div>

                  {statusInfo.manualReviewReason && (
                    <div className="mt-4 rounded-xl border border-amber-200/90 bg-amber-50/80 p-3 text-xs leading-relaxed text-amber-900">
                      <span className="font-semibold">
                        {t.citizen.adminReviewPrefix}
                      </span>{" "}
                      {localizeManualReviewReason(
                        locale,
                        statusInfo.manualReviewReason
                      )}
                    </div>
                  )}

                  {statusInfo.isDemoRouting && (
                    <div className="mt-3 rounded-xl border border-[#123C3A]/10 bg-[#F7F8F3] p-3 text-xs leading-relaxed text-[#52636A]">
                      <span className="font-semibold text-[#123C3A]">
                        {t.citizen.demoNoticePrefix}
                      </span>{" "}
                      {complaint.isDemoWardFallback
                        ? t.citizen.demoFallbackNotice
                        : t.citizen.demoZoneNotice}
                    </div>
                  )}

                  <p className="mt-3 break-words text-sm leading-relaxed text-[#52636A]">
                    {complaint.description}
                  </p>

                  <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#52636A]">
                    <span className="inline-flex items-center gap-1.5 tabular-nums">
                      <MapPin
                        className="h-[18px] w-[18px] shrink-0 text-[#187C68]"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <span>
                        {complaint.location.coordinates[1].toFixed(6)},{" "}
                        {complaint.location.coordinates[0].toFixed(6)}
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 tabular-nums">
                      <Calendar
                        className="h-[18px] w-[18px] shrink-0 text-[#187C68]"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <span>
                        {new Date(complaint.createdAt).toLocaleString(
                          dateLocale
                        )}
                      </span>
                    </span>
                    {complaint.wardName && (
                      <span className="inline-flex items-center rounded-full border border-[#123C3A]/10 bg-[#F7F8F3] px-3 py-0.5 text-[11px] font-medium text-[#123C3A]">
                        {complaint.wardName}
                      </span>
                    )}
                  </div>

                  {/* Slim Horizontal 3-Step Progress Bar matching Officer Detail */}
                  <div
                    aria-label={`${translateStatus(locale, complaint.status)} (${currentStageIndex + 1}/3)`}
                    className="mt-6 border-t border-[#123C3A]/8 pt-5"
                  >
                    <div className="relative mx-auto grid max-w-md grid-cols-3">
                      <div
                        aria-hidden="true"
                        className="absolute left-[16.667%] right-[16.667%] top-[7px] h-0.5 overflow-hidden rounded-full bg-[#123C3A]/12"
                      >
                        <div
                          className="h-full rounded-full bg-[#187C68] transition-all duration-300"
                          style={{ width: progressLineWidth }}
                        />
                      </div>
                      {STATUS_SEQUENCE.map((stage, idx) => {
                        const completed = idx <= currentStageIndex;
                        const active = idx === currentStageIndex;
                        return (
                          <div
                            key={stage}
                            className="relative z-10 flex min-w-0 flex-col items-center gap-1.5 px-1 text-center"
                          >
                            <span
                              aria-hidden="true"
                              className={`h-4 w-4 shrink-0 rounded-full border-2 transition-colors ${
                                active
                                  ? "border-[#123C3A] bg-[#123C3A] ring-4 ring-[#8DDDD0]/40"
                                  : completed
                                    ? "border-[#187C68] bg-[#187C68]"
                                    : "border-[#123C3A]/20 bg-white"
                              }`}
                            />
                            <span
                              className={`break-words text-[11px] leading-tight ${
                                active
                                  ? "font-semibold text-[#123C3A]"
                                  : completed
                                    ? "font-medium text-[#187C68]"
                                    : "text-[#52636A]"
                              }`}
                            >
                              {translateStatus(locale, stage)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </section>

                {/* 2. Before & After Evidence Card */}
                {complaint.afterImage ? (
                  <BeforeAfterComparison
                    beforeImage={complaint.beforeImage}
                    afterImage={complaint.afterImage}
                    createdAt={complaint.createdAt}
                    resolvedAt={complaint.resolvedAt}
                    resolutionNotes={complaint.resolutionNotes}
                  />
                ) : (
                  <section className="min-w-0 rounded-2xl border border-[#123C3A]/10 bg-white/85 p-4 shadow-[0_6px_22px_-14px_rgba(18,60,58,0.12)] backdrop-blur-md sm:p-6">
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#123C3A]/8 pb-3.5">
                      <h2 className="jr-sans text-base font-semibold tracking-tight text-[#123C3A]">
                        {t.citizen.beforeEvidence}
                      </h2>
                      <span className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full border border-amber-200/90 bg-amber-50/90 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                        {t.citizen.beforeLabel}
                      </span>
                    </div>
                    <div className="aspect-video w-full overflow-hidden rounded-xl border border-[#123C3A]/10 bg-[#F7F8F3]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={complaint.beforeImage}
                        alt={t.citizen.beforeEvidence}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover"
                      />
                    </div>
                  </section>
                )}
              </div>

              {/* RIGHT (4 Cols): Unified Tabbed Status History / Routing Log Card */}
              <aside className="min-w-0 rounded-2xl border border-[#123C3A]/10 bg-white/85 p-4 shadow-[0_6px_22px_-14px_rgba(18,60,58,0.12)] backdrop-blur-md sm:p-5 lg:sticky lg:top-6 lg:col-span-4">
                <div
                  role="tablist"
                  aria-label={t.citizen.statusHistoryTitle}
                  className="mb-5 grid grid-cols-2 gap-1 rounded-full border border-[#123C3A]/8 bg-[#F7F8F3] p-1"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === "history"}
                    onClick={() => setActiveTab("history")}
                    className={`h-10 cursor-pointer truncate rounded-full px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68] sm:h-9 ${
                      activeTab === "history"
                        ? "bg-[#123C3A] text-white shadow-xs"
                        : "text-[#52636A] hover:text-[#123C3A]"
                    }`}
                  >
                    {t.citizen.statusHistoryTitle}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === "routing"}
                    onClick={() => setActiveTab("routing")}
                    className={`h-10 cursor-pointer truncate rounded-full px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68] sm:h-9 ${
                      activeTab === "routing"
                        ? "bg-[#123C3A] text-white shadow-xs"
                        : "text-[#52636A] hover:text-[#123C3A]"
                    }`}
                  >
                    {routingTabLabel}
                  </button>
                </div>

                <div role="tabpanel">
                  {activeTab === "history" ? (
                    complaint.statusHistory?.length > 0 ? (
                      <div className="space-y-4">
                        {complaint.statusHistory.map((entry, idx) => (
                          <div
                            key={idx}
                            className="border-l-2 border-[#187C68] pl-3.5 text-sm"
                          >
                            <p className="font-semibold text-[#123C3A]">
                              {translateStatus(locale, entry.status)}
                            </p>
                            {entry.note && (
                              <p className="mt-0.5 text-xs leading-relaxed text-[#52636A]">
                                {localizeStatusHistoryNote(locale, entry.note)}
                              </p>
                            )}
                            <p className="mt-1 text-[11px] text-[#52636A]/80 tabular-nums">
                              {new Date(entry.timestamp).toLocaleString(
                                dateLocale
                              )}
                            </p>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="py-6 text-center text-xs text-[#52636A]">
                        {t.common.unavailable}
                      </p>
                    )
                  ) : (
                    <ProcessingTimeline
                      complaint={complaint}
                      viewerRole="citizen"
                      embedded
                    />
                  )}
                </div>
              </aside>
            </div>
          );
        })()
      )}
    </div>
  );
}

function DetailFallback() {
  const { t } = useLanguage();
  return (
    <div className="mx-auto max-w-6xl rounded-2xl border border-[#123C3A]/10 bg-white/85 p-8 text-sm text-[#52636A] backdrop-blur-md">
      {t.citizen.detailLoading}
    </div>
  );
}

export default function ComplaintDetailPage() {
  return (
    <Suspense fallback={<DetailFallback />}>
      <ComplaintDetailContent />
    </Suspense>
  );
}
