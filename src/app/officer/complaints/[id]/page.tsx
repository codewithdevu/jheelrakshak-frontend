"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Camera,
  CheckCircle2,
  MapPin,
  Play,
  RefreshCw,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { BeforeAfterComparison } from "@/components/BeforeAfterComparison";
import { useLanguage } from "@/components/LanguageProvider";
import { ProcessingTimeline } from "@/components/ProcessingTimeline";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { ApiError, complaintsApi } from "@/lib/api";
import {
  translateCategory,
  translatePriority,
  translateStatus,
} from "@/lib/i18n";
import {
  localizeApiError,
  localizeStatusHistoryNote,
} from "@/lib/i18n/dynamicHelpers";
import {
  getResolutionNotesTrimmedLength,
  MAX_RESOLUTION_NOTES_LENGTH,
  validateResolutionNotes,
} from "@/lib/i18n/officerHelpers";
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

function OfficerComplaintDetailContent() {
  const params = useParams<{ id: string }>();
  const { refreshAuth } = useAuth();
  const { locale, t } = useLanguage();
  const { pushToast } = useToast();
  const localeRef = useRef(locale);
  const notFoundRef = useRef(t.citizen.complaintNotFound);

  useEffect(() => {
    localeRef.current = locale;
    notFoundRef.current = t.citizen.complaintNotFound;
  }, [locale, t.citizen.complaintNotFound]);

  const [complaint, setComplaint] = useState<Complaint | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [afterFile, setAfterFile] = useState<File | null>(null);
  const [afterPreview, setAfterPreview] = useState<string | null>(null);
  const [resolutionNotes, setResolutionNotes] = useState("");
  const [notesError, setNotesError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [activeTab, setActiveTab] = useState<TimelineTab>("history");

  const dateLocale = locale === "hi" ? "hi-IN" : "en-IN";
  const routingTabLabel = t.officer.routingLogTab;

  const fetchDetail = useCallback(async () => {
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
    complaintsApi
      .getById(params.id)
      .then((res) => {
        if (!active) return;
        setComplaint(res.data.complaint);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401) {
          void refreshAuth();
          return;
        }
        setError(
          localizeApiError(localeRef.current, err, notFoundRef.current)
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [params.id, refreshAuth]);

  async function handleStartWork() {
    if (!complaint) return;
    setUpdating(true);
    setActionError(null);
    try {
      const res = await complaintsApi.updateStatus(
        complaint._id,
        "in_progress",
        t.officer.workStartedNote
      );
      setComplaint(res.data.complaint);
      pushToast({ title: t.officer.workStartedToast, tone: "success" });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        void refreshAuth();
        return;
      }
      setActionError(localizeApiError(locale, err, t.common.unavailable));
    } finally {
      setUpdating(false);
    }
  }

  function handleAfterImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    setActionError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setActionError(t.citizen.invalidFormatError);
      e.target.value = "";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setActionError(t.citizen.maxFileSizeError);
      e.target.value = "";
      return;
    }
    setAfterFile(file);
    const reader = new FileReader();
    reader.onloadend = () => setAfterPreview(reader.result as string);
    reader.readAsDataURL(file);
  }

  async function handleResolveSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!complaint || !afterFile || !confirmed) return;

    const notesValidation = validateResolutionNotes(resolutionNotes, locale);
    if (!notesValidation.valid) {
      setNotesError(notesValidation.message);
      setActionError(notesValidation.message);
      return;
    }

    setResolving(true);
    setUploadProgress(0);
    setNotesError(null);
    setActionError(null);
    try {
      const formData = new FormData();
      formData.append("image", afterFile);
      formData.append("resolutionNotes", notesValidation.trimmed);
      const res = await complaintsApi.resolve(
        complaint._id,
        formData,
        (pct) => setUploadProgress(pct)
      );
      setComplaint(res.data.complaint);
      pushToast({ title: t.officer.resolvedToast, tone: "success" });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        void refreshAuth();
        return;
      }
      setActionError(localizeApiError(locale, err, t.common.unavailable));
      setUploadProgress(0);
    } finally {
      setResolving(false);
    }
  }

  const currentStageIndex = complaint
    ? STATUS_SEQUENCE.indexOf(complaint.status)
    : -1;
  const trimmedNotesLength = getResolutionNotesTrimmedLength(resolutionNotes);
  const progressLineWidth =
    currentStageIndex <= 0 ? "0%" : currentStageIndex === 1 ? "50%" : "100%";

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <Link
        href="/officer/complaints"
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
                  onClick={fetchDetail}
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
                  href="/officer/complaints"
                  className="inline-flex h-9 items-center rounded-full bg-[#123C3A] px-4 text-xs font-medium text-white transition-colors hover:bg-[#187C68]"
                >
                  {t.common.backToComplaints}
                </Link>
              </div>
            }
          />
        </div>
      ) : (
        <>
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

          {/* 12-Column Lakeglass Bento Grid */}
          <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12 lg:items-start">
            {/* LEFT (8 Cols): Compact Header + Evidence / Resolution Upload */}
            <div className="space-y-6 lg:col-span-8">
              {/* 1. Compact Header Card */}
              <section className="min-w-0 rounded-2xl border border-[#123C3A]/10 bg-white/85 p-4 backdrop-blur-md shadow-[0_6px_22px_-14px_rgba(18,60,58,0.12)] sm:p-6">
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
                      {(complaint.isDemoZone ||
                        complaint.isDemoWardFallback) && (
                        <span className="inline-flex items-center rounded-full border border-amber-200/90 bg-amber-50/90 px-2.5 py-0.5 text-[10px] font-semibold text-amber-800">
                          {t.statuses.demoZoneBadge}
                        </span>
                      )}
                    </div>
                    <h1 className="jr-sans text-2xl font-semibold tracking-tight text-[#123C3A]">
                      {translateCategory(locale, complaint.category)}
                    </h1>
                  </div>

                  <div className="flex w-full shrink-0 flex-wrap items-center gap-2 sm:w-auto">
                    <span
                      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${
                        STATUS_PILL_CLASSES[complaint.status] ??
                        STATUS_PILL_CLASSES.pending
                      }`}
                    >
                      {translateStatus(locale, complaint.status)}
                    </span>
                    {complaint.status === "pending" && (
                      <button
                        type="button"
                        onClick={handleStartWork}
                        disabled={updating}
                        className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[#123C3A] px-4 text-xs font-medium text-white shadow-[0_8px_18px_-10px_rgba(18,60,58,0.6)] transition-colors hover:bg-[#187C68] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-60 sm:h-9 sm:w-auto"
                      >
                        <Play
                          className="h-[18px] w-[18px] shrink-0"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        <span>
                          {updating
                            ? t.officer.updatingStatus
                            : t.officer.startWork}
                        </span>
                      </button>
                    )}
                  </div>
                </div>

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
                      {new Date(complaint.createdAt).toLocaleString(dateLocale)}
                    </span>
                  </span>
                  {complaint.wardName && (
                    <span className="inline-flex items-center rounded-full border border-[#123C3A]/10 bg-[#F7F8F3] px-3 py-0.5 text-[11px] font-medium text-[#123C3A]">
                      {complaint.wardName}
                    </span>
                  )}
                </div>

                {/* Slim Horizontal 3-Step Progress Bar anchored center-to-center across dots */}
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

              {/* 2. Before & After Evidence (when resolved) OR Reported Photo + Upload Form */}
              {complaint.status === "resolved" && complaint.afterImage ? (
                <BeforeAfterComparison
                  beforeImage={complaint.beforeImage}
                  afterImage={complaint.afterImage}
                  createdAt={complaint.createdAt}
                  resolvedAt={complaint.resolvedAt}
                  resolutionNotes={complaint.resolutionNotes}
                />
              ) : (
                <section className="min-w-0 rounded-2xl border border-[#123C3A]/10 bg-white/85 p-4 backdrop-blur-md shadow-[0_6px_22px_-14px_rgba(18,60,58,0.12)] sm:p-6">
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
                      alt={t.officer.citizenEvidenceAlt}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover"
                    />
                  </div>
                </section>
              )}

              {/* Resolution Upload Form (in_progress only) */}
              {complaint.status === "in_progress" && (
                <section className="min-w-0 rounded-2xl border border-[#123C3A]/10 bg-white/85 p-4 backdrop-blur-md shadow-[0_6px_22px_-14px_rgba(18,60,58,0.12)] sm:p-6">
                  <div className="mb-5 flex items-center gap-2 border-b border-[#123C3A]/8 pb-4">
                    <CheckCircle2
                      className="h-[18px] w-[18px] shrink-0 text-[#187C68]"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <h2 className="jr-sans text-base font-semibold tracking-tight text-[#123C3A]">
                      {t.officer.uploadResolutionTitle}
                    </h2>
                  </div>

                  <form
                    onSubmit={handleResolveSubmit}
                    noValidate
                    className="space-y-5"
                  >
                    <div className="space-y-2">
                      <label
                        className="block text-sm font-medium text-[#123C3A]"
                        htmlFor="after-photo"
                      >
                        {t.officer.afterPhotoLabel}
                      </label>
                      <label
                        htmlFor="after-photo"
                        className="group flex cursor-pointer flex-col items-center justify-center gap-2.5 rounded-2xl border border-dashed border-[#123C3A]/20 bg-[linear-gradient(180deg,rgba(141,221,208,0.12)_0%,rgba(247,248,243,0.75)_100%)] p-4 text-center transition-colors hover:border-[#187C68]/60 hover:bg-[linear-gradient(180deg,rgba(141,221,208,0.2)_0%,rgba(247,248,243,0.85)_100%)] sm:p-6"
                      >
                        <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-white text-[#187C68] shadow-sm transition-transform duration-200 group-hover:scale-105">
                          <Camera
                            className="h-[18px] w-[18px] shrink-0"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        </span>
                        <span className="max-w-full break-all text-sm font-medium text-[#123C3A]">
                          {afterFile
                            ? afterFile.name
                            : t.officer.selectAfterPhoto}
                        </span>
                        <input
                          id="after-photo"
                          name="afterPhoto"
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={handleAfterImageChange}
                          className="hidden"
                        />
                      </label>
                      {afterPreview && (
                        <div className="aspect-video w-full overflow-hidden rounded-xl border border-[#123C3A]/10 bg-[#F7F8F3]">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={afterPreview}
                            alt={t.officer.afterPreviewAlt}
                            className="h-full w-full object-cover"
                          />
                        </div>
                      )}
                    </div>

                    <div className="space-y-2">
                      <label
                        className="block text-sm font-medium text-[#123C3A]"
                        htmlFor="res-notes"
                      >
                        {t.officer.resolutionNotesLabel}
                      </label>
                      <textarea
                        id="res-notes"
                        name="resolutionNotes"
                        required
                        minLength={10}
                        maxLength={2000}
                        rows={3}
                        aria-invalid={notesError ? true : undefined}
                        value={resolutionNotes}
                        onChange={(e) => {
                          setResolutionNotes(e.target.value);
                          if (notesError) setNotesError(null);
                        }}
                        placeholder={t.officer.resolutionNotesPlaceholder}
                        className="w-full rounded-xl border border-[#123C3A]/15 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-[#123C3A] placeholder:text-[#52636A]/65 transition-colors focus:border-[#187C68] focus:outline-none focus:ring-2 focus:ring-[#187C68]/20"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#52636A]">
                        <span>{t.officer.resolutionNotesHint}</span>
                        <span className="tabular-nums">
                          {trimmedNotesLength} / {MAX_RESOLUTION_NOTES_LENGTH}
                        </span>
                      </div>
                      {notesError && (
                        <p
                          role="alert"
                          className="text-xs font-medium text-[#991B1B]"
                        >
                          {notesError}
                        </p>
                      )}
                    </div>

                    <label
                      htmlFor="resolution-confirm"
                      className="flex cursor-pointer items-start gap-2.5 text-sm text-[#123C3A]"
                    >
                      <input
                        id="resolution-confirm"
                        name="resolutionConfirm"
                        type="checkbox"
                        checked={confirmed}
                        onChange={(e) => setConfirmed(e.target.checked)}
                        required
                        className="mt-1 h-4 w-4 shrink-0 rounded border-[#123C3A]/20 accent-[#187C68]"
                      />
                      <span className="min-w-0 break-words leading-relaxed">
                        {t.officer.resolutionConfirm}
                      </span>
                    </label>

                    {resolving && (
                      <div className="space-y-1.5" aria-live="polite">
                        <div className="flex justify-between text-xs text-[#52636A]">
                          <span>{t.officer.progressLabel}</span>
                          <span className="tabular-nums">{uploadProgress}%</span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-[#123C3A]/10">
                          <div
                            className="h-full rounded-full bg-[#187C68] transition-all duration-300"
                            style={{ width: `${uploadProgress}%` }}
                          />
                        </div>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={resolving || !afterFile || !confirmed}
                      className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#123C3A] px-6 text-sm font-medium text-white shadow-[0_10px_22px_-12px_rgba(18,60,58,0.58)] transition-colors hover:bg-[#187C68] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 sm:w-auto"
                    >
                      <CheckCircle2
                        className="h-[18px] w-[18px] shrink-0"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <span>
                        {resolving
                          ? t.officer.submittingResolution
                          : t.officer.submitResolution}
                      </span>
                    </button>
                  </form>
                </section>
              )}
            </div>

            {/* RIGHT (4 Cols): Unified Tabbed Status History / Routing Log Card */}
            <aside className="min-w-0 rounded-2xl border border-[#123C3A]/10 bg-white/85 p-4 backdrop-blur-md shadow-[0_6px_22px_-14px_rgba(18,60,58,0.12)] sm:p-5 lg:sticky lg:top-6 lg:col-span-4">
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
                    viewerRole="officer"
                    embedded
                  />
                )}
              </div>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}

function OfficerDetailFallback() {
  const { t } = useLanguage();
  return (
    <div className="mx-auto max-w-6xl rounded-2xl border border-[#123C3A]/10 bg-white/85 p-8 text-sm text-[#52636A] backdrop-blur-md">
      {t.citizen.detailLoading}
    </div>
  );
}

export default function OfficerComplaintDetailPage() {
  return (
    <Suspense fallback={<OfficerDetailFallback />}>
      <OfficerComplaintDetailContent />
    </Suspense>
  );
}
