"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { preconnect } from "react-dom";
import dynamic from "next/dynamic";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  MapPin,
  Plus,
  RefreshCw,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import {
  filterActiveOfficers,
  parseWardBoundaryJson,
} from "@/lib/adminOperations";
import { AdminOfficer, AdminWard, ApiError, adminApi } from "@/lib/api";
import { localizeApiError } from "@/lib/i18n/dynamicHelpers";
import { type MapWardBoundary, getMapTilerKey } from "@/lib/mapStyle";

const LakeglassMap = dynamic(
  () =>
    import("@/components/map/LakeglassMap").then((mod) => ({
      default: mod.LakeglassMap,
    })),
  {
    ssr: false,
    loading: () => <Skeleton className="h-[340px] w-full rounded-xl" />,
  }
);

export default function AdminWardsPage() {
  const { refreshAuth } = useAuth();
  const { locale, t } = useLanguage();
  const { pushToast } = useToast();
  const localeRef = useRef(locale);
  const unavailableRef = useRef(t.common.unavailable);

  useEffect(() => {
    localeRef.current = locale;
    unavailableRef.current = t.common.unavailable;
  }, [locale, t.common.unavailable]);

  if (getMapTilerKey()) {
    preconnect("https://api.maptiler.com", { crossOrigin: "anonymous" });
  }

  const [wards, setWards] = useState<AdminWard[]>([]);
  const [officers, setOfficers] = useState<AdminOfficer[]>([]);
  const [officerDrafts, setOfficerDrafts] = useState<Record<string, string>>({});
  const [savingWardId, setSavingWardId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [selectedWardId, setSelectedWardId] = useState<string | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newWardName, setNewWardName] = useState("");
  const [newWardCode, setNewWardCode] = useState("");
  const [newWardBoundaryJson, setNewWardBoundaryJson] = useState("");
  const [newWardOfficerId, setNewWardOfficerId] = useState("");
  const [creatingWard, setCreatingWard] = useState(false);
  const [createWardError, setCreateWardError] = useState<string | null>(null);

  const activeOfficers = useMemo(() => filterActiveOfficers(officers), [officers]);
  const wardBoundaries = useMemo<MapWardBoundary[]>(
    () =>
      wards.map((w) => ({
        id: w._id,
        name: w.name,
        code: w.code,
        isDemo: w.isDemo,
        officerName: w.assignedOfficer?.name ?? null,
        boundary: w.boundary,
      })),
    [wards]
  );
  const selectedWard = useMemo(
    () => wards.find((w) => w._id === selectedWardId) ?? null,
    [wards, selectedWardId]
  );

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
        localizeApiError(localeRef.current, err, unavailableRef.current)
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
          localizeApiError(localeRef.current, err, unavailableRef.current)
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
      setActionError(localizeApiError(locale, err, t.common.unavailable));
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
      setActionError(localizeApiError(locale, err, t.common.unavailable));
    } finally {
      setSavingWardId(null);
    }
  }

  async function handleCreateWard(e: React.FormEvent) {
    e.preventDefault();
    setCreateWardError(null);
    setActionError(null);
    setSuccess(null);

    const trimmedName = newWardName.trim();
    const trimmedCode = newWardCode.trim().toUpperCase();
    if (trimmedName.length < 2 || trimmedCode.length < 2) {
      setCreateWardError(t.admin.createWardSubtitle);
      return;
    }
    if (trimmedCode.startsWith("DEMO-") || trimmedCode.startsWith("TEST-")) {
      setCreateWardError(t.admin.demoOrTestCodeRejected);
      return;
    }

    const parsedBoundary = parseWardBoundaryJson(newWardBoundaryJson);
    if (!parsedBoundary.valid) {
      setCreateWardError(parsedBoundary.message);
      return;
    }

    setCreatingWard(true);
    try {
      await adminApi.createWard({
        name: trimmedName,
        code: trimmedCode,
        boundary: parsedBoundary.boundary,
        assignedOfficer: newWardOfficerId || null,
        isActive: true,
        isDemo: false,
      });
      setNewWardName("");
      setNewWardCode("");
      setNewWardBoundaryJson("");
      setNewWardOfficerId("");
      setShowCreateForm(false);
      await loadWardsAndOfficers();
      const msg = t.admin.wardCreatedSuccess.replace("{ward}", trimmedName);
      setSuccess(msg);
      pushToast({ title: msg, tone: "success" });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        void refreshAuth();
        return;
      }
      setCreateWardError(
        localizeApiError(localeRef.current, err, unavailableRef.current)
      );
    } finally {
      setCreatingWard(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Clean Lakeglass Page Header */}
      <header className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-end sm:gap-4">
        <div className="min-w-0 space-y-1">
          <h1 className="jr-sans text-2xl font-semibold tracking-tight text-[#123C3A] sm:text-3xl">
            {t.admin.wardsTitle}
          </h1>
          <p className="break-words text-sm text-[#52636A]">{t.admin.wardsSubtitle}</p>
        </div>

        <div className="flex w-full shrink-0 flex-wrap items-center gap-2 sm:w-auto">
          <button
            type="button"
            onClick={() => {
              setCreateWardError(null);
              setShowCreateForm((prev) => !prev);
            }}
            className="inline-flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[#123C3A] px-5 text-xs font-medium text-white shadow-[0_8px_18px_-10px_rgba(18,60,58,0.6)] transition-colors hover:bg-[#187C68] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68] sm:flex-none"
          >
            {showCreateForm ? (
              <X className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Plus className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
            )}
            <span>{showCreateForm ? t.common.close : t.admin.addWardButton}</span>
          </button>

          <button
            type="button"
            onClick={loadWardsAndOfficers}
            disabled={loading}
            className="inline-flex h-10 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full border border-[#123C3A]/15 bg-white/80 px-5 text-xs font-medium text-[#123C3A] backdrop-blur-md transition-colors hover:bg-[#8DDDD0]/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68] disabled:pointer-events-none disabled:opacity-60 sm:flex-none"
          >
            <RefreshCw
              className={`h-[18px] w-[18px] shrink-0 ${loading ? "animate-spin" : ""}`}
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>{t.common.refresh}</span>
          </button>
        </div>
      </header>

      {showCreateForm && (
        <section className="overflow-hidden rounded-2xl border border-[#123C3A]/12 bg-white/90 shadow-sm backdrop-blur-md">
          <div className="border-b border-[#123C3A]/8 bg-[#F7F8F3]/75 px-4 py-3.5 sm:px-6">
            <h2 className="jr-sans text-base font-semibold tracking-tight text-[#123C3A]">
              {t.admin.createWardTitle}
            </h2>
            <p className="mt-0.5 text-xs text-[#52636A]">
              {t.admin.createWardSubtitle}
            </p>
          </div>
          <form onSubmit={handleCreateWard} className="space-y-4 p-4 sm:p-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="new-ward-name"
                  className="block text-xs font-medium text-[#52636A]"
                >
                  {t.admin.wardNameLabel}
                </label>
                <input
                  id="new-ward-name"
                  name="wardName"
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  value={newWardName}
                  onChange={(e) => setNewWardName(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[#123C3A]/15 bg-white px-3.5 text-sm text-[#123C3A] focus-visible:border-[#187C68] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]/20"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="new-ward-code"
                  className="block text-xs font-medium text-[#52636A]"
                >
                  {t.admin.wardCodeLabel}
                </label>
                <input
                  id="new-ward-code"
                  name="wardCode"
                  type="text"
                  required
                  minLength={2}
                  maxLength={40}
                  value={newWardCode}
                  onChange={(e) => setNewWardCode(e.target.value.toUpperCase())}
                  className="h-10 w-full rounded-xl border border-[#123C3A]/15 bg-white px-3.5 font-mono text-sm uppercase text-[#123C3A] focus-visible:border-[#187C68] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]/20"
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
                <label
                  htmlFor="new-ward-officer"
                  className="block text-xs font-medium text-[#52636A]"
                >
                  {t.admin.wardOfficerOptionalLabel}
                </label>
                <div className="relative flex items-center">
                  <select
                    id="new-ward-officer"
                    name="assignedOfficer"
                    value={newWardOfficerId}
                    onChange={(e) => setNewWardOfficerId(e.target.value)}
                    className="h-10 w-full appearance-none rounded-xl border border-[#123C3A]/15 bg-white pl-3.5 pr-9 text-xs font-medium text-[#123C3A] focus-visible:border-[#187C68] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]/20"
                  >
                    <option value="">{t.admin.unassignedNoOfficerOption}</option>
                    {activeOfficers.map((o) => (
                      <option key={o._id} value={o._id}>
                        {o.name} ({o.email})
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute right-2.5 h-[18px] w-[18px] shrink-0 text-[#52636A]"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="new-ward-boundary"
                className="block text-xs font-medium text-[#52636A]"
              >
                {t.admin.wardBoundaryLabel}
              </label>
              <textarea
                id="new-ward-boundary"
                name="boundary"
                required
                rows={5}
                value={newWardBoundaryJson}
                onChange={(e) => setNewWardBoundaryJson(e.target.value)}
                placeholder='{"type":"Polygon","coordinates":[[[lng,lat],[lng,lat],[lng,lat],[lng,lat]]]}'
                className="w-full rounded-xl border border-[#123C3A]/15 bg-white p-3 font-mono text-xs text-[#123C3A] focus-visible:border-[#187C68] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]/20"
              />
              <p className="text-[11px] text-[#52636A]">
                {t.admin.wardBoundaryHint}
              </p>
            </div>

            {createWardError && (
              <p
                role="alert"
                className="flex items-start gap-2 text-xs font-medium text-[#991B1B]"
              >
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>{createWardError}</span>
              </p>
            )}

            <div className="flex justify-end border-t border-[#123C3A]/8 pt-4">
              <button
                type="submit"
                disabled={creatingWard}
                className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#123C3A] px-6 text-xs font-medium text-white shadow-[0_8px_18px_-10px_rgba(18,60,58,0.6)] transition-colors hover:bg-[#187C68] disabled:pointer-events-none disabled:opacity-60 sm:w-auto"
              >
                <Plus className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>
                  {creatingWard
                    ? t.admin.creatingWardSubmit
                    : t.admin.createWardSubmit}
                </span>
              </button>
            </div>
          </form>
        </section>
      )}

      {success && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-2xl border border-[#187C68]/25 bg-[#8DDDD0]/20 p-4 text-sm text-[#123C3A] backdrop-blur-md"
        >
          <CheckCircle2
            className="h-[18px] w-[18px] shrink-0 text-[#187C68]"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <span>{success}</span>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-red-200/90 bg-red-50/85 p-4 text-sm text-[#991B1B]"
        >
          <AlertCircle
            className="mt-0.5 h-[18px] w-[18px] shrink-0"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <span className="min-w-0 break-words">{actionError}</span>
        </div>
      )}

      {!loading && !loadError && wards.length > 0 && (
        <section className="min-w-0 rounded-2xl border border-[#123C3A]/10 bg-white/85 p-4 shadow-[0_6px_22px_-14px_rgba(18,60,58,0.12)] backdrop-blur-md sm:p-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="jr-sans text-base font-semibold tracking-tight text-[#123C3A]">
                {t.admin.wardBoundariesMapTitle}
              </h2>
              <p className="break-words text-xs text-[#52636A]">
                {selectedWard
                  ? `${selectedWard.name} (${selectedWard.code})${
                      selectedWard.assignedOfficer
                        ? ` — ${selectedWard.assignedOfficer.name}`
                        : ""
                    }`
                  : t.publicMap.disclaimer}
              </p>
            </div>
            {selectedWard && (
              <span className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full border border-[#187C68]/25 bg-[#8DDDD0]/25 px-2.5 py-0.5 text-[11px] font-medium text-[#123C3A]">
                {selectedWard.isDemo
                  ? t.statuses.demoZoneBadge
                  : t.statuses.officialBadge}
              </span>
            )}
          </div>
          <div className="h-[280px] w-full overflow-hidden rounded-xl border border-[#123C3A]/12 bg-[#EBF2EF] sm:h-[340px]">
            <LakeglassMap
              zoom={11}
              wards={wardBoundaries}
              selectedWardId={selectedWardId}
              onSelectWard={setSelectedWardId}
              autoFitWards
              showNavigationControl
              showCompass
              cluster={false}
              tileErrorMessage={t.publicMap.tileErrorNotice}
            />
          </div>
        </section>
      )}

      <section className="min-w-0 rounded-2xl border border-[#123C3A]/10 bg-white/85 p-4 backdrop-blur-md shadow-[0_6px_22px_-14px_rgba(18,60,58,0.12)] sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-2 border-b border-[#123C3A]/8 pb-4">
          <h2 className="jr-sans text-base font-semibold tracking-tight text-[#123C3A]">
            {t.admin.configuredWardsTitle}
          </h2>
          {!loading && !loadError && (
            <span className="inline-flex h-6 items-center rounded-full border border-[#123C3A]/10 bg-[#F7F8F3] px-2.5 text-[11px] font-semibold text-[#123C3A] tabular-nums">
              {wards.length}
            </span>
          )}
        </div>

        {loading ? (
          <div className="space-y-3" aria-label={t.admin.loadingWards}>
            <Skeleton className="h-20 w-full rounded-xl" />
            <Skeleton className="h-20 w-full rounded-xl" />
          </div>
        ) : loadError ? (
          <div
            role="alert"
            className="flex flex-col items-start justify-between gap-3 rounded-xl border border-red-200/90 bg-red-50/85 p-4 text-sm text-[#991B1B] sm:flex-row sm:items-center"
          >
            <span className="flex items-center gap-2">
              <AlertCircle
                className="h-[18px] w-[18px] shrink-0"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>{loadError}</span>
            </span>
            <button
              type="button"
              onClick={loadWardsAndOfficers}
              className="inline-flex h-10 w-full shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-red-200 bg-white px-4 text-xs font-medium text-[#991B1B] transition-colors hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68] sm:h-9 sm:w-auto"
            >
              <RefreshCw
                className="h-[18px] w-[18px] shrink-0"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>{t.common.retry}</span>
            </button>
          </div>
        ) : wards.length === 0 ? (
          <div
            role="status"
            aria-live="polite"
            className="space-y-3 rounded-xl border border-[#123C3A]/10 border-l-[3px] border-l-amber-500/80 bg-[#F7F8F3]/85 p-5"
          >
            <div className="flex items-start gap-3">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700 ring-1 ring-amber-200/80">
                <MapPin
                  className="h-[18px] w-[18px] shrink-0"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </span>
              <div className="min-w-0 space-y-1.5">
                <h3 className="jr-sans text-sm font-semibold text-[#123C3A]">
                  {t.admin.wardEmptyDiagnosticTitle}
                </h3>
                <p className="text-[13px] leading-relaxed text-[#52636A]">
                  {t.admin.wardEmptyDiagnosticBody}
                </p>
                <p className="text-xs font-medium text-[#123C3A]">
                  {t.admin.wardEmptyDiagnosticAction}
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-[#123C3A]/8">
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

              const selectedOfficerOption = activeOfficers.find(
                (o) => o._id === draftOfficerId
              );
              const selectTitle = selectedOfficerOption
                ? `${selectedOfficerOption.name} (${selectedOfficerOption.email})`
                : w.assignedOfficer
                  ? `${w.assignedOfficer.name}${w.assignedOfficer.email ? ` (${w.assignedOfficer.email})` : ""}`
                  : t.admin.unassignedLabel;

              return (
                <div
                  key={w._id}
                  className="flex flex-col justify-between gap-4 py-4 first:pt-1 last:pb-1 lg:flex-row lg:items-center"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="shrink-0 font-mono text-xs font-semibold text-[#187C68] tabular-nums">
                        {w.code}
                      </span>
                      <span className="min-w-0 font-semibold text-[#123C3A]">
                        {w.name}
                      </span>
                      <span
                        className={`inline-flex shrink-0 whitespace-nowrap items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                          w.isDemo
                            ? "border border-amber-200/90 bg-amber-50/90 text-amber-800"
                            : "border border-[#187C68]/25 bg-[#8DDDD0]/25 text-[#123C3A]"
                        }`}
                      >
                        {w.isDemo
                          ? t.admin.demoBoundaryBadge
                          : t.admin.officialBadge}
                      </span>
                      <span
                        className={`inline-flex shrink-0 whitespace-nowrap items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                          w.isActive
                            ? "border border-[#187C68]/25 bg-[#187C68]/12 text-[#123C3A]"
                            : "border border-[#123C3A]/12 bg-[#F7F8F3] text-[#52636A]"
                        }`}
                      >
                        {w.isActive
                          ? t.admin.activeBadge
                          : t.admin.inactiveBadge}
                      </span>
                    </div>
                    <p className="flex min-w-0 items-center gap-1.5 text-xs text-[#52636A]">
                      <Users
                        className="h-[18px] w-[18px] shrink-0 text-[#187C68]"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <span className="min-w-0 truncate" title={selectTitle}>
                        {t.admin.assignedOfficerLabel}{" "}
                        <strong className="font-medium text-[#123C3A]">
                          {w.assignedOfficer?.name || t.admin.unassignedLabel}
                        </strong>
                        {currentOfficerInactive
                          ? ` (${t.admin.inactiveBadge})`
                          : ""}
                        {w.assignedOfficer?.email && (
                          <span className="ml-1 text-[#52636A]/85">
                            ({w.assignedOfficer.email})
                          </span>
                        )}
                      </span>
                    </p>
                  </div>

                  <div className="flex w-full min-w-0 flex-wrap items-center gap-2 lg:w-auto lg:shrink-0 lg:flex-nowrap">
                    <div className="relative flex w-full min-w-0 items-center sm:w-[240px]">
                      <select
                        id={`ward-officer-${w._id}`}
                        name={`assignedOfficer-${w._id}`}
                        aria-label={`${t.admin.assignOfficerButton}: ${w.name}`}
                        title={selectTitle}
                        value={draftOfficerId}
                        disabled={!w.isActive || isSaving}
                        onChange={(e) =>
                          setOfficerDrafts((prev) => ({
                            ...prev,
                            [w._id]: e.target.value,
                          }))
                        }
                        className="h-9 w-full truncate appearance-none rounded-xl border border-[#123C3A]/15 bg-white pl-3.5 pr-9 text-xs font-medium text-[#123C3A] transition-colors focus-visible:border-[#187C68] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]/20 disabled:cursor-not-allowed disabled:bg-[#F7F8F3] disabled:text-[#52636A]/70"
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
                      <ChevronDown
                        className="pointer-events-none absolute right-2.5 h-[18px] w-[18px] shrink-0 text-[#52636A]"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    </div>

                    <button
                      type="button"
                      disabled={!w.isActive || isSaving || !hasChange}
                      onClick={() => handleAssignOfficer(w)}
                      className="inline-flex h-10 flex-1 cursor-pointer items-center justify-center whitespace-nowrap rounded-full bg-[#123C3A] px-4 text-xs font-medium text-white shadow-[0_6px_14px_-8px_rgba(18,60,58,0.55)] transition-colors hover:bg-[#187C68] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-45 sm:h-9 sm:flex-none"
                    >
                      {isSaving
                        ? t.admin.savingButton
                        : t.admin.assignOfficerButton}
                    </button>

                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => toggleActive(w)}
                      className="inline-flex h-10 flex-1 cursor-pointer items-center justify-center whitespace-nowrap rounded-full border border-[#123C3A]/15 bg-white/85 px-4 text-xs font-medium text-[#123C3A] transition-colors hover:bg-[#8DDDD0]/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68] disabled:pointer-events-none disabled:opacity-50 sm:h-9 sm:flex-none"
                    >
                      {w.isActive
                        ? t.admin.deactivateButton
                        : t.admin.activateButton}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
