"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  MapPin,
  RefreshCw,
  UserPlus,
  Users,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { filterActiveWards } from "@/lib/adminOperations";
import { AdminOfficer, AdminWard, ApiError, adminApi } from "@/lib/api";
import { validateOfficerWardAssignmentLocalized } from "@/lib/i18n/adminHelpers";
import { localizeApiError } from "@/lib/i18n/dynamicHelpers";

function getOfficerInitials(name?: string | null, fallback = "OF"): string {
  if (!name) return fallback;
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return fallback;
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function AdminOfficersPage() {
  const { refreshAuth } = useAuth();
  const { locale, t } = useLanguage();
  const { pushToast } = useToast();
  const localeRef = useRef(locale);
  const unavailableRef = useRef(t.common.unavailable);

  useEffect(() => {
    localeRef.current = locale;
    unavailableRef.current = t.common.unavailable;
  }, [locale, t.common.unavailable]);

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
      setLoadError(
        localizeApiError(localeRef.current, err, unavailableRef.current)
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
          localizeApiError(localeRef.current, err, unavailableRef.current)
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
      setFormError(localizeApiError(locale, err, t.common.unavailable));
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
      setActionError(localizeApiError(locale, err, t.common.unavailable));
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
      setActionError(localizeApiError(locale, err, t.common.unavailable));
    } finally {
      setSavingOfficerId(null);
    }
  }

  const inputClass =
    "h-11 w-full rounded-xl border border-[#123C3A]/15 bg-white px-3.5 text-sm text-[#123C3A] placeholder:text-[#52636A]/65 transition-colors focus:border-[#187C68] focus:outline-none focus:ring-2 focus:ring-[#187C68]/20";

  const shortLabels = {
    name: t.admin.shortNameLabel,
    email: t.admin.shortEmailLabel,
    password: t.admin.shortPasswordLabel,
    ward: t.admin.shortWardLabel,
  };

  return (
    <div className="space-y-6">
      {/* Clean Lakeglass Page Header */}
      <header className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-end sm:gap-4">
        <div className="min-w-0 space-y-1">
          <h1 className="jr-sans text-2xl font-semibold tracking-tight text-[#123C3A] sm:text-3xl">
            {t.admin.officersTitle}
          </h1>
          <p className="break-words text-sm text-[#52636A]">{t.admin.officersSubtitle}</p>
        </div>

        <button
          type="button"
          onClick={loadData}
          disabled={loading}
          className="inline-flex h-10 w-full shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border border-[#123C3A]/15 bg-white/80 px-5 text-xs font-medium text-[#123C3A] backdrop-blur-md transition-colors hover:bg-[#8DDDD0]/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68] disabled:pointer-events-none disabled:opacity-60 sm:w-auto"
        >
          <RefreshCw
            className={`h-[18px] w-[18px] shrink-0 ${loading ? "animate-spin" : ""}`}
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <span>{t.common.refresh}</span>
        </button>
      </header>

      {actionSuccess && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-2xl border border-[#187C68]/25 bg-[#8DDDD0]/20 p-4 text-sm text-[#123C3A] backdrop-blur-md"
        >
          <CheckCircle2
            className="mt-0.5 h-[18px] w-[18px] shrink-0 text-[#187C68]"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <span className="min-w-0 break-words">{actionSuccess}</span>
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

      {/* Create Officer Top Card */}
      <section className="overflow-hidden rounded-2xl border border-[#123C3A]/12 bg-white/90 shadow-sm backdrop-blur-md">
        <div className="flex items-center gap-2.5 border-b border-[#123C3A]/8 bg-[#F7F8F3]/75 px-4 py-3.5 sm:px-6 sm:py-4">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[#187C68] shadow-xs ring-1 ring-[#123C3A]/8">
            <UserPlus
              className="h-[18px] w-[18px] shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </span>
          <h2 className="jr-sans text-base font-semibold tracking-tight text-[#123C3A]">
            {t.admin.createOfficerTitle}
          </h2>
        </div>

        <form onSubmit={handleCreate} className="space-y-5 p-4 sm:p-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="officer-name"
                className="block whitespace-nowrap text-xs font-medium text-[#52636A]"
              >
                {shortLabels.name}
              </label>
              <input
                id="officer-name"
                name="name"
                type="text"
                autoComplete="name"
                placeholder={t.admin.officerNamePlaceholder}
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={inputClass}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="officer-email"
                className="block whitespace-nowrap text-xs font-medium text-[#52636A]"
              >
                {shortLabels.email}
              </label>
              <input
                id="officer-email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder={t.admin.officerEmailPlaceholder}
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputClass}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="officer-password"
                className="block whitespace-nowrap text-xs font-medium text-[#52636A]"
              >
                {shortLabels.password}
              </label>
              <input
                id="officer-password"
                name="password"
                type="password"
                autoComplete="new-password"
                placeholder={t.admin.officerPasswordPlaceholder}
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={inputClass}
              />
            </div>

            <div className="min-w-0 space-y-1.5">
              <label
                htmlFor="officer-create-ward"
                className="block whitespace-nowrap text-xs font-medium text-[#52636A]"
              >
                {shortLabels.ward}
              </label>
              <div className="relative flex items-center">
                <select
                  id="officer-create-ward"
                  name="assignedWard"
                  value={createWardId}
                  onChange={(e) => setCreateWardId(e.target.value)}
                  className="h-11 w-full truncate appearance-none rounded-xl border border-[#123C3A]/15 bg-white pl-3.5 pr-10 text-sm text-[#123C3A] transition-colors focus:border-[#187C68] focus:outline-none focus:ring-2 focus:ring-[#187C68]/20"
                >
                  <option value="">{t.admin.unassignedNoWardOption}</option>
                  {activeWards.map((w) => (
                    <option key={w._id} value={w._id}>
                      {w.code} — {w.name}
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
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#123C3A]/8 pt-4">
            <div className="min-w-0">
              {activeWards.length === 0 && !loading && (
                <p className="text-xs text-amber-800">
                  {t.admin.noActiveWardsForCreateNote}
                </p>
              )}
              {formError && (
                <p role="alert" className="text-xs font-medium text-[#991B1B]">
                  {formError}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={creating}
              className="inline-flex h-11 w-full shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full bg-[#123C3A] px-6 text-xs font-medium text-white shadow-[0_8px_18px_-10px_rgba(18,60,58,0.6)] transition-colors hover:bg-[#187C68] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-60 sm:h-10 sm:w-auto"
            >
              <UserPlus
                className="h-[18px] w-[18px] shrink-0"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>
                {creating
                  ? t.admin.creatingOfficerButton
                  : t.admin.createOfficerButton}
              </span>
            </button>
          </div>
        </form>
      </section>

      {/* Registered Officers List */}
      <section className="overflow-hidden rounded-2xl border border-[#123C3A]/12 bg-white/90 shadow-sm backdrop-blur-md">
        <div className="flex items-center justify-between gap-2 border-b border-[#123C3A]/8 bg-[#F7F8F3]/75 px-4 py-3.5 sm:px-6 sm:py-4">
          <h2 className="jr-sans text-base font-semibold tracking-tight text-[#123C3A]">
            {t.admin.registeredOfficersTitle}
          </h2>
          {!loading && !loadError && (
            <span className="inline-flex h-6 shrink-0 items-center whitespace-nowrap rounded-full border border-[#123C3A]/10 bg-white px-2.5 text-[11px] font-semibold text-[#123C3A] tabular-nums">
              {officers.length}
            </span>
          )}
        </div>

        <div className="px-4 py-3 sm:px-6 sm:py-2">

        {loading ? (
          <div className="space-y-3" aria-label={t.admin.loadingOfficers}>
            <Skeleton className="h-20 w-full rounded-xl" />
            <Skeleton className="h-20 w-full rounded-xl" />
          </div>
        ) : loadError ? (
          <div
            role="alert"
            className="flex flex-col items-start justify-between gap-3 rounded-xl border border-red-200/90 bg-red-50/85 p-4 text-sm text-[#991B1B] sm:flex-row sm:items-center"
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
              onClick={loadData}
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
        ) : officers.length === 0 ? (
          <EmptyState
            icon={
              <Users
                className="h-[18px] w-[18px] shrink-0"
                strokeWidth={1.75}
              />
            }
            title={t.admin.noOfficersRegistered}
          />
        ) : (
          <div className="divide-y divide-[#123C3A]/8">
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
                  className="flex flex-col justify-between gap-4 py-4 first:pt-1 last:pb-1 lg:flex-row lg:items-center"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#123C3A]/10 text-xs font-semibold text-[#123C3A] ring-1 ring-[#123C3A]/10">
                      {getOfficerInitials(o.name, t.nav.officerInitials)}
                    </span>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="min-w-0 break-words font-semibold text-[#123C3A]">{o.name}</p>
                        <span
                          className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                            o.isActive
                              ? "border border-[#187C68]/25 bg-[#187C68]/12 text-[#123C3A]"
                              : "border border-[#123C3A]/12 bg-[#F7F8F3] text-[#52636A]"
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className={`h-1.5 w-1.5 rounded-full ${
                              o.isActive ? "bg-[#187C68]" : "bg-[#52636A]/55"
                            }`}
                          />
                          <span>
                            {o.isActive
                              ? t.admin.activeBadge
                              : t.admin.inactiveBadge}
                          </span>
                        </span>
                      </div>
                      <p className="truncate text-xs text-[#52636A] tabular-nums">
                        {o.email}
                      </p>
                      <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs">
                        <MapPin
                          className="h-[18px] w-[18px] shrink-0 text-[#187C68]"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        <span className="text-[#52636A]">
                          {t.admin.assignedWardLabel}
                        </span>
                        {o.assignedWard ? (
                          <span className="inline-flex max-w-full items-center break-words rounded-full border border-[#187C68]/25 bg-[#8DDDD0]/25 px-2.5 py-0.5 text-[10px] font-semibold leading-snug text-[#123C3A] tabular-nums">
                            {o.assignedWard.code} — {o.assignedWard.name}
                            {currentWardInactive
                              ? ` (${t.admin.inactiveBadge})`
                              : ""}
                          </span>
                        ) : (
                          <span className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full border border-amber-200/90 bg-amber-50/90 px-2.5 py-0.5 text-[10px] font-semibold text-amber-800">
                            {t.admin.unassignedLabel}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex w-full min-w-0 flex-wrap items-center gap-2 sm:w-auto sm:flex-nowrap lg:justify-end">
                    <div className="relative flex w-full min-w-0 items-center sm:w-auto">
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
                        className="h-10 w-full truncate appearance-none rounded-xl border border-[#123C3A]/15 bg-white pl-3.5 pr-9 text-xs font-medium text-[#123C3A] transition-colors focus:border-[#187C68] focus:outline-none focus:ring-2 focus:ring-[#187C68]/20 disabled:cursor-not-allowed disabled:bg-[#F7F8F3] disabled:text-[#52636A]/70 sm:w-[220px]"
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
                      <ChevronDown
                        className="pointer-events-none absolute right-2.5 h-[18px] w-[18px] shrink-0 text-[#52636A]"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    </div>

                    {hasWardChange && (
                      <button
                        type="button"
                        disabled={!o.isActive || isSaving}
                        onClick={() => handleAssignWard(o)}
                        className="inline-flex h-10 flex-1 cursor-pointer items-center justify-center whitespace-nowrap rounded-full bg-[#123C3A] px-4 text-xs font-medium text-white shadow-[0_6px_14px_-8px_rgba(18,60,58,0.55)] transition-colors hover:bg-[#187C68] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 sm:h-9 sm:flex-none"
                      >
                        {isSaving
                          ? t.admin.savingButton
                          : t.admin.saveWardButton}
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => toggleActive(o)}
                      className={`inline-flex h-10 flex-1 cursor-pointer items-center justify-center whitespace-nowrap rounded-full px-3.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68] disabled:pointer-events-none disabled:opacity-50 sm:h-9 sm:flex-none ${
                        o.isActive
                          ? "border border-[#123C3A]/12 bg-[#F7F8F3] text-[#52636A] hover:border-[#123C3A]/25 hover:text-[#123C3A]"
                          : "border border-[#187C68]/25 bg-[#8DDDD0]/25 text-[#123C3A] hover:bg-[#8DDDD0]/40"
                      }`}
                    >
                      {o.isActive
                        ? t.admin.deactivateButton
                        : t.admin.activateButton}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        </div>
      </section>
    </div>
  );
}
