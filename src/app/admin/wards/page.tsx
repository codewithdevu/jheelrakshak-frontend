"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, RefreshCw, Users } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { filterActiveOfficers } from "@/lib/adminOperations";
import { AdminOfficer, AdminWard, ApiError, adminApi } from "@/lib/api";

export default function AdminWardsPage() {
  const { refreshAuth } = useAuth();
  const [wards, setWards] = useState<AdminWard[]>([]);
  const [officers, setOfficers] = useState<AdminOfficer[]>([]);
  const [officerDrafts, setOfficerDrafts] = useState<Record<string, string>>({});
  const [savingWardId, setSavingWardId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const activeOfficers = useMemo(() => filterActiveOfficers(officers), [officers]);

  const syncDrafts = useCallback((list: AdminWard[]) => {
    const next: Record<string, string> = {};
    for (const w of list) {
      next[w._id] = w.assignedOfficer?._id ?? "";
    }
    setOfficerDrafts(next);
  }, []);

  const loadWardsAndOfficers = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [wardRes, offRes] = await Promise.all([
        adminApi.listWards(),
        adminApi.listOfficers(),
      ]);
      setWards(wardRes.data.wards);
      setOfficers(offRes.data.officers);
      syncDrafts(wardRes.data.wards);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        void refreshAuth();
        return;
      }
      setLoadError(
        err instanceof Error ? err.message : "Failed to load wards and officers"
      );
    } finally {
      setLoading(false);
    }
  }, [refreshAuth, syncDrafts]);

  useEffect(() => {
    let active = true;
    Promise.all([adminApi.listWards(), adminApi.listOfficers()])
      .then(([wardRes, offRes]) => {
        if (!active) return;
        setWards(wardRes.data.wards);
        setOfficers(offRes.data.officers);
        syncDrafts(wardRes.data.wards);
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
            : "Failed to load wards and officers"
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshAuth, syncDrafts]);

  async function handleAssignOfficer(ward: AdminWard) {
    setActionError(null);
    setSuccess(null);
    if (!ward.isActive) {
      setActionError("Cannot assign an officer to an inactive ward.");
      return;
    }
    const nextOfficerId = officerDrafts[ward._id] || null;
    if (
      nextOfficerId &&
      !activeOfficers.some((o) => o._id === nextOfficerId)
    ) {
      setActionError("Selected officer is missing or inactive.");
      return;
    }

    setSavingWardId(ward._id);
    try {
      await adminApi.updateWard(ward._id, {
        assignedOfficer: nextOfficerId,
      });
      await loadWardsAndOfficers();
      setSuccess(
        nextOfficerId
          ? `Updated assigned officer for ${ward.name}.`
          : `Unassigned officer from ${ward.name}.`
      );
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        void refreshAuth();
        return;
      }
      setActionError(
        err instanceof Error ? err.message : "Failed to assign officer to ward"
      );
    } finally {
      setSavingWardId(null);
    }
  }

  async function toggleActive(ward: AdminWard) {
    setActionError(null);
    setSuccess(null);
    setSavingWardId(ward._id);
    try {
      await adminApi.updateWard(ward._id, {
        isActive: !ward.isActive,
      });
      await loadWardsAndOfficers();
      setSuccess(
        `${ward.name} is now ${!ward.isActive ? "active" : "deactivated"}.`
      );
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        void refreshAuth();
        return;
      }
      setActionError(
        err instanceof Error ? err.message : "Failed to update ward"
      );
    } finally {
      setSavingWardId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Ward Management</h1>
          <p className="text-sm text-[#4A635C]">
            Manage municipal ward polygons, active status, and assigned ward officers.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={loadWardsAndOfficers}
          disabled={loading}
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {success && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
          <span>{success}</span>
        </div>
      )}

      {actionError && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-[#B91C1C]">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Configured Wards</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-[#4A635C]">Loading wards...</p>
          ) : loadError ? (
            <div className="flex flex-col items-start justify-between gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-[#B91C1C] sm:flex-row sm:items-center">
              <span className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {loadError}
              </span>
              <Button variant="outline" size="sm" onClick={loadWardsAndOfficers}>
                <RefreshCw className="h-4 w-4" />
                Retry
              </Button>
            </div>
          ) : wards.length === 0 ? (
            <p className="text-sm text-[#4A635C]">
              No wards seeded in database yet. Illustrative demo polygons are active as fallback.
            </p>
          ) : (
            <div className="divide-y divide-[#D5E0D9]">
              {wards.map((w) => {
                const currentOfficerId = w.assignedOfficer?._id ?? "";
                const draftOfficerId =
                  officerDrafts[w._id] ?? currentOfficerId;
                const currentOfficerInactive =
                  Boolean(w.assignedOfficer) &&
                  (w.assignedOfficer?.isActive === false ||
                    !activeOfficers.some((o) => o._id === w.assignedOfficer?._id));
                const isSaving = savingWardId === w._id;
                const hasChange = draftOfficerId !== currentOfficerId;

                return (
                  <div
                    key={w._id}
                    className="flex flex-col justify-between gap-4 py-4 lg:flex-row lg:items-center"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-[#237C70]">
                          {w.code}
                        </span>
                        <span className="font-medium">{w.name}</span>
                        <span className="rounded-full bg-[#DCEBE3] px-2 py-0.5 text-[10px] font-semibold uppercase">
                          {w.isDemo ? "Demo Boundary" : "Official"}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                            w.isActive
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          {w.isActive ? "Active" : "Inactive"}
                        </span>
                      </div>
                      <p className="flex items-center gap-1.5 text-xs text-[#4A635C]">
                        <Users className="h-3.5 w-3.5 text-[#237C70]" />
                        <span>
                          Assigned Officer:{" "}
                          <strong className="text-[#123D32]">
                            {w.assignedOfficer?.name || "Unassigned"}
                          </strong>
                          {currentOfficerInactive ? " (Inactive)" : ""}
                        </span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        id={`ward-officer-${w._id}`}
                        name={`assignedOfficer-${w._id}`}
                        aria-label={`Assign active officer for ${w.name}`}
                        value={draftOfficerId}
                        disabled={!w.isActive || isSaving}
                        onChange={(e) =>
                          setOfficerDrafts((prev) => ({
                            ...prev,
                            [w._id]: e.target.value,
                          }))
                        }
                        className="h-9 min-w-[200px] rounded-lg border border-[#D5E0D9] bg-white px-3 text-sm text-[#123D32] disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                      >
                        {currentOfficerInactive && w.assignedOfficer && (
                          <option value={w.assignedOfficer._id} disabled>
                            {w.assignedOfficer.name} (Inactive)
                          </option>
                        )}
                        <option value="">
                          {w.isActive
                            ? "Unassigned (No Officer)"
                            : "Activate ward to assign"}
                        </option>
                        {activeOfficers.map((o) => (
                          <option key={o._id} value={o._id}>
                            {o.name} ({o.email})
                          </option>
                        ))}
                      </select>

                      <Button
                        size="sm"
                        disabled={!w.isActive || isSaving || !hasChange}
                        onClick={() => handleAssignOfficer(w)}
                      >
                        {isSaving ? "Saving..." : "Assign Officer"}
                      </Button>

                      <Button
                        variant="outline"
                        size="sm"
                        disabled={isSaving}
                        onClick={() => toggleActive(w)}
                      >
                        {w.isActive ? "Deactivate" : "Activate"}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
