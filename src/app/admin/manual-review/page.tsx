"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  MapPin,
  RefreshCw,
  ShieldAlert,
  UserCheck,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import {
  filterActiveWards,
  getActiveOfficersForWard,
  getInitialManualSelection,
  resolveManualReviewViewState,
} from "@/lib/adminOperations";
import { AdminOfficer, AdminWard, ApiError, adminApi } from "@/lib/api";
import {
  localizeApiError,
  localizeManualReviewCode,
  localizeManualReviewReason,
} from "@/lib/i18n/dynamicHelpers";
import {
  getManualReviewCodeBadgeTone,
  resolveEffectiveManualReviewCode,
} from "@/lib/jurisdiction";
import {
  translateCategory,
  translatePriority,
  translateStatus,
} from "@/lib/i18n";
import {
  localizeAssignmentStatus,
  localizeComplaintCoordinates,
  validateManualAssignmentInputLocalized,
} from "@/lib/i18n/adminHelpers";
import { getSocket } from "@/lib/socket";
import type { Complaint } from "@/types/complaint";

interface RowSelection {
  wardId: string;
  officerId: string;
  note: string;
}

const PRIORITY_PILL_CLASSES: Record<Complaint["priority"], string> = {
  critical: "border border-red-200/90 bg-red-50/90 text-[#991B1B]",
  high: "border border-red-200/90 bg-red-50/90 text-[#991B1B]",
  medium: "border border-amber-200/90 bg-amber-50/90 text-amber-800",
  low: "border border-[#123C3A]/12 bg-[#F7F8F3] text-[#52636A]",
};

export default function AdminManualReviewPage() {
  const { refreshAuth } = useAuth();
  const { locale, t } = useLanguage();
  const { pushToast } = useToast();
  const localeRef = useRef(locale);
  const unavailableRef = useRef(t.common.unavailable);

  useEffect(() => {
    localeRef.current = locale;
    unavailableRef.current = t.common.unavailable;
  }, [locale, t.common.unavailable]);

  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [wards, setWards] = useState<AdminWard[]>([]);
  const [officers, setOfficers] = useState<AdminOfficer[]>([]);
  const [selections, setSelections] = useState<Record<string, RowSelection>>({});
  const [inFlightIds, setInFlightIds] = useState<Set<string>>(() => new Set());
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});
  const [workerMeta, setWorkerMeta] = useState<{
    awaitingProcessingCount: number;
    failedProcessingCount: number;
  }>({ awaitingProcessingCount: 0, failedProcessingCount: 0 });

  const dateLocale = locale === "hi" ? "hi-IN" : "en-IN";
  const activeWards = useMemo(() => filterActiveWards(wards), [wards]);

  const syncSelections = useCallback(
    (
      nextComplaints: Complaint[],
      nextWards: AdminWard[],
      nextOfficers: AdminOfficer[]
    ) => {
      setSelections((prev) => {
        const updated: Record<string, RowSelection> = {};
        for (const c of nextComplaints) {
          const existing = prev[c._id];
          if (existing) {
            const wardStillActive = nextWards.some(
              (w) => w._id === existing.wardId && w.isActive
            );
            const validWardId = wardStillActive ? existing.wardId : "";
            const matchingOfficers = getActiveOfficersForWard(
              nextOfficers,
              validWardId
            );
            const officerStillValid = matchingOfficers.some(
              (o) => o._id === existing.officerId
            );
            updated[c._id] = {
              wardId: validWardId,
              officerId: officerStillValid
                ? existing.officerId
                : matchingOfficers[0]?._id ?? "",
              note: existing.note,
            };
          } else {
            const init = getInitialManualSelection(c, nextWards, nextOfficers);
            updated[c._id] = { ...init, note: "" };
          }
        }
        return updated;
      });
    },
    []
  );

  const loadQueue = useCallback(
    async (silent = false) => {
      if (!silent) {
        setLoading(true);
      }
      setLoadError(null);
      try {
        const [queueRes, wardsRes, officersRes] = await Promise.all([
          adminApi.getManualReviewComplaints(),
          adminApi.listWards(),
          adminApi.listOfficers(),
        ]);
        const nextComplaints = queueRes.data.complaints;
        const nextWards = wardsRes.data.wards;
        const nextOfficers = officersRes.data.officers;

        setComplaints(nextComplaints);
        setWards(nextWards);
        setOfficers(nextOfficers);
        setWorkerMeta(
          queueRes.data.meta ?? {
            awaitingProcessingCount: 0,
            failedProcessingCount: 0,
          }
        );
        syncSelections(nextComplaints, nextWards, nextOfficers);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          void refreshAuth();
          return;
        }
        setLoadError(
          localizeApiError(localeRef.current, err, unavailableRef.current)
        );
      } finally {
        setLoading(false);
      }
    },
    [refreshAuth, syncSelections]
  );

  useEffect(() => {
    let active = true;
    let refreshTimer: ReturnType<typeof setTimeout> | null = null;
    Promise.all([
      adminApi.getManualReviewComplaints(),
      adminApi.listWards(),
      adminApi.listOfficers(),
    ])
      .then(([queueRes, wardsRes, officersRes]) => {
        if (!active) return;
        const nextComplaints = queueRes.data.complaints;
        const nextWards = wardsRes.data.wards;
        const nextOfficers = officersRes.data.officers;
        setComplaints(nextComplaints);
        setWards(nextWards);
        setOfficers(nextOfficers);
        setWorkerMeta(
          queueRes.data.meta ?? {
            awaitingProcessingCount: 0,
            failedProcessingCount: 0,
          }
        );
        syncSelections(nextComplaints, nextWards, nextOfficers);
        setLoadError(null);
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401) {
          void refreshAuth();
          return;
        }
        setLoadError(
          localizeApiError(localeRef.current, err, unavailableRef.current)
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const socket = getSocket();
    const onRefresh = () => {
      if (refreshTimer) {
        clearTimeout(refreshTimer);
      }
      refreshTimer = setTimeout(() => {
        refreshTimer = null;
        if (active) {
          void loadQueue(true);
        }
      }, 300);
    };
    socket.on("complaint.manual_review_required", onRefresh);
    socket.on("complaint.assigned", onRefresh);

    return () => {
      active = false;
      if (refreshTimer) {
        clearTimeout(refreshTimer);
      }
      socket.off("complaint.manual_review_required", onRefresh);
      socket.off("complaint.assigned", onRefresh);
    };
  }, [loadQueue, refreshAuth, syncSelections]);

  function handleWardChange(complaintId: string, nextWardId: string) {
    const matchingOfficers = getActiveOfficersForWard(officers, nextWardId);
    setRowErrors((prev) => {
      const copy = { ...prev };
      delete copy[complaintId];
      return copy;
    });
    setSelections((prev) => ({
      ...prev,
      [complaintId]: {
        wardId: nextWardId,
        officerId: matchingOfficers[0]?._id ?? "",
        note: prev[complaintId]?.note ?? "",
      },
    }));
  }

  function handleOfficerChange(complaintId: string, nextOfficerId: string) {
    setRowErrors((prev) => {
      const copy = { ...prev };
      delete copy[complaintId];
      return copy;
    });
    setSelections((prev) => ({
      ...prev,
      [complaintId]: {
        wardId: prev[complaintId]?.wardId ?? "",
        officerId: nextOfficerId,
        note: prev[complaintId]?.note ?? "",
      },
    }));
  }

  function handleNoteChange(complaintId: string, note: string) {
    setSelections((prev) => ({
      ...prev,
      [complaintId]: {
        wardId: prev[complaintId]?.wardId ?? "",
        officerId: prev[complaintId]?.officerId ?? "",
        note,
      },
    }));
  }

  async function handleAssign(complaint: Complaint) {
    setSuccessMessage(null);
    const sel = selections[complaint._id] ?? {
      wardId: "",
      officerId: "",
      note: "",
    };

    const validation = validateManualAssignmentInputLocalized(
      {
        complaint,
        wardId: sel.wardId,
        officerId: sel.officerId,
        wards,
        officers,
        inFlightIds,
      },
      locale
    );

    if (!validation.valid) {
      setRowErrors((prev) => ({
        ...prev,
        [complaint._id]: validation.message,
      }));
      return;
    }

    setRowErrors((prev) => {
      const copy = { ...prev };
      delete copy[complaint._id];
      return copy;
    });

    setInFlightIds((prev) => {
      const next = new Set(prev);
      next.add(complaint._id);
      return next;
    });

    try {
      const res = await adminApi.assignManualReviewComplaint(complaint._id, {
        wardId: sel.wardId,
        officerId: sel.officerId,
        note: sel.note.trim() || undefined,
      });

      const assignedWard = wards.find((w) => w._id === sel.wardId);
      const assignedOfficer = officers.find((o) => o._id === sel.officerId);

      setComplaints((prev) => prev.filter((item) => item._id !== complaint._id));
      const msg = t.admin.assignSuccessTemplate
        .replace("{id}", res.data.complaint.complaintId)
        .replace("{officer}", assignedOfficer?.name ?? t.admin.tableOfficer)
        .replace("{ward}", assignedWard?.name ?? t.nav.wards);
      setSuccessMessage(msg);
      pushToast({ title: msg, tone: "success" });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        void refreshAuth();
        return;
      }
      const message = localizeApiError(locale, err, t.common.unavailable);
      setRowErrors((prev) => ({
        ...prev,
        [complaint._id]: message,
      }));
      if (err instanceof ApiError && err.status === 409) {
        void loadQueue(true);
      }
    } finally {
      setInFlightIds((prev) => {
        const next = new Set(prev);
        next.delete(complaint._id);
        return next;
      });
    }
  }

  const viewState = resolveManualReviewViewState({
    loading,
    error: loadError,
    complaints,
  });

  return (
    <div className="space-y-6">
      {/* Clean Lakeglass Page Header */}
      <header className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-end sm:gap-4">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="jr-sans text-2xl font-semibold tracking-tight text-[#123C3A] sm:text-3xl">
              {t.admin.manualReviewTitle}
            </h1>
            <span className="inline-flex h-6 shrink-0 items-center whitespace-nowrap rounded-full border border-amber-200/90 bg-amber-50/90 px-2.5 text-[11px] font-semibold text-amber-800 tabular-nums">
              {loading
                ? "—"
                : `${complaints.length} ${t.admin.pendingCountSuffix}`}
            </span>
          </div>
          <p className="break-words text-sm text-[#52636A]">
            {t.admin.manualReviewSubtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadQueue(false)}
          disabled={loading}
          className="inline-flex h-10 w-full shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border border-[#123C3A]/15 bg-white/80 px-5 text-xs font-medium text-[#123C3A] backdrop-blur-md transition-colors hover:bg-[#8DDDD0]/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68] disabled:pointer-events-none disabled:opacity-60 sm:w-auto"
        >
          <RefreshCw
            className={`h-[18px] w-[18px] shrink-0 ${loading ? "animate-spin" : ""}`}
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <span>{t.admin.refreshQueue}</span>
        </button>
      </header>

      {successMessage && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-2xl border border-[#187C68]/25 bg-[#8DDDD0]/20 p-4 text-sm text-[#123C3A] backdrop-blur-md"
        >
          <CheckCircle2
            className="mt-0.5 h-[18px] w-[18px] shrink-0 text-[#187C68]"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <span className="min-w-0 break-words">{successMessage}</span>
        </div>
      )}

      {loadError && complaints.length > 0 && (
        <div
          role="alert"
          className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-red-200/90 bg-red-50/85 p-4 text-sm text-[#991B1B] sm:flex-row sm:items-center"
        >
          <span className="flex min-w-0 items-start gap-2">
            <AlertCircle
              className="mt-0.5 h-[18px] w-[18px] shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span className="min-w-0 break-words">{loadError}</span>
          </span>
          <button
            type="button"
            onClick={() => void loadQueue(false)}
            className="inline-flex h-10 w-full shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-red-200 bg-white px-4 text-xs font-medium text-[#991B1B] transition-colors hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68] sm:h-9 sm:w-auto"
          >
            <span>{t.common.retry}</span>
          </button>
        </div>
      )}

      {(workerMeta.awaitingProcessingCount > 0 ||
        workerMeta.failedProcessingCount > 0) &&
        !loading &&
        !loadError && (
          <aside
            role="status"
            className="flex flex-col gap-3 rounded-2xl border border-[#123C3A]/10 border-l-[3px] border-l-[#187C68] bg-white/90 p-4 shadow-sm backdrop-blur-md sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0 space-y-1 text-xs leading-relaxed text-[#52636A] sm:text-[13px]">
              {workerMeta.awaitingProcessingCount > 0 && (
                <p className="text-[#123C3A]">
                  {t.admin.workerPendingNotice.replace(
                    "{count}",
                    String(workerMeta.awaitingProcessingCount)
                  )}
                </p>
              )}
              {workerMeta.failedProcessingCount > 0 && (
                <p className="font-medium text-[#991B1B]">
                  {t.admin.workerFailedNotice.replace(
                    "{count}",
                    String(workerMeta.failedProcessingCount)
                  )}
                </p>
              )}
            </div>
            <Link
              href="/admin/complaints"
              className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-[#123C3A]/15 bg-white px-4 text-xs font-medium text-[#123C3A] hover:bg-[#8DDDD0]/15"
            >
              <span>{t.admin.viewAllComplaints}</span>
              <ArrowRight
                className="h-3.5 w-3.5 shrink-0"
                strokeWidth={2}
                aria-hidden="true"
              />
            </Link>
          </aside>
        )}

      {activeWards.length === 0 && !loading && !loadError && (
        <aside
          role="status"
          aria-live="polite"
          className="flex flex-col gap-3.5 rounded-2xl border border-[#123C3A]/10 border-l-[3px] border-l-amber-500/80 bg-white/92 p-4 shadow-[0_8px_24px_-16px_rgba(18,60,58,0.16)] backdrop-blur-md sm:flex-row sm:items-center sm:justify-between sm:gap-5 sm:px-5 sm:py-4"
        >
          <div className="flex min-w-0 items-start gap-3">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700 ring-1 ring-amber-200/80">
              <AlertTriangle
                className="h-[18px] w-[18px] shrink-0"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </span>
            <div className="min-w-0 space-y-0.5">
              <p className="jr-sans text-sm font-semibold leading-snug text-[#123C3A]">
                {t.admin.wardSetupRequiredTitle}
              </p>
              <p className="break-words text-[13px] leading-relaxed text-[#52636A]">
                {wards.length === 0
                  ? t.admin.noWardsInDbWarning
                  : t.admin.noActiveWardsWarning}
              </p>
            </div>
          </div>
          <Link
            href="/admin/wards"
            className="inline-flex h-10 w-full shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[#123C3A] px-4 text-xs font-medium text-white shadow-[0_6px_14px_-8px_rgba(18,60,58,0.5)] transition-colors hover:bg-[#187C68] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68] focus-visible:ring-offset-2 sm:h-9 sm:w-auto"
          >
            <span>{t.admin.manageWards}</span>
            <ArrowRight
              className="h-3.5 w-3.5 shrink-0"
              strokeWidth={2}
              aria-hidden="true"
            />
          </Link>
        </aside>
      )}

      {viewState === "loading" && (
        <div
          className="space-y-4 rounded-2xl border border-[#123C3A]/10 bg-white/85 p-4 backdrop-blur-md shadow-[0_6px_22px_-14px_rgba(18,60,58,0.12)] sm:p-6"
          aria-label={t.admin.loadingQueue}
        >
          <Skeleton className="h-6 w-48 rounded-md" />
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
        </div>
      )}

      {viewState === "error" && (
        <div
          role="alert"
          className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-red-200/90 bg-white/85 p-4 backdrop-blur-md sm:flex-row sm:items-center sm:p-6"
        >
          <span className="flex min-w-0 items-start gap-2 text-sm text-[#991B1B]">
            <AlertCircle
              className="mt-0.5 h-[18px] w-[18px] shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span className="min-w-0 break-words">{loadError}</span>
          </span>
          <button
            type="button"
            onClick={() => void loadQueue(false)}
            className="inline-flex h-10 w-full shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[#123C3A]/15 bg-white px-4 text-xs font-medium text-[#123C3A] transition-colors hover:bg-[#8DDDD0]/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68] sm:h-9 sm:w-auto"
          >
            <RefreshCw
              className="h-[18px] w-[18px] shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>{t.common.retry}</span>
          </button>
        </div>
      )}

      {viewState === "empty" && (
        <div className="rounded-2xl border border-dashed border-[#123C3A]/15 bg-white/65 p-5 backdrop-blur-md sm:p-8">
          <EmptyState
            icon={
              <ClipboardCheck
                className="h-[18px] w-[18px] shrink-0"
                strokeWidth={1.75}
              />
            }
            title={t.admin.emptyQueueTitle}
            description={t.admin.emptyQueueDescription}
          />
        </div>
      )}

      {viewState === "ready" && (
        <div className="space-y-5">
          {complaints.map((complaint) => {
            const sel = selections[complaint._id] ?? {
              wardId: "",
              officerId: "",
              note: "",
            };
            const matchingOfficers = getActiveOfficersForWard(
              officers,
              sel.wardId
            );
            const isAssigning = inFlightIds.has(complaint._id);
            const rowError = rowErrors[complaint._id];
            const assignmentLabel = localizeAssignmentStatus(
              complaint.assignmentStatus,
              locale
            );
            const coordsText = localizeComplaintCoordinates(
              complaint.location,
              locale
            );
            const effectiveReviewCode =
              resolveEffectiveManualReviewCode(complaint);

            return (
              <article
                key={complaint._id}
                className="min-w-0 rounded-2xl border border-[#123C3A]/10 bg-white/85 p-4 backdrop-blur-md shadow-[0_6px_22px_-14px_rgba(18,60,58,0.12)] sm:p-6"
              >
                <div className="mb-4 flex flex-col justify-between gap-3 border-b border-[#123C3A]/8 pb-4 sm:flex-row sm:items-center">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                      <span className="shrink-0 font-mono text-xs font-semibold text-[#187C68] tabular-nums">
                        {complaint.complaintId}
                      </span>
                      <span
                        className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                          PRIORITY_PILL_CLASSES[complaint.priority] ??
                          PRIORITY_PILL_CLASSES.low
                        }`}
                      >
                        {translatePriority(locale, complaint.priority)}{" "}
                        {t.admin.prioritySuffix}
                      </span>
                      <span className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full border border-amber-200/90 bg-amber-50/90 px-2.5 py-0.5 text-[11px] font-medium text-amber-800">
                        {assignmentLabel}
                      </span>
                      {complaint.isPotentialDuplicate && (
                        <span className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full border border-red-200/90 bg-red-50/90 px-2.5 py-0.5 text-[11px] font-medium text-[#991B1B]">
                          {t.admin.potentialDuplicateBadge}
                        </span>
                      )}
                      {effectiveReviewCode &&
                        effectiveReviewCode !== "demo_fallback" && (
                          <span
                            className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-medium ${getManualReviewCodeBadgeTone(
                              effectiveReviewCode
                            )}`}
                          >
                            {localizeManualReviewCode(
                              locale,
                              effectiveReviewCode
                            )}
                          </span>
                        )}
                      {complaint.isDemoWardFallback && (
                        <span className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full border border-[#123C3A]/12 bg-[#F7F8F3] px-2.5 py-0.5 text-[11px] font-medium text-[#52636A]">
                          {t.admin.demoFallbackBadge}
                        </span>
                      )}
                    </div>
                    <h2 className="jr-sans break-words text-lg font-semibold tracking-tight text-[#123C3A]">
                      {translateCategory(locale, complaint.category)}
                    </h2>
                  </div>

                  <div className="flex shrink-0 items-center gap-2 text-xs text-[#52636A] tabular-nums">
                    <Calendar
                      className="h-[18px] w-[18px] shrink-0 text-[#187C68]"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <span className="whitespace-nowrap">
                      {t.common.submitted}:{" "}
                      {new Date(complaint.createdAt).toLocaleString(dateLocale)}
                    </span>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="grid gap-3 md:grid-cols-3 md:gap-4">
                    <div className="min-w-0 space-y-1.5 rounded-xl border border-[#123C3A]/8 bg-[#F7F8F3]/80 p-3.5 text-xs sm:p-4">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#52636A]">
                        {t.admin.locationLabel}
                      </p>
                      <p className="flex min-w-0 items-center gap-1.5 font-mono text-sm font-medium text-[#123C3A] tabular-nums">
                        <MapPin
                          className="h-[18px] w-[18px] shrink-0 text-[#187C68]"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        <span className="min-w-0 break-words">{coordsText}</span>
                      </p>
                      {complaint.wardName && (
                        <p className="break-words text-[#52636A]">
                          {t.admin.matchedZonePrefix} {complaint.wardName}{" "}
                          {complaint.wardCode ? `(${complaint.wardCode})` : ""}
                        </p>
                      )}
                    </div>

                    <div className="min-w-0 space-y-1.5 rounded-xl border border-[#123C3A]/8 border-l-[3px] border-l-amber-500/75 bg-[#F7F8F3]/85 p-3.5 text-xs sm:p-4 md:col-span-2">
                      <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-amber-800">
                        <ShieldAlert
                          className="h-[18px] w-[18px] shrink-0"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        <span>{t.admin.reasonLabel}</span>
                      </p>
                      <p className="break-words text-sm leading-relaxed text-[#123C3A]">
                        {localizeManualReviewReason(
                          locale,
                          complaint.manualReviewReason
                        )}
                      </p>
                      <p className="break-words text-[#52636A]">
                        {t.admin.currentStatusLabel}{" "}
                        <span className="font-semibold text-[#123C3A]">
                          {assignmentLabel} (
                          {translateStatus(locale, complaint.status)})
                        </span>
                      </p>
                    </div>
                  </div>

                  {complaint.description && (
                    <p className="break-words text-sm leading-relaxed text-[#52636A]">
                      {complaint.description}
                    </p>
                  )}

                  <div className="rounded-xl border border-[#123C3A]/8 bg-[#F7F8F3]/80 p-3.5 sm:p-4">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-12 xl:items-end">
                      <div className="min-w-0 space-y-1.5 xl:col-span-4">
                        <label
                          htmlFor={`ward-${complaint._id}`}
                          className="block text-[11px] font-semibold uppercase tracking-[0.08em] text-[#52636A]"
                        >
                          {t.admin.selectWardLabel}
                        </label>
                        <div className="relative flex items-center">
                          <select
                            id={`ward-${complaint._id}`}
                            name={`ward-${complaint._id}`}
                            value={sel.wardId}
                            disabled={isAssigning || activeWards.length === 0}
                            onChange={(e) =>
                              handleWardChange(complaint._id, e.target.value)
                            }
                            className="h-10 w-full truncate appearance-none rounded-xl border border-[#123C3A]/15 bg-white pl-3.5 pr-10 text-sm text-[#123C3A] transition-colors focus-visible:border-[#187C68] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]/20 disabled:cursor-not-allowed disabled:bg-[#F7F8F3] disabled:text-[#52636A]/70"
                          >
                            <option value="">{t.admin.chooseWardOption}</option>
                            {activeWards.map((w) => {
                              const wardOfficers = getActiveOfficersForWard(
                                officers,
                                w._id
                              );
                              return (
                                <option key={w._id} value={w._id}>
                                  {w.code} — {w.name}
                                  {wardOfficers.length === 0
                                    ? ` ${t.admin.noActiveOfficerSuffix}`
                                    : ""}
                                </option>
                              );
                            })}
                          </select>
                          <ChevronDown
                            className="pointer-events-none absolute right-3 h-[18px] w-[18px] shrink-0 text-[#52636A]"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        </div>
                      </div>

                      <div className="min-w-0 space-y-1.5 xl:col-span-4">
                        <label
                          htmlFor={`officer-${complaint._id}`}
                          className="block text-[11px] font-semibold uppercase tracking-[0.08em] text-[#52636A]"
                        >
                          {t.admin.selectOfficerLabel}
                        </label>
                        <div className="relative flex items-center">
                          <select
                            id={`officer-${complaint._id}`}
                            name={`officer-${complaint._id}`}
                            value={sel.officerId}
                            disabled={
                              isAssigning ||
                              !sel.wardId ||
                              matchingOfficers.length === 0
                            }
                            onChange={(e) =>
                              handleOfficerChange(complaint._id, e.target.value)
                            }
                            className="h-10 w-full truncate appearance-none rounded-xl border border-[#123C3A]/15 bg-white pl-3.5 pr-10 text-sm text-[#123C3A] transition-colors focus-visible:border-[#187C68] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]/20 disabled:cursor-not-allowed disabled:bg-[#F7F8F3] disabled:text-[#52636A]/70"
                          >
                            <option value="">
                              {!sel.wardId
                                ? t.admin.selectWardFirstOption
                                : matchingOfficers.length === 0
                                  ? t.admin.noWardOfficerOption
                                  : t.admin.chooseOfficerOption}
                            </option>
                            {matchingOfficers.map((o) => (
                              <option key={o._id} value={o._id}>
                                {o.name} ({o.email})
                              </option>
                            ))}
                          </select>
                          <ChevronDown
                            className="pointer-events-none absolute right-3 h-[18px] w-[18px] shrink-0 text-[#52636A]"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        </div>
                      </div>

                      <div className="min-w-0 space-y-1.5 xl:col-span-2">
                        <label
                          htmlFor={`note-${complaint._id}`}
                          className="block text-[11px] font-semibold uppercase tracking-[0.08em] text-[#52636A]"
                        >
                          {t.admin.noteLabel}
                        </label>
                        <input
                          id={`note-${complaint._id}`}
                          name={`note-${complaint._id}`}
                          type="text"
                          placeholder={t.admin.notePlaceholder}
                          maxLength={500}
                          disabled={isAssigning}
                          value={sel.note}
                          onChange={(e) =>
                            handleNoteChange(complaint._id, e.target.value)
                          }
                          className="h-10 w-full rounded-xl border border-[#123C3A]/15 bg-white px-3.5 text-sm text-[#123C3A] placeholder:text-[#52636A]/65 transition-colors focus-visible:border-[#187C68] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]/20 disabled:cursor-not-allowed disabled:bg-[#F7F8F3]"
                        />
                      </div>

                      <div className="flex items-end xl:col-span-2">
                        <button
                          type="button"
                          disabled={
                            isAssigning ||
                            !sel.wardId ||
                            !sel.officerId ||
                            matchingOfficers.length === 0
                          }
                          onClick={() => void handleAssign(complaint)}
                          className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[#123C3A] px-4 text-xs font-medium text-white shadow-[0_8px_18px_-10px_rgba(18,60,58,0.6)] transition-colors hover:bg-[#187C68] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50"
                        >
                          <UserCheck
                            className="h-[18px] w-[18px] shrink-0"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                          <span>
                            {isAssigning
                              ? t.admin.assigningButton
                              : t.admin.assignButton}
                          </span>
                        </button>
                      </div>
                    </div>

                    {sel.wardId && matchingOfficers.length === 0 && (
                      <p className="mt-2.5 text-xs text-amber-800">
                        {t.admin.noWardOfficerWarning}{" "}
                        <Link
                          href="/admin/officers"
                          className="font-semibold text-[#187C68] underline hover:text-[#123C3A]"
                        >
                          {t.admin.assignOfficerInOfficersLink}
                        </Link>{" "}
                        {t.admin.assignFirstSuffix}
                      </p>
                    )}

                    {rowError && (
                      <p
                        role="alert"
                        className="mt-2.5 flex items-center gap-1.5 text-xs font-medium text-[#991B1B]"
                      >
                        <AlertCircle
                          className="h-[18px] w-[18px] shrink-0"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        <span>{rowError}</span>
                      </p>
                    )}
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
