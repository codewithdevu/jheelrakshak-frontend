"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  MapPin,
  RefreshCw,
  ShieldAlert,
  UserCheck,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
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

const PRIORITY_BADGE_VARIANT: Record<
  Complaint["priority"],
  "danger" | "warning" | "outline"
> = {
  critical: "danger",
  high: "danger",
  medium: "warning",
  low: "outline",
};

export default function AdminManualReviewPage() {
  const { refreshAuth } = useAuth();
  const { locale, t } = useLanguage();
  const { pushToast } = useToast();

  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [wards, setWards] = useState<AdminWard[]>([]);
  const [officers, setOfficers] = useState<AdminOfficer[]>([]);
  const [selections, setSelections] = useState<Record<string, RowSelection>>({});
  const [inFlightIds, setInFlightIds] = useState<Set<string>>(() => new Set());
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});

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
        syncSelections(nextComplaints, nextWards, nextOfficers);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          void refreshAuth();
          return;
        }
        setLoadError(err instanceof Error ? err.message : t.common.unavailable);
      } finally {
        setLoading(false);
      }
    },
    [refreshAuth, syncSelections, t.common.unavailable]
  );

  useEffect(() => {
    let active = true;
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
        syncSelections(nextComplaints, nextWards, nextOfficers);
        setLoadError(null);
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401) {
          void refreshAuth();
          return;
        }
        setLoadError(err instanceof Error ? err.message : t.common.unavailable);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const socket = getSocket();
    const onRefresh = () => {
      void loadQueue(true);
    };
    socket.on("complaint.manual_review_required", onRefresh);
    socket.on("complaint.assigned", onRefresh);

    return () => {
      active = false;
      socket.off("complaint.manual_review_required", onRefresh);
      socket.off("complaint.assigned", onRefresh);
    };
  }, [loadQueue, refreshAuth, syncSelections, t.common.unavailable]);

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
      const message = err instanceof Error ? err.message : t.common.unavailable;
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
      <div className="flex flex-col justify-between gap-4 border-b border-[#DCD8CD] pb-5 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#B85338]">
            {t.nav.adminSubtitle}
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-serif text-2xl font-bold tracking-tight text-[#0F382F] sm:text-3xl">
              {t.admin.manualReviewTitle}
            </h1>
            <Badge variant="gold">
              {loading
                ? "—"
                : `${complaints.length} ${t.admin.pendingCountSuffix}`}
            </Badge>
          </div>
          <p className="text-sm text-[#455F59]">
            {t.admin.manualReviewSubtitle}
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => void loadQueue(false)}
          disabled={loading}
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          {t.admin.refreshQueue}
        </Button>
      </div>

      {successMessage && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-[#1E6F64]/35 bg-[#1E6F64]/10 p-3.5 text-sm text-[#0F382F]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#1E6F64]" />
          <span>{successMessage}</span>
        </div>
      )}

      {loadError && complaints.length > 0 && (
        <div
          role="alert"
          className="flex flex-col items-start justify-between gap-3 rounded-xl border border-[#B85338]/35 bg-[#B85338]/10 p-3.5 text-sm text-[#8F351F] sm:flex-row sm:items-center"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{loadError}</span>
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadQueue(false)}
          >
            {t.common.retry}
          </Button>
        </div>
      )}

      {activeWards.length === 0 && !loading && !loadError && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#B38734]/40 bg-[#B38734]/12 p-4 text-sm text-[#6F5014] sm:flex-row sm:items-center">
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{t.admin.noActiveWardsWarning}</span>
          </div>
          <Link href="/admin/wards" className="shrink-0">
            <Button variant="outline" size="sm">
              {t.admin.manageWards}
            </Button>
          </Link>
        </div>
      )}

      {viewState === "loading" && (
        <Card className="border-[#DCD8CD] bg-[#FFFDF8]">
          <CardContent
            className="space-y-4 p-6"
            aria-label={t.admin.loadingQueue}
          >
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-24 w-full rounded-xl" />
            <Skeleton className="h-16 w-full rounded-xl" />
          </CardContent>
        </Card>
      )}

      {viewState === "error" && (
        <Card className="border-[#DCD8CD] bg-[#FFFDF8]">
          <CardContent
            role="alert"
            className="flex flex-col items-start justify-between gap-3 p-6 sm:flex-row sm:items-center"
          >
            <span className="flex items-center gap-2 text-sm text-[#8F351F]">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{loadError}</span>
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadQueue(false)}
            >
              <RefreshCw className="h-4 w-4" />
              {t.common.retry}
            </Button>
          </CardContent>
        </Card>
      )}

      {viewState === "empty" && (
        <EmptyState
          icon={<ClipboardCheck className="h-7 w-7" />}
          title={t.admin.emptyQueueTitle}
          description={t.admin.emptyQueueDescription}
        />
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

            return (
              <Card
                key={complaint._id}
                className="border-[#DCD8CD] bg-[#FFFDF8]"
              >
                <CardHeader className="border-b border-[#DCD8CD]/70 pb-4">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-[#1E6F64]">
                          {complaint.complaintId}
                        </span>
                        <Badge
                          variant={
                            PRIORITY_BADGE_VARIANT[complaint.priority] ??
                            "outline"
                          }
                        >
                          {translatePriority(locale, complaint.priority)}{" "}
                          {t.admin.prioritySuffix}
                        </Badge>
                        <Badge variant="gold">{assignmentLabel}</Badge>
                        {complaint.isPotentialDuplicate && (
                          <Badge variant="terracotta">
                            {t.admin.potentialDuplicateBadge}
                          </Badge>
                        )}
                        {complaint.isDemoWardFallback && (
                          <Badge variant="outline">
                            {t.admin.demoFallbackBadge}
                          </Badge>
                        )}
                      </div>
                      <CardTitle className="font-serif text-lg text-[#0F382F]">
                        {translateCategory(locale, complaint.category)}
                      </CardTitle>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-[#455F59]">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-[#1E6F64]" />
                        {t.common.submitted}:{" "}
                        {new Date(complaint.createdAt).toLocaleString(
                          dateLocale
                        )}
                      </span>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4 pt-4">
                  <div className="grid gap-4 md:grid-cols-3">
                    <div className="space-y-1 rounded-xl border border-[#DCD8CD] bg-[#F6F4EE]/75 p-3.5 text-xs">
                      <p className="font-semibold uppercase tracking-wider text-[#455F59]">
                        {t.admin.locationLabel}
                      </p>
                      <p className="flex items-center gap-1.5 font-mono text-sm font-medium text-[#0F382F]">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-[#1E6F64]" />
                        {coordsText}
                      </p>
                      {complaint.wardName && (
                        <p className="text-[#455F59]">
                          {t.admin.matchedZonePrefix} {complaint.wardName}{" "}
                          {complaint.wardCode ? `(${complaint.wardCode})` : ""}
                        </p>
                      )}
                    </div>

                    <div className="space-y-1 rounded-xl border border-[#B38734]/35 bg-[#B38734]/10 p-3.5 text-xs md:col-span-2">
                      <p className="flex items-center gap-1.5 font-semibold uppercase tracking-wider text-[#6F5014]">
                        <ShieldAlert className="h-3.5 w-3.5" />
                        {t.admin.reasonLabel}
                      </p>
                      <p className="text-sm text-[#0F382F]">
                        {complaint.manualReviewReason ||
                          t.admin.defaultReviewReason}
                      </p>
                      <p className="text-[#455F59]">
                        {t.admin.currentStatusLabel}{" "}
                        <span className="font-semibold text-[#0F382F]">
                          {assignmentLabel} (
                          {translateStatus(locale, complaint.status)})
                        </span>
                      </p>
                    </div>
                  </div>

                  {complaint.description && (
                    <p className="text-sm leading-relaxed text-[#455F59]">
                      {complaint.description}
                    </p>
                  )}

                  <div className="rounded-xl border border-[#DCD8CD] bg-[#EEEAE0]/45 p-4">
                    <div className="grid gap-3 md:grid-cols-12 md:items-end">
                      <div className="space-y-1.5 md:col-span-4">
                        <label
                          htmlFor={`ward-${complaint._id}`}
                          className="block text-xs font-semibold uppercase tracking-wider text-[#455F59]"
                        >
                          {t.admin.selectWardLabel}
                        </label>
                        <select
                          id={`ward-${complaint._id}`}
                          name={`ward-${complaint._id}`}
                          value={sel.wardId}
                          disabled={isAssigning || activeWards.length === 0}
                          onChange={(e) =>
                            handleWardChange(complaint._id, e.target.value)
                          }
                          className="h-10 w-full rounded-xl border border-[#DCD8CD] bg-[#FFFDF8] px-3 text-sm text-[#0F382F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E6F64] disabled:bg-[#EEEAE0]"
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
                      </div>

                      <div className="space-y-1.5 md:col-span-4">
                        <label
                          htmlFor={`officer-${complaint._id}`}
                          className="block text-xs font-semibold uppercase tracking-wider text-[#455F59]"
                        >
                          {t.admin.selectOfficerLabel}
                        </label>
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
                          className="h-10 w-full rounded-xl border border-[#DCD8CD] bg-[#FFFDF8] px-3 text-sm text-[#0F382F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E6F64] disabled:bg-[#EEEAE0]"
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
                      </div>

                      <div className="space-y-1.5 md:col-span-2">
                        <label
                          htmlFor={`note-${complaint._id}`}
                          className="block text-xs font-semibold uppercase tracking-wider text-[#455F59]"
                        >
                          {t.admin.noteLabel}
                        </label>
                        <Input
                          id={`note-${complaint._id}`}
                          name={`note-${complaint._id}`}
                          placeholder={t.admin.notePlaceholder}
                          maxLength={500}
                          disabled={isAssigning}
                          value={sel.note}
                          onChange={(e) =>
                            handleNoteChange(complaint._id, e.target.value)
                          }
                        />
                      </div>

                      <div className="md:col-span-2">
                        <Button
                          variant="terracotta"
                          className="w-full"
                          disabled={
                            isAssigning ||
                            !sel.wardId ||
                            !sel.officerId ||
                            matchingOfficers.length === 0
                          }
                          onClick={() => void handleAssign(complaint)}
                        >
                          <UserCheck className="h-4 w-4" />
                          {isAssigning
                            ? t.admin.assigningButton
                            : t.admin.assignButton}
                        </Button>
                      </div>
                    </div>

                    {sel.wardId && matchingOfficers.length === 0 && (
                      <p className="mt-2.5 text-xs text-[#6F5014]">
                        {t.admin.noWardOfficerWarning}{" "}
                        <Link
                          href="/admin/officers"
                          className="font-semibold underline hover:text-[#0F382F]"
                        >
                          {t.admin.assignOfficerInOfficersLink}
                        </Link>{" "}
                        {t.admin.assignFirstSuffix}
                      </p>
                    )}

                    {rowError && (
                      <p
                        role="alert"
                        className="mt-2.5 flex items-center gap-1.5 text-xs font-medium text-[#8F351F]"
                      >
                        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                        <span>{rowError}</span>
                      </p>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
