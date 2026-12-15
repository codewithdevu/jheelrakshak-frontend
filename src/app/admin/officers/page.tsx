"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  MapPin,
  RefreshCw,
  UserPlus,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  filterActiveWards,
  validateOfficerWardAssignment,
} from "@/lib/adminOperations";
import { AdminOfficer, AdminWard, ApiError, adminApi } from "@/lib/api";

export default function AdminOfficersPage() {
  const { refreshAuth } = useAuth();
  const [officers, setOfficers] = useState<AdminOfficer[]>([]);
  const [wards, setWards] = useState<AdminWard[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Create officer state
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [createWardId, setCreateWardId] = useState("");
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Per-officer draft ward selection & saving state
  const [wardDrafts, setWardDrafts] = useState<Record<string, string>>({});
  const [savingOfficerId, setSavingOfficerId] = useState<string | null>(null);

  const activeWards = useMemo(() => filterActiveWards(wards), [wards]);

  const syncDraftsFromOfficers = useCallback((list: AdminOfficer[]) => {
    const next: Record<string, string> = {};
    for (const o of list) {
      next[o._id] = o.assignedWard?._id ?? "";
    }
    setWardDrafts(next);
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [offRes, wardRes] = await Promise.all([
        adminApi.listOfficers(),
        adminApi.listWards(),
      ]);
      setOfficers(offRes.data.officers);
      setWards(wardRes.data.wards);
      syncDraftsFromOfficers(offRes.data.officers);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        void refreshAuth();
        return;
      }
      setLoadError(
        err instanceof Error ? err.message : "Failed to load officers and wards"
      );
    } finally {
      setLoading(false);
    }
  }, [refreshAuth, syncDraftsFromOfficers]);

  useEffect(() => {
    let active = true;
    Promise.all([adminApi.listOfficers(), adminApi.listWards()])
      .then(([offRes, wardRes]) => {
        if (!active) return;
        setOfficers(offRes.data.officers);
        setWards(wardRes.data.wards);
        syncDraftsFromOfficers(offRes.data.officers);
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
            : "Failed to load officers and wards"
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshAuth, syncDraftsFromOfficers]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setActionSuccess(null);
    setActionError(null);

    if (createWardId) {
      const target = activeWards.find((w) => w._id === createWardId);
      if (!target) {
        setFormError("Please select an active ward or leave unassigned.");
        return;
      }
    }

    setCreating(true);
    try {
      await adminApi.createOfficer({
        name,
        email,
        password,
        assignedWard: createWardId || null,
      });
      setName("");
      setEmail("");
      setPassword("");
      setCreateWardId("");
      await loadData();
      setActionSuccess(
        createWardId
          ? "Officer created and assigned to selected ward."
          : "Officer account created successfully."
      );
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        void refreshAuth();
        return;
      }
      setFormError(
        err instanceof Error ? err.message : "Failed to create officer"
      );
    } finally {
      setCreating(false);
    }
  }

  async function handleAssignWard(officer: AdminOfficer) {
    setActionError(null);
    setActionSuccess(null);
    const nextWardId = wardDrafts[officer._id] || null;

    const validation = validateOfficerWardAssignment({
      officer,
      wardId: nextWardId,
      wards,
    });
    if (!validation.valid) {
      setActionError(validation.message);
      return;
    }

    setSavingOfficerId(officer._id);
    try {
      await adminApi.updateOfficer(officer._id, {
        assignedWard: nextWardId,
      });
      await loadData();
      setActionSuccess(
        nextWardId
          ? `Updated ward assignment for ${officer.name}.`
          : `Unassigned ${officer.name} from ward.`
      );
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        void refreshAuth();
        return;
      }
      setActionError(
        err instanceof Error ? err.message : "Failed to update ward assignment"
      );
    } finally {
      setSavingOfficerId(null);
    }
  }

  async function toggleActive(officer: AdminOfficer) {
    setActionError(null);
    setActionSuccess(null);
    setSavingOfficerId(officer._id);
    try {
      await adminApi.updateOfficer(officer._id, {
        isActive: !officer.isActive,
      });
      await loadData();
      setActionSuccess(
        `${officer.name} is now ${!officer.isActive ? "active" : "deactivated"}.`
      );
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        void refreshAuth();
        return;
      }
      setActionError(
        err instanceof Error ? err.message : "Failed to update officer"
      );
    } finally {
      setSavingOfficerId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Officer Management</h1>
          <p className="text-sm text-[#4A635C]">
            Create ward officer accounts, assign active wards, and manage active status.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={loadData} disabled={loading}>
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {actionSuccess && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
          <span>{actionSuccess}</span>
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
          <CardTitle className="flex items-center gap-2 text-base">
            <UserPlus className="h-4 w-4 text-[#237C70]" />
            Create Officer Account
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <Input
              id="officer-name"
              name="name"
              autoComplete="name"
              aria-label="Officer full name"
              placeholder="Full Name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <Input
              id="officer-email"
              name="email"
              type="email"
              autoComplete="email"
              aria-label="Officer email"
              placeholder="Email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Input
              id="officer-password"
              name="password"
              type="password"
              autoComplete="new-password"
              aria-label="Officer temporary password"
              placeholder="Password (min 8)"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <select
              id="officer-create-ward"
              name="assignedWard"
              aria-label="Assign active ward during officer creation"
              value={createWardId}
              onChange={(e) => setCreateWardId(e.target.value)}
              className="h-10 rounded-lg border border-[#D5E0D9] bg-white px-3 text-sm text-[#123D32]"
            >
              <option value="">Unassigned (No Ward)</option>
              {activeWards.map((w) => (
                <option key={w._id} value={w._id}>
                  {w.code} — {w.name}
                </option>
              ))}
            </select>
            <Button type="submit" disabled={creating}>
              {creating ? "Creating..." : "Create Officer"}
            </Button>
          </form>
          {activeWards.length === 0 && !loading && (
            <p className="mt-2 text-xs text-amber-800">
              No active wards are currently available in the database. You can still create an unassigned officer now.
            </p>
          )}
          {formError && (
            <p className="mt-2 text-xs text-[#B91C1C]">{formError}</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Registered Officers</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-[#4A635C]">Loading officers...</p>
          ) : loadError ? (
            <div className="flex flex-col items-start justify-between gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-[#B91C1C] sm:flex-row sm:items-center">
              <span className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {loadError}
              </span>
              <Button variant="outline" size="sm" onClick={loadData}>
                <RefreshCw className="h-4 w-4" />
                Retry
              </Button>
            </div>
          ) : officers.length === 0 ? (
            <p className="text-sm text-[#4A635C]">No officers registered.</p>
          ) : (
            <div className="divide-y divide-[#D5E0D9]">
              {officers.map((o) => {
                const currentWardId = o.assignedWard?._id ?? "";
                const draftWardId = wardDrafts[o._id] ?? currentWardId;
                const currentWardInactive =
                  Boolean(o.assignedWard) &&
                  !activeWards.some((w) => w._id === o.assignedWard?._id);
                const isSaving = savingOfficerId === o._id;
                const hasWardChange = draftWardId !== currentWardId;

                return (
                  <div
                    key={o._id}
                    className="flex flex-col justify-between gap-4 py-4 lg:flex-row lg:items-center"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium">{o.name}</p>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                            o.isActive
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          {o.isActive ? "Active" : "Inactive"}
                        </span>
                      </div>
                      <p className="text-xs text-[#4A635C]">{o.email}</p>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <MapPin className="h-3.5 w-3.5 text-[#237C70]" />
                        <span className="text-[#4A635C]">Assigned Ward:</span>
                        {o.assignedWard ? (
                          <span className="rounded-md bg-[#DCEBE3] px-2 py-0.5 font-medium text-[#123D32]">
                            {o.assignedWard.code} — {o.assignedWard.name}
                            {currentWardInactive ? " (Inactive)" : ""}
                          </span>
                        ) : (
                          <span className="rounded-md bg-amber-50 px-2 py-0.5 font-medium text-amber-800">
                            Unassigned
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        id={`officer-ward-${o._id}`}
                        name={`assignedWard-${o._id}`}
                        aria-label={`Assign ward for ${o.name}`}
                        value={draftWardId}
                        disabled={!o.isActive || isSaving}
                        onChange={(e) =>
                          setWardDrafts((prev) => ({
                            ...prev,
                            [o._id]: e.target.value,
                          }))
                        }
                        className="h-9 min-w-[200px] rounded-lg border border-[#D5E0D9] bg-white px-3 text-sm text-[#123D32] disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                      >
                        {currentWardInactive && o.assignedWard && (
                          <option value={o.assignedWard._id} disabled>
                            {o.assignedWard.code} — {o.assignedWard.name} (Inactive)
                          </option>
                        )}
                        <option value="">
                          {o.isActive
                            ? "Unassigned (No Ward)"
                            : "Activate officer to assign"}
                        </option>
                        {activeWards.map((w) => (
                          <option key={w._id} value={w._id}>
                            {w.code} — {w.name}
                          </option>
                        ))}
                      </select>

                      <Button
                        size="sm"
                        disabled={!o.isActive || isSaving || !hasWardChange}
                        onClick={() => handleAssignWard(o)}
                      >
                        {isSaving ? "Saving..." : "Save Ward"}
                      </Button>

                      <Button
                        variant="outline"
                        size="sm"
                        disabled={isSaving}
                        onClick={() => toggleActive(o)}
                      >
                        {o.isActive ? "Deactivate" : "Activate"}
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
