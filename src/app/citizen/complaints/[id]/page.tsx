"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  MapPin,
  RefreshCw,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { BeforeAfterComparison } from "@/components/BeforeAfterComparison";
import { ComplaintStatusBadges } from "@/components/ComplaintStatusBadge";
import { useLanguage } from "@/components/LanguageProvider";
import { ProcessingTimeline } from "@/components/ProcessingTimeline";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError, complaintsApi } from "@/lib/api";
import { resolveCitizenComplaintStatus } from "@/lib/complaintStatus";
import { translateCategory, translateStatus } from "@/lib/i18n";
import {
  localizeApiError,
  localizeManualReviewReason,
  localizeStatusHistoryNote,
} from "@/lib/i18n/dynamicHelpers";
import { getSocket } from "@/lib/socket";
import type { Complaint } from "@/types/complaint";

function ComplaintDetailContent() {
  const params = useParams<{ id: string }>();
  const { refreshAuth } = useAuth();
  const { locale, t } = useLanguage();
  const localeRef = useRef(locale);
  const notFoundRef = useRef(t.citizen.complaintNotFound);

  useEffect(() => {
    localeRef.current = locale;
    notFoundRef.current = t.citizen.complaintNotFound;
  }, [locale, t.citizen.complaintNotFound]);
  const [complaint, setComplaint] = useState<Complaint | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const dateLocale = locale === "hi" ? "hi-IN" : "en-IN";

  const fetchComplaint = useCallback(async () => {
    try {
      const res = await complaintsApi.getById(params.id);
      setComplaint(res.data.complaint);
      setError(null);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        void refreshAuth();
        return;
      }
      const message = localizeApiError(
        localeRef.current,
        err,
        notFoundRef.current
      );
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [params.id, refreshAuth]);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await complaintsApi.getById(params.id);
        if (!active) return;
        setComplaint(res.data.complaint);
        setError(null);
      } catch (err) {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401) {
          void refreshAuth();
          return;
        }
        const message = localizeApiError(
          localeRef.current,
          err,
          notFoundRef.current
        );
        setError(message);
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();

    const socket = getSocket();
    let sawInitialConnect = socket.connected;
    const onConnect = () => {
      if (!sawInitialConnect) {
        sawInitialConnect = true;
        return;
      }
      void load();
    };
    const onComplaintEvent = (payload: { mongoId?: string }) => {
      if (!payload?.mongoId || payload.mongoId === params.id) {
        void load();
      }
    };
    socket.on("connect", onConnect);
    socket.on("complaint.assigned", onComplaintEvent);
    socket.on("complaint.manual_review_required", onComplaintEvent);
    socket.on("complaint.status_updated", onComplaintEvent);

    return () => {
      active = false;
      socket.off("connect", onConnect);
      socket.off("complaint.assigned", onComplaintEvent);
      socket.off("complaint.manual_review_required", onComplaintEvent);
      socket.off("complaint.status_updated", onComplaintEvent);
    };
  }, [params.id, refreshAuth]);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
        <Link href="/citizen/dashboard" className="inline-block">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="h-4 w-4" />
            {t.common.backToDashboard}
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
              <Skeleton className="h-20 w-full" />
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
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setLoading(true);
                        void fetchComplaint();
                      }}
                    >
                      <RefreshCw className="h-4 w-4" />
                      {t.common.retry}
                    </Button>
                    <Link href="/citizen/dashboard">
                      <Button variant="secondary" size="sm">
                        {t.common.backToDashboard}
                      </Button>
                    </Link>
                  </div>
                }
              />
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            <Card className="border-[#DCD8CD] bg-[#FFFDF8]">
              <CardHeader className="flex flex-col justify-between gap-3 border-b border-[#DCD8CD]/70 pb-5 sm:flex-row sm:items-center">
                <div className="space-y-1">
                  <span className="font-mono text-xs font-semibold text-[#1E6F64]">
                    {complaint.complaintId}
                  </span>
                  <CardTitle className="font-serif text-xl font-bold text-[#0F382F] sm:text-2xl">
                    {translateCategory(locale, complaint.category)}
                  </CardTitle>
                </div>
                <ComplaintStatusBadges complaint={complaint} />
              </CardHeader>

              <CardContent className="space-y-5 pt-5">
                {(() => {
                  const statusInfo = resolveCitizenComplaintStatus(complaint);
                  return (
                    <>
                      {statusInfo.manualReviewReason && (
                        <div className="rounded-xl border border-[#B38734]/35 bg-[#B38734]/12 p-3.5 text-xs leading-relaxed text-[#6F5014]">
                          <span className="font-semibold">
                            {t.citizen.adminReviewPrefix}
                          </span>{" "}
                          {localizeManualReviewReason(
                            locale,
                            statusInfo.manualReviewReason
                          )}
                        </div>
                      )}
                      {statusInfo.isDemoRouting && (
                        <div className="rounded-xl border border-[#DCD8CD] bg-[#EEEAE0]/70 p-3.5 text-xs leading-relaxed text-[#354B46]">
                          <span className="font-semibold text-[#0F382F]">
                            {t.citizen.demoNoticePrefix}
                          </span>{" "}
                          {complaint.isDemoWardFallback
                            ? t.citizen.demoFallbackNotice
                            : t.citizen.demoZoneNotice}
                        </div>
                      )}
                    </>
                  );
                })()}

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
                    {t.common.submitted}{" "}
                    {new Date(complaint.createdAt).toLocaleString(dateLocale)}
                  </span>
                </div>

                {complaint.afterImage ? (
                  <BeforeAfterComparison
                    beforeImage={complaint.beforeImage}
                    afterImage={complaint.afterImage}
                    createdAt={complaint.createdAt}
                    resolvedAt={complaint.resolvedAt}
                    resolutionNotes={complaint.resolutionNotes}
                  />
                ) : (
                  <div className="space-y-2 pt-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#455F59]">
                      {t.citizen.beforeEvidence}
                    </p>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={complaint.beforeImage}
                      alt={t.citizen.beforeEvidence}
                      loading="lazy"
                      decoding="async"
                      className="max-h-96 w-full rounded-xl border border-[#DCD8CD] bg-[#EEEAE0] object-cover"
                    />
                  </div>
                )}
              </CardContent>
            </Card>

            <ProcessingTimeline complaint={complaint} viewerRole="citizen" />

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
                          {localizeStatusHistoryNote(locale, entry.note)}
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
          </div>
        )}
    </div>
  );
}

function DetailFallback() {
  const { t } = useLanguage();
  return (
    <div className="min-h-screen bg-[#F6F4EE] p-8 text-sm text-[#455F59]">
      {t.citizen.detailLoading}
    </div>
  );
}

export default function ComplaintDetailPage() {
  return (
    <Suspense fallback={<DetailFallback />}>
      <ComplaintDetailContent />
    </Suspense>
  );
}
