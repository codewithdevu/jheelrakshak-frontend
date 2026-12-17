"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  MapPin,
  RefreshCw,
  Users,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { filterActiveOfficers } from "@/lib/adminOperations";
import { AdminOfficer, AdminWard, ApiError, adminApi } from "@/lib/api";

export default function AdminWardsPage() {
  const { refreshAuth } = useAuth();
  const { t } = useLanguage();
  const { pushToast } = useToast();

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
      setLoadError(err instanceof Error ? err.message : t.common.unavailable);
    } finally {
      setLoading(false);
    }
  }, [refreshAuth, syncDrafts, t.common.unavailable]);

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
        setLoadError(err instanceof Error ? err.message : t.common.unavailable);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshAuth, syncDrafts, t.common.unavailable]);

  async function handleAssignOfficer(ward: AdminWard) {
    setActionError(null);
    setSuccess(null);
    if (!ward.isActive) {
      setActionError(t.admin.errInactiveWardAssign);
      return;
    }
    const nextOfficerId = officerDrafts[ward._id] || null;
    if (
      nextOfficerId &&
      !activeOfficers.some((o) => o._id === nextOfficerId)
    ) {
      setActionError(t.admin.errOfficerMissingInactive);
      return;
    }

    setSavingWardId(ward._id);
    try {
      await adminApi.updateWard(ward._id, {
        assignedOfficer: nextOfficerId,
      });
      await loadWardsAndOfficers();
      const msg = (
        nextOfficerId
          ? t.admin.updatedWardOfficerSuccess
          : t.admin.unassignedWardOfficerSuccess
      ).replace("{ward}", ward.name);
      setSuccess(msg);
      pushToast({ title: msg, tone: "success" });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        void refreshAuth();
        return;
      }
      setActionError(err instanceof Error ? err.message : t.common.unavailable);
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
      const msg = t.admin.wardStatusChangedSuccess
        .replace("{ward}", ward.name)
        .replace(
          "{status}",
          !ward.isActive ? t.admin.activeBadge : t.admin.inactiveBadge
        );
      setSuccess(msg);
      pushToast({ title: msg, tone: "info" });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        void refreshAuth();
        return;
      }
      setActionError(err instanceof Error ? err.message : t.common.unavailable);
    } finally {
      setSavingWardId(null);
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
            {t.admin.wardsTitle}
          </h1>
          <p className="text-sm text-[#455F59]">{t.admin.wardsSubtitle}</p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={loadWardsAndOfficers}
          disabled={loading}
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          {t.common.refresh}
        </Button>
      </div>

      {success && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-[#1E6F64]/35 bg-[#1E6F64]/10 p-3.5 text-sm text-[#0F382F]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#1E6F64]" />
          <span>{success}</span>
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
          <CardTitle className="text-base text-[#0F382F]">
            {t.admin.configuredWardsTitle}
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          {loading ? (
            <div className="space-y-3" aria-label={t.admin.loadingWards}>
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
              <Button variant="outline" size="sm" onClick={loadWardsAndOfficers}>
                <RefreshCw className="h-4 w-4" />
                {t.common.retry}
              </Button>
            </div>
          ) : wards.length === 0 ? (
            <EmptyState
              icon={<MapPin className="h-6 w-6" />}
              title={t.admin.noWardsSeeded}
            />
          ) : (
            <div className="divide-y divide-[#DCD8CD]">
              {wards.map((w) => {
                const currentOfficerId = w.assignedOfficer?._id ?? "";
                const draftOfficerId = officerDrafts[w._id] ?? currentOfficerId;
                const currentOfficerInactive =
                  Boolean(w.assignedOfficer) &&
                  (w.assignedOfficer?.isActive === false ||
                    !activeOfficers.some(
                      (o) => o._id === w.assignedOfficer?._id
                    ));
                const isSaving = savingWardId === w._id;
                const hasChange = draftOfficerId !== currentOfficerId;

                return (
                  <div
                    key={w._id}
                    className="flex flex-col justify-between gap-4 py-4 lg:flex-row lg:items-center"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-[#1E6F64]">
                          {w.code}
                        </span>
                        <span className="font-semibold text-[#0F382F]">
                          {w.name}
                        </span>
                        <Badge variant={w.isDemo ? "gold" : "secondary"}>
                          {w.isDemo
                            ? t.admin.demoBoundaryBadge
                            : t.admin.officialBadge}
                        </Badge>
                        <Badge variant={w.isActive ? "success" : "outline"}>
                          {w.isActive
                            ? t.admin.activeBadge
                            : t.admin.inactiveBadge}
                        </Badge>
                      </div>
                      <p className="flex flex-wrap items-center gap-1.5 text-xs text-[#455F59]">
                        <Users className="h-3.5 w-3.5 text-[#1E6F64]" />
                        <span>
                          {t.admin.assignedOfficerLabel}{" "}
                          <strong className="text-[#0F382F]">
                            {w.assignedOfficer?.name || t.admin.unassignedLabel}
                          </strong>
                          {currentOfficerInactive
                            ? ` (${t.admin.inactiveBadge})`
                            : ""}
                        </span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        id={`ward-officer-${w._id}`}
                        name={`assignedOfficer-${w._id}`}
                        aria-label={`${t.admin.assignOfficerButton}: ${w.name}`}
                        value={draftOfficerId}
                        disabled={!w.isActive || isSaving}
                        onChange={(e) =>
                          setOfficerDrafts((prev) => ({
                            ...prev,
                            [w._id]: e.target.value,
                          }))
                        }
                        className="h-9 min-w-[200px] max-w-full rounded-xl border border-[#DCD8CD] bg-[#FFFDF8] px-3 text-sm text-[#0F382F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E6F64] disabled:cursor-not-allowed disabled:bg-[#EEEAE0] disabled:text-[#6A7E78]"
                      >
                        {currentOfficerInactive && w.assignedOfficer && (
                          <option value={w.assignedOfficer._id} disabled>
                            {w.assignedOfficer.name} ({t.admin.inactiveBadge})
                          </option>
                        )}
                        <option value="">
                          {w.isActive
                            ? t.admin.unassignedNoOfficerOption
                            : t.admin.activateWardOption}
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
                        {isSaving
                          ? t.admin.savingButton
                          : t.admin.assignOfficerButton}
                      </Button>

                      <Button
                        variant="outline"
                        size="sm"
                        disabled={isSaving}
                        onClick={() => toggleActive(w)}
                      >
                        {w.isActive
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
