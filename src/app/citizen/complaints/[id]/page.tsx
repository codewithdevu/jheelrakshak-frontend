"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Calendar, MapPin } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { BeforeAfterComparison } from "@/components/BeforeAfterComparison";
import { CitizenNav } from "@/components/CitizenNav";
import { ComplaintStatusBadges } from "@/components/ComplaintStatusBadge";
import { ProcessingTimeline } from "@/components/ProcessingTimeline";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ApiError, complaintsApi } from "@/lib/api";
import { resolveCitizenComplaintStatus } from "@/lib/complaintStatus";
import { getSocket } from "@/lib/socket";
import { Complaint } from "@/types/complaint";

function ComplaintDetailContent() {
  const params = useParams<{ id: string }>();
  const { refreshAuth } = useAuth();
  const [complaint, setComplaint] = useState<Complaint | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await complaintsApi.getById(params.id);
        if (!active) return;
        setComplaint(res.data.complaint);
      } catch (err) {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401) {
          void refreshAuth();
          return;
        }
        const message = err instanceof Error ? err.message : "Failed to load complaint";
        setError(message);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();

    const socket = getSocket();
    const onComplaintEvent = (payload: { mongoId?: string }) => {
      if (!payload?.mongoId || payload.mongoId === params.id) {
        load();
      }
    };
    socket.on("connect", load);
    socket.on("complaint.assigned", onComplaintEvent);
    socket.on("complaint.manual_review_required", onComplaintEvent);
    socket.on("complaint.status_updated", onComplaintEvent);

    return () => {
      active = false;
      socket.off("connect", load);
      socket.off("complaint.assigned", onComplaintEvent);
      socket.off("complaint.manual_review_required", onComplaintEvent);
      socket.off("complaint.status_updated", onComplaintEvent);
    };
  }, [params.id, refreshAuth]);

  return (
    <div className="min-h-screen bg-[#F4F5EF] text-[#123D32]">
      <CitizenNav />
      <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
        <Link href="/citizen/dashboard">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="h-4 w-4" />
            Back to Dashboard
          </Button>
        </Link>

        {loading ? (
          <Card>
            <CardContent className="p-6 text-sm text-[#4A635C]">
              Loading complaint details...
            </CardContent>
          </Card>
        ) : error || !complaint ? (
          <Card>
            <CardContent className="p-6 text-sm text-[#B91C1C]">
              {error || "Complaint not found"}
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            <Card>
              <CardHeader className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                <div>
                  <span className="font-mono text-xs font-semibold text-[#237C70]">
                    {complaint.complaintId}
                  </span>
                  <CardTitle className="mt-1">{complaint.category}</CardTitle>
                </div>
                <ComplaintStatusBadges complaint={complaint} />
              </CardHeader>
              <CardContent className="space-y-4">
                {(() => {
                  const statusInfo = resolveCitizenComplaintStatus(complaint);
                  return (
                    <>
                      {statusInfo.manualReviewReason && (
                        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                          <span className="font-semibold">Administrative Review:</span>{" "}
                          {statusInfo.manualReviewReason}
                        </div>
                      )}
                      {statusInfo.isDemoRouting && (
                        <div className="rounded-lg border border-[#D5E0D9] bg-[#DCEBE3]/40 p-3 text-xs text-[#123D32]">
                          <span className="font-semibold">Demonstration Zone Notice:</span>{" "}
                          {complaint.isDemoWardFallback
                            ? "Matched illustrative demonstration fallback boundaries because municipal wards are not yet configured (not an official municipal ward assignment)."
                            : "Routed within a configured demonstration zone boundary (not an official municipal ward assignment)."}
                        </div>
                      )}
                    </>
                  );
                })()}
                <p className="text-sm leading-relaxed text-[#123D32]">
                  {complaint.description}
                </p>

                <div className="flex flex-wrap gap-4 text-xs text-[#4A635C]">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-[#237C70]" />
                    {complaint.location.coordinates[1].toFixed(6)},{" "}
                    {complaint.location.coordinates[0].toFixed(6)}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5 text-[#237C70]" />
                    Submitted {new Date(complaint.createdAt).toLocaleString()}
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
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#4A635C]">
                      Before Evidence
                    </p>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={complaint.beforeImage}
                      alt="Reported environmental issue"
                      className="max-h-96 w-full rounded-lg border border-[#D5E0D9] object-cover"
                    />
                  </div>
                )}
              </CardContent>
            </Card>

            <ProcessingTimeline complaint={complaint} viewerRole="citizen" />

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Status History</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {complaint.statusHistory.map((entry, idx) => (
                  <div
                    key={idx}
                    className="flex items-start justify-between border-l-2 border-[#237C70] pl-3 text-sm"
                  >
                    <div>
                      <p className="font-medium capitalize">
                        {entry.status.replace("_", " ")}
                      </p>
                      {entry.note && (
                        <p className="text-xs text-[#4A635C]">{entry.note}</p>
                      )}
                    </div>
                    <span className="text-xs text-[#4A635C]">
                      {new Date(entry.timestamp).toLocaleString()}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        )}
      </main>
    </div>
  );
}

export default function ComplaintDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F4F5EF] p-8 text-sm text-[#4A635C]">
          Loading complaint details...
        </div>
      }
    >
      <ComplaintDetailContent />
    </Suspense>
  );
}
