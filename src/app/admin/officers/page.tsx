"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  MapPin,
  RefreshCw,
  UserPlus,
  Users,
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
import { filterActiveWards } from "@/lib/adminOperations";
import { AdminOfficer, AdminWard, ApiError, adminApi } from "@/lib/api";
import { validateOfficerWardAssignmentLocalized } from "@/lib/i18n/adminHelpers";

export default function AdminOfficersPage() {
  const { refreshAuth } = useAuth();
  const { locale, t } = useLanguage();
  const { pushToast } = useToast();

  const [officers, setOfficers] = useState<AdminOfficer[]>([]);
  const [wards, setWards] = useState<AdminWard[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [createWardId, setCreateWardId] = useState("");
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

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
      setLoadError(err instanceof Error ? err.message : t.common.unavailable);
    } finally {
      setLoading(false);
    }
  }, [refreshAuth, syncDraftsFromOfficers, t.common.unavailable]);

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
        setLoadError(err instanceof Error ? err.message : t.common.unavailable);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshAuth, syncDraftsFromOfficers, t.common.unavailable]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setActionSuccess(null);
    setActionError(null);

    if (createWardId) {
      const target = activeWards.find((w) => w._id === createWardId);
      if (!target) {
        setFormError(t.admin.errSelectActiveWardOrUnassigned);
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
      const msg = createWardId
        ? t.admin.officerCreatedAssignedSuccess
        : t.admin.officerCreatedSuccess;
      setActionSuccess(msg);
      pushToast({ title: msg, tone: "success" });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        void refreshAuth();
        return;
      }
      setFormError(err instanceof Error ? err.message : t.common.unavailable);
    } finally {
      setCreating(false);
    }
  }

  async function handleAssignWard(officer: AdminOfficer) {
    setActionError(null);
    setActionSuccess(null);
    const nextWardId = wardDrafts[officer._id] || null;

    const validation = validateOfficerWardAssignmentLocalized(
      {
        officer,
        wardId: nextWardId,
        wards,
      },
      locale
    );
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
      const msg = (
        nextWardId
          ? t.admin.officerWardUpdatedSuccess
          : t.admin.officerWardUnassignedSuccess
      ).replace("{officer}", officer.name);
      setActionSuccess(msg);
      pushToast({ title: msg, tone: "success" });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        void refreshAuth();
        return;
      }
      setActionError(err instanceof Error ? err.message : t.common.unavailable);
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
      const msg = t.admin.officerStatusChangedSuccess
        .replace("{officer}", officer.name)
        .replace(
          "{status}",
          !officer.isActive ? t.admin.activeBadge : t.admin.inactiveBadge
        );
      setActionSuccess(msg);
      pushToast({ title: msg, tone: "info" });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        void refreshAuth();
        return;
      }
      setActionError(err instanceof Error ? err.message : t.common.unavailable);
    } finally {
      setSavingOfficerId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[#DCD8CD] pb-5 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#B85338]">
            {t.nav.adminSubtitle}
          </p>
          <h1 className="font-serif text-2xl font-bold tracking-tight text-[#0F382F] sm:text-3xl">
            {t.admin.officersTitle}
          </h1>
          <p className="text-sm text-[#455F59]">{t.admin.officersSubtitle}</p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={loadData}
          disabled={loading}
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          {t.common.refresh}
        </Button>
      </div>

      {actionSuccess && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-[#1E6F64]/35 bg-[#1E6F64]/10 p-3.5 text-sm text-[#0F382F]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#1E6F64]" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-[#B85338]/35 bg-[#B85338]/10 p-3.5 text-sm text-[#8F351F]"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      <Card className="border-[#DCD8CD] bg-[#FFFDF8]">
        <CardHeader className="border-b border-[#DCD8CD]/70 pb-4">
          <CardTitle className="flex items-center gap-2 text-base text-[#0F382F]">
            <UserPlus className="h-4 w-4 text-[#1E6F64]" />
            {t.admin.createOfficerTitle}
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-5">
          <form
            onSubmit={handleCreate}
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
          >
            <Input
              id="officer-name"
              name="name"
              autoComplete="name"
              aria-label={t.admin.officerNameLabel}
              placeholder={t.admin.officerNamePlaceholder}
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <Input
              id="officer-email"
              name="email"
              type="email"
              autoComplete="email"
              aria-label={t.admin.officerEmailLabel}
              placeholder={t.admin.officerEmailPlaceholder}
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Input
              id="officer-password"
              name="password"
              type="password"
              autoComplete="new-password"
              aria-label={t.admin.officerPasswordLabel}
              placeholder={t.admin.officerPasswordPlaceholder}
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <select
              id="officer-create-ward"
              name="assignedWard"
              aria-label={t.admin.officerCreateWardLabel}
              value={createWardId}
              onChange={(e) => setCreateWardId(e.target.value)}
              className="h-10 rounded-xl border border-[#DCD8CD] bg-[#FFFDF8] px-3 text-sm text-[#0F382F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E6F64]"
            >
              <option value="">{t.admin.unassignedNoWardOption}</option>
              {activeWards.map((w) => (
                <option key={w._id} value={w._id}>
                  {w.code} — {w.name}
                </option>
              ))}
            </select>
            <Button type="submit" variant="terracotta" disabled={creating}>
              {creating
                ? t.admin.creatingOfficerButton
                : t.admin.createOfficerButton}
            </Button>
          </form>

          {activeWards.length === 0 && !loading && (
            <p className="mt-2.5 text-xs text-[#6F5014]">
              {t.admin.noActiveWardsForCreateNote}
            </p>
          )}
          {formError && (
            <p role="alert" className="mt-2.5 text-xs font-medium text-[#8F351F]">
              {formError}
            </p>
          )}
        </CardContent>
      </Card>

      <Card className="border-[#DCD8CD] bg-[#FFFDF8]">
        <CardHeader className="border-b border-[#DCD8CD]/70 pb-4">
          <CardTitle className="text-base text-[#0F382F]">
            {t.admin.registeredOfficersTitle}
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          {loading ? (
            <div className="space-y-3" aria-label={t.admin.loadingOfficers}>
              <Skeleton className="h-20 w-full rounded-xl" />
              <Skeleton className="h-20 w-full rounded-xl" />
            </div>
          ) : loadError ? (
            <div
              role="alert"
              className="flex flex-col items-start justify-between gap-3 rounded-xl border border-[#B85338]/35 bg-[#B85338]/10 p-4 text-sm text-[#8F351F] sm:flex-row sm:items-center"
            >
              <span className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{loadError}</span>
              </span>
              <Button variant="outline" size="sm" onClick={loadData}>
                <RefreshCw className="h-4 w-4" />
                {t.common.retry}
              </Button>
            </div>
          ) : officers.length === 0 ? (
            <EmptyState
              icon={<Users className="h-6 w-6" />}
              title={t.admin.noOfficersRegistered}
            />
          ) : (
            <div className="divide-y divide-[#DCD8CD]">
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
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-[#0F382F]">{o.name}</p>
                        <Badge variant={o.isActive ? "success" : "outline"}>
                          {o.isActive
                            ? t.admin.activeBadge
                            : t.admin.inactiveBadge}
                        </Badge>
                      </div>
                      <p className="text-xs text-[#455F59]">{o.email}</p>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <MapPin className="h-3.5 w-3.5 text-[#1E6F64]" />
                        <span className="text-[#455F59]">
                          {t.admin.assignedWardLabel}
                        </span>
                        {o.assignedWard ? (
                          <Badge variant="secondary">
                            {o.assignedWard.code} — {o.assignedWard.name}
                            {currentWardInactive
                              ? ` (${t.admin.inactiveBadge})`
                              : ""}
                          </Badge>
                        ) : (
                          <Badge variant="gold">{t.admin.unassignedLabel}</Badge>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        id={`officer-ward-${o._id}`}
                        name={`assignedWard-${o._id}`}
                        aria-label={`${t.admin.saveWardButton}: ${o.name}`}
                        value={draftWardId}
                        disabled={!o.isActive || isSaving}
                        onChange={(e) =>
                          setWardDrafts((prev) => ({
                            ...prev,
                            [o._id]: e.target.value,
                          }))
                        }
                        className="h-9 min-w-[200px] max-w-full rounded-xl border border-[#DCD8CD] bg-[#FFFDF8] px-3 text-sm text-[#0F382F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E6F64] disabled:cursor-not-allowed disabled:bg-[#EEEAE0] disabled:text-[#6A7E78]"
                      >
                        {currentWardInactive && o.assignedWard && (
                          <option value={o.assignedWard._id} disabled>
                            {o.assignedWard.code} — {o.assignedWard.name} (
                            {t.admin.inactiveBadge})
                          </option>
                        )}
                        <option value="">
                          {o.isActive
                            ? t.admin.unassignedNoWardOption
                            : t.admin.activateOfficerOption}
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
                        {isSaving
                          ? t.admin.savingButton
                          : t.admin.saveWardButton}
                      </Button>

                      <Button
                        variant="outline"
                        size="sm"
                        disabled={isSaving}
                        onClick={() => toggleActive(o)}
                      >
                        {o.isActive
                          ? t.admin.deactivateButton
                          : t.admin.activateButton}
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
