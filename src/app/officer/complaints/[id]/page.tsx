"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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

function OfficerComplaintDetailContent() {
  const params = useParams<{ id: string }>();
  const { refreshAuth } = useAuth();
  const { locale, t } = useLanguage();
  const { pushToast } = useToast();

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

  const dateLocale = locale === "hi" ? "hi-IN" : "en-IN";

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
        err instanceof Error ? err.message : t.citizen.complaintNotFound
      );
    } finally {
      setLoading(false);
    }
  }, [params.id, refreshAuth, t.citizen.complaintNotFound]);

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
          err instanceof Error ? err.message : t.citizen.complaintNotFound
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [params.id, refreshAuth, t.citizen.complaintNotFound]);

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
      setActionError(err instanceof Error ? err.message : t.common.unavailable);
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
      setActionError(err instanceof Error ? err.message : t.common.unavailable);
      setUploadProgress(0);
    } finally {
      setResolving(false);
    }
  }

  const currentStageIndex = complaint
    ? STATUS_SEQUENCE.indexOf(complaint.status)
    : -1;
  const trimmedNotesLength = getResolutionNotesTrimmedLength(resolutionNotes);

  return (
    <div className="space-y-6">
      <Link href="/officer/complaints" className="inline-block">
        <Button variant="ghost" size="sm">
          <ArrowLeft className="h-4 w-4" />
          {t.common.backToComplaints}
        </Button>
      </Link>

      {loading ? (
        <Card className="border-[#DCD8CD] bg-[#FFFDF8]">
          <CardContent
            className="space-y-4 p-6"
            aria-label={t.citizen.detailLoading}
          >
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-8 w-64" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-64 w-full rounded-xl" />
          </CardContent>
        </Card>
      ) : error || !complaint ? (
        <Card className="border-[#DCD8CD] bg-[#FFFDF8]">
          <CardContent className="p-6">
            <EmptyState
              icon={<AlertCircle className="h-6 w-6" />}
              title={t.citizen.complaintNotFound}
              description={error || t.citizen.complaintNotFound}
              action={
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Button variant="outline" size="sm" onClick={fetchDetail}>
                    <RefreshCw className="h-4 w-4" />
                    {t.common.retry}
                  </Button>
                  <Link href="/officer/complaints">
                    <Button variant="secondary" size="sm">
                      {t.common.backToComplaints}
                    </Button>
                  </Link>
                </div>
              }
            />
          </CardContent>
        </Card>
      ) : (
        <>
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
            <CardHeader className="flex flex-col justify-between gap-4 border-b border-[#DCD8CD]/70 pb-5 sm:flex-row sm:items-center">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-[#1E6F64]">
                    {complaint.complaintId}
                  </span>
                  <Badge
                    variant={
                      complaint.priority === "critical" ||
                      complaint.priority === "high"
                        ? "danger"
                        : complaint.priority === "medium"
                          ? "warning"
                          : "secondary"
                    }
                  >
                    {translatePriority(locale, complaint.priority)}
                  </Badge>
                  {(complaint.isDemoZone || complaint.isDemoWardFallback) && (
                    <Badge variant="gold">{t.statuses.demoZoneBadge}</Badge>
                  )}
                </div>
                <CardTitle className="font-serif text-xl font-bold text-[#0F382F] sm:text-2xl">
                  {translateCategory(locale, complaint.category)}
                </CardTitle>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <Badge
                  variant={
                    complaint.status === "resolved"
                      ? "success"
                      : complaint.status === "pending"
                        ? "warning"
                        : "secondary"
                  }
                >
                  {translateStatus(locale, complaint.status)}
                </Badge>
                {complaint.status === "pending" && (
                  <Button
                    variant="terracotta"
                    size="sm"
                    onClick={handleStartWork}
                    disabled={updating}
                  >
                    <Play className="h-4 w-4" />
                    {updating ? t.officer.updatingStatus : t.officer.startWork}
                  </Button>
                )}
              </div>
            </CardHeader>

            <CardContent className="space-y-5 pt-5">
              {/* Clear operational progression strip */}
              <div className="grid grid-cols-3 gap-2 rounded-xl border border-[#DCD8CD] bg-[#EEEAE0]/55 p-2.5">
                {STATUS_SEQUENCE.map((stage, idx) => {
                  const completed = idx <= currentStageIndex;
                  const active = idx === currentStageIndex;
                  return (
                    <div
                      key={stage}
                      className={`rounded-lg px-2.5 py-2 text-center text-xs font-semibold transition-colors ${
                        active
                          ? "bg-[#0F382F] text-white"
                          : completed
                            ? "bg-[#1E6F64]/15 text-[#0F382F]"
                            : "text-[#6A7E78]"
                      }`}
                    >
                      {idx + 1}. {translateStatus(locale, stage)}
                    </div>
                  );
                })}
              </div>

              <p className="text-sm leading-relaxed text-[#0F382F]">
                {complaint.description}
              </p>

              <div className="flex flex-wrap gap-4 text-xs text-[#455F59]">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-[#1E6F64]" />
                  {complaint.location.coordinates[1].toFixed(6)},{" "}
                  {complaint.location.coordinates[0].toFixed(6)}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-[#1E6F64]" />
                  {new Date(complaint.createdAt).toLocaleString(dateLocale)}
                </span>
                {complaint.wardName && (
                  <span className="rounded-md border border-[#DCD8CD] bg-[#EEEAE0]/70 px-2 py-0.5 text-[11px] font-medium text-[#0F382F]">
                    {t.officer.wardLabel}: {complaint.wardName}
                  </span>
                )}
              </div>

              {complaint.status !== "resolved" && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#455F59]">
                    {t.citizen.beforeEvidence}
                  </p>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={complaint.beforeImage}
                    alt={t.officer.citizenEvidenceAlt}
                    className="max-h-96 w-full rounded-xl border border-[#DCD8CD] bg-[#EEEAE0] object-cover"
                  />
                </div>
              )}
            </CardContent>
          </Card>

          {complaint.status === "in_progress" && (
            <Card className="border-[#DCD8CD] bg-[#FFFDF8]">
              <CardHeader className="border-b border-[#DCD8CD]/70 pb-4">
                <CardTitle className="flex items-center gap-2 text-lg text-[#0F382F]">
                  <CheckCircle2 className="h-5 w-5 text-[#1E6F64]" />
                  {t.officer.uploadResolutionTitle}
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-5">
                <form
                  onSubmit={handleResolveSubmit}
                  noValidate
                  className="space-y-5"
                >
                  <div className="space-y-2">
                    <label
                      className="block text-sm font-medium text-[#0F382F]"
                      htmlFor="after-photo"
                    >
                      {t.officer.afterPhotoLabel}
                    </label>
                    <label
                      htmlFor="after-photo"
                      className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#DCD8CD] bg-[#F6F4EE]/75 p-6 text-center transition-colors hover:border-[#1E6F64]"
                    >
                      <Camera className="h-6 w-6 text-[#1E6F64]" />
                      <span className="max-w-full break-all text-sm font-medium text-[#0F382F]">
                        {afterFile ? afterFile.name : t.officer.selectAfterPhoto}
                      </span>
                      <input
                        id="after-photo"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleAfterImageChange}
                        className="hidden"
                      />
                    </label>
                    {afterPreview && (
                      <div className="overflow-hidden rounded-xl border border-[#DCD8CD] bg-[#EEEAE0]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={afterPreview}
                          alt={t.officer.afterPreviewAlt}
                          className="max-h-64 w-full object-cover"
                        />
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <label
                      className="block text-sm font-medium text-[#0F382F]"
                      htmlFor="res-notes"
                    >
                      {t.officer.resolutionNotesLabel}
                    </label>
                    <textarea
                      id="res-notes"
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
                      className="w-full rounded-xl border border-[#DCD8CD] bg-[#FFFDF8] px-3.5 py-2.5 text-sm leading-relaxed text-[#0F382F] placeholder:text-[#6A7E78] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E6F64]"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6A7E78]">
                      <span>{t.officer.resolutionNotesHint}</span>
                      <span className="tabular-nums">
                        {trimmedNotesLength} / {MAX_RESOLUTION_NOTES_LENGTH}
                      </span>
                    </div>
                    {notesError && (
                      <p
                        role="alert"
                        className="text-xs font-medium text-[#8F351F]"
                      >
                        {notesError}
                      </p>
                    )}
                  </div>

                  <label className="flex items-start gap-2.5 text-sm text-[#0F382F]">
                    <input
                      type="checkbox"
                      checked={confirmed}
                      onChange={(e) => setConfirmed(e.target.checked)}
                      required
                      className="mt-1 h-4 w-4 rounded border-[#DCD8CD] accent-[#1E6F64]"
                    />
                    <span className="leading-relaxed">
                      {t.officer.resolutionConfirm}
                    </span>
                  </label>

                  {resolving && (
                    <div className="space-y-1.5" aria-live="polite">
                      <div className="flex justify-between text-xs text-[#455F59]">
                        <span>{t.officer.progressLabel}</span>
                        <span className="tabular-nums">{uploadProgress}%</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[#EEEAE0]">
                        <div
                          className="h-full bg-[#1E6F64] transition-all duration-300"
                          style={{ width: `${uploadProgress}%` }}
                        />
                      </div>
                    </div>
                  )}

                  <Button
                    type="submit"
                    variant="terracotta"
                    disabled={resolving || !afterFile || !confirmed}
                  >
                    {resolving
                      ? t.officer.submittingResolution
                      : t.officer.submitResolution}
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}

          {complaint.status === "resolved" && complaint.afterImage && (
            <BeforeAfterComparison
              beforeImage={complaint.beforeImage}
              afterImage={complaint.afterImage}
              createdAt={complaint.createdAt}
              resolvedAt={complaint.resolvedAt}
              resolutionNotes={complaint.resolutionNotes}
            />
          )}

          <ProcessingTimeline complaint={complaint} viewerRole="officer" />

          {complaint.statusHistory?.length > 0 && (
            <Card className="border-[#DCD8CD] bg-[#FFFDF8]">
              <CardHeader className="border-b border-[#DCD8CD]/70 pb-4">
                <CardTitle className="text-base text-[#0F382F]">
                  {t.citizen.statusHistoryTitle}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3.5 pt-5">
                {complaint.statusHistory.map((entry, idx) => (
                  <div
                    key={idx}
                    className="flex flex-col justify-between gap-2 border-l-2 border-[#1E6F64] pl-3.5 text-sm sm:flex-row sm:items-start sm:gap-3"
                  >
                    <div>
                      <p className="font-semibold text-[#0F382F]">
                        {translateStatus(locale, entry.status)}
                      </p>
                      {entry.note && (
                        <p className="text-xs leading-relaxed text-[#455F59]">
                          {entry.note}
                        </p>
                      )}
                    </div>
                    <span className="shrink-0 text-xs text-[#6A7E78]">
                      {new Date(entry.timestamp).toLocaleString(dateLocale)}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}

function OfficerDetailFallback() {
  const { t } = useLanguage();
  return (
    <div className="min-h-screen bg-[#F6F4EE] p-8 text-sm text-[#455F59]">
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
