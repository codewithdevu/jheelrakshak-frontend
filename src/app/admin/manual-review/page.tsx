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
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  filterActiveWards,
  formatAssignmentStatusLabel,
  formatComplaintCoordinates,
  getActiveOfficersForWard,
  getInitialManualSelection,
  resolveManualReviewViewState,
  validateManualAssignmentInput,
} from "@/lib/adminOperations";
import { AdminOfficer, AdminWard, ApiError, adminApi } from "@/lib/api";
import { getSocket } from "@/lib/socket";
import { Complaint } from "@/types/complaint";

interface RowSelection {
  wardId: string;
  officerId: string;
  note: string;
}

const PRIORITY_BADGE_CLASSES: Record<Complaint["priority"], string> = {
  critical: "bg-red-100 text-red-900 border border-red-200",
  high: "bg-red-50 text-[#B91C1C] border border-red-200",
  medium: "bg-amber-50 text-amber-800 border border-amber-200",
  low: "bg-slate-100 text-slate-700 border border-slate-200",
};

export default function AdminManualReviewPage() {
  const { refreshAuth } = useAuth();
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [wards, setWards] = useState<AdminWard[]>([]);
  const [officers, setOfficers] = useState<AdminOfficer[]>([]);
  const [selections, setSelections] = useState<Record<string, RowSelection>>({});
  const [inFlightIds, setInFlightIds] = useState<Set<string>>(() => new Set());
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});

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
        setLoadError(
          err instanceof Error
            ? err.message
            : "Failed to load manual review queue"
        );
      } finally {
        setLoading(false);
      }
    },
    [refreshAuth, syncSelections]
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
        setLoadError(
          err instanceof Error
            ? err.message
            : "Failed to load manual review queue"
        );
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

    const validation = validateManualAssignmentInput({
      complaint,
      wardId: sel.wardId,
      officerId: sel.officerId,
      wards,
      officers,
      inFlightIds,
    });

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
      setSuccessMessage(
        `${res.data.complaint.complaintId} assigned to ${
          assignedOfficer?.name ?? "selected officer"
        } (${assignedWard?.name ?? "selected ward"}). Citizen and officer notifications sent.`
      );
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        void refreshAuth();
        return;
      }
      const message =
        err instanceof Error ? err.message : "Failed to assign complaint";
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
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight">
              Manual Review Queue
            </h1>
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
              {loading ? "—" : `${complaints.length} Pending`}
            </span>
          </div>
          <p className="text-sm text-[#4A635C]">
            Assign unrouted or flagged complaints to an active Ward and its assigned active Officer.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => void loadQueue(false)}
          disabled={loading}
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Refresh Queue
        </Button>
      </div>

      {successMessage && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-900"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
          <span>{successMessage}</span>
        </div>
      )}

      {loadError && complaints.length > 0 && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-[#B91C1C]">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {loadError}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadQueue(false)}
          >
            Retry
          </Button>
        </div>
      )}

      {activeWards.length === 0 && !loading && !loadError && (
        <div className="flex flex-col justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              No active wards are configured. Activate a ward and assign an active officer before routing complaints.
            </span>
          </div>
          <Link href="/admin/wards">
            <Button variant="outline" size="sm">
              Manage Wards
            </Button>
          </Link>
        </div>
      )}

      {viewState === "loading" && (
        <Card>
          <CardContent className="p-6 text-sm text-[#4A635C]">
            Loading manual review queue, active wards, and officers...
          </CardContent>
        </Card>
      )}

      {viewState === "error" && (
        <Card>
          <CardContent className="flex flex-col items-start justify-between gap-3 p-6 sm:flex-row sm:items-center">
            <span className="flex items-center gap-2 text-sm text-[#B91C1C]">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {loadError}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadQueue(false)}
            >
              <RefreshCw className="h-4 w-4" />
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      {viewState === "empty" && (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-2 py-12 text-center">
            <ClipboardCheck className="h-10 w-10 text-[#237C70]" />
            <h2 className="text-base font-semibold">
              No Complaints Awaiting Manual Review
            </h2>
            <p className="max-w-md text-sm text-[#4A635C]">
              All reported lake protection grievances are currently assigned to active ward officers.
            </p>
          </CardContent>
        </Card>
      )}

      {viewState === "ready" && (
        <div className="space-y-4">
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
            const assignmentLabel = formatAssignmentStatusLabel(
              complaint.assignmentStatus
            );
            const coordsText = formatComplaintCoordinates(complaint.location);

            return (
              <Card key={complaint._id}>
                <CardHeader className="border-b border-[#D5E0D9]/70 pb-4">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-[#237C70]">
                          {complaint.complaintId}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                            PRIORITY_BADGE_CLASSES[complaint.priority]
                          }`}
                        >
                          {complaint.priority} priority
                        </span>
                        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
                          {assignmentLabel}
                        </span>
                        {complaint.isDemoWardFallback && (
                          <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold uppercase text-amber-800">
                            Demo Fallback
                          </span>
                        )}
                      </div>
                      <CardTitle className="text-lg">
                        {complaint.category}
                      </CardTitle>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-[#4A635C]">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-[#237C70]" />
                        Submitted:{" "}
                        {new Date(complaint.createdAt).toLocaleString()}
                      </span>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4 pt-4">
                  <div className="grid gap-4 md:grid-cols-3">
                    <div className="space-y-1 rounded-lg border border-[#D5E0D9] bg-[#F4F5EF]/60 p-3 text-xs">
                      <p className="font-semibold uppercase tracking-wider text-[#4A635C]">
                        Location
                      </p>
                      <p className="flex items-center gap-1.5 font-mono text-sm font-medium text-[#123D32]">
                        <MapPin className="h-3.5 w-3.5 text-[#237C70]" />
                        {coordsText}
                      </p>
                      {complaint.wardName && (
                        <p className="text-[#4A635C]">
                          Matched Zone: {complaint.wardName}{" "}
                          {complaint.wardCode ? `(${complaint.wardCode})` : ""}
                        </p>
                      )}
                    </div>

                    <div className="space-y-1 rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs md:col-span-2">
                      <p className="flex items-center gap-1.5 font-semibold uppercase tracking-wider text-amber-900">
                        <ShieldAlert className="h-3.5 w-3.5" />
                        Manual Review Reason
                      </p>
                      <p className="text-sm text-amber-950">
                        {complaint.manualReviewReason ||
                          "Requires administrative ward and officer assignment."}
                      </p>
                      <p className="text-[#4A635C]">
                        Current Status:{" "}
                        <span className="font-medium text-[#123D32]">
                          {assignmentLabel} ({complaint.status})
                        </span>
                      </p>
                    </div>
                  </div>

                  {complaint.description && (
                    <p className="text-sm text-[#4A635C]">
                      {complaint.description}
                    </p>
                  )}

                  <div className="rounded-xl border border-[#D5E0D9] bg-[#F4F5EF]/40 p-4">
                    <div className="grid gap-3 md:grid-cols-12 md:items-end">
                      <div className="space-y-1 md:col-span-4">
                        <label
                          htmlFor={`ward-${complaint._id}`}
                          className="text-xs font-semibold uppercase tracking-wider text-[#4A635C]"
                        >
                          1. Select Active Ward
                        </label>
                        <select
                          id={`ward-${complaint._id}`}
                          name={`ward-${complaint._id}`}
                          value={sel.wardId}
                          disabled={isAssigning || activeWards.length === 0}
                          onChange={(e) =>
                            handleWardChange(complaint._id, e.target.value)
                          }
                          className="h-10 w-full rounded-lg border border-[#D5E0D9] bg-white px-3 text-sm text-[#123D32] disabled:bg-slate-100"
                        >
                          <option value="">Choose an active ward...</option>
                          {activeWards.map((w) => {
                            const wardOfficers = getActiveOfficersForWard(
                              officers,
                              w._id
                            );
                            return (
                              <option key={w._id} value={w._id}>
                                {w.code} — {w.name}
                                {wardOfficers.length === 0
                                  ? " (No active officer)"
                                  : ""}
                              </option>
                            );
                          })}
                        </select>
                      </div>

                      <div className="space-y-1 md:col-span-4">
                        <label
                          htmlFor={`officer-${complaint._id}`}
                          className="text-xs font-semibold uppercase tracking-wider text-[#4A635C]"
                        >
                          2. Select Ward Officer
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
                          className="h-10 w-full rounded-lg border border-[#D5E0D9] bg-white px-3 text-sm text-[#123D32] disabled:bg-slate-100"
                        >
                          <option value="">
                            {!sel.wardId
                              ? "Select a ward first..."
                              : matchingOfficers.length === 0
                                ? "No active officer assigned to ward"
                                : "Choose an active officer..."}
                          </option>
                          {matchingOfficers.map((o) => (
                            <option key={o._id} value={o._id}>
                              {o.name} ({o.email})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1 md:col-span-2">
                        <label
                          htmlFor={`note-${complaint._id}`}
                          className="text-xs font-semibold uppercase tracking-wider text-[#4A635C]"
                        >
                          Note (Optional)
                        </label>
                        <Input
                          id={`note-${complaint._id}`}
                          name={`note-${complaint._id}`}
                          placeholder="Assignment note"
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
                          {isAssigning ? "Assigning..." : "Assign"}
                        </Button>
                      </div>
                    </div>

                    {sel.wardId && matchingOfficers.length === 0 && (
                      <p className="mt-2.5 text-xs text-amber-800">
                        This active ward currently has no active officer assigned.{" "}
                        <Link
                          href="/admin/officers"
                          className="font-semibold underline hover:text-[#123D32]"
                        >
                          Assign an active officer in Officers
                        </Link>{" "}
                        first.
                      </p>
                    )}

                    {rowError && (
                      <p
                        role="alert"
                        className="mt-2.5 flex items-center gap-1.5 text-xs font-medium text-[#B91C1C]"
                      >
                        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                        {rowError}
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
