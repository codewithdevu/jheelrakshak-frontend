"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Calendar, Camera, CheckCircle2, MapPin, Play } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { BeforeAfterComparison } from "@/components/BeforeAfterComparison";
import { ProcessingTimeline } from "@/components/ProcessingTimeline";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ApiError, complaintsApi } from "@/lib/api";
import { Complaint } from "@/types/complaint";

function OfficerComplaintDetailContent() {
  const params = useParams<{ id: string }>();
  const { refreshAuth } = useAuth();
  const [complaint, setComplaint] = useState<Complaint | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [afterFile, setAfterFile] = useState<File | null>(null);
  const [afterPreview, setAfterPreview] = useState<string | null>(null);
  const [resolutionNotes, setResolutionNotes] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  useEffect(() => {
    let active = true;
    complaintsApi
      .getById(params.id)
      .then((res) => {
        if (active) setComplaint(res.data.complaint);
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401) {
          void refreshAuth();
          return;
        }
        setError(
          err instanceof Error ? err.message : "Failed to load complaint"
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
    setError(null);
    try {
      const res = await complaintsApi.updateStatus(
        complaint._id,
        "in_progress",
        "Officer started field inspection"
      );
      setComplaint(res.data.complaint);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        void refreshAuth();
        return;
      }
      setError(err instanceof Error ? err.message : "Failed to update status");
    } finally {
      setUpdating(false);
    }
  }

  function handleAfterImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Invalid image format. Only JPEG, PNG, or WebP allowed.");
      e.target.value = "";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Image file size must not exceed 5 MB.");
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
    setResolving(true);
    setUploadProgress(0);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("image", afterFile);
      formData.append("resolutionNotes", resolutionNotes);
      const res = await complaintsApi.resolve(
        complaint._id,
        formData,
        (pct) => setUploadProgress(pct)
      );
      setComplaint(res.data.complaint);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        void refreshAuth();
        return;
      }
      setError(err instanceof Error ? err.message : "Failed to resolve complaint");
      setUploadProgress(0);
    } finally {
      setResolving(false);
    }
  }

  return (
      <div className="space-y-6">
        <Link href="/officer/complaints">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="h-4 w-4" />
            Back to Complaints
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
          <Card>
            <CardHeader className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <span className="font-mono text-xs font-semibold text-[#237C70]">
                  {complaint.complaintId}
                </span>
                <CardTitle className="mt-1">{complaint.category}</CardTitle>
              </div>
              <div className="flex items-center gap-3">
                <span className="rounded-full bg-[#DCEBE3] px-3 py-1 text-xs font-semibold uppercase text-[#123D32]">
                  {complaint.status.replace("_", " ")}
                </span>
                {complaint.status === "pending" && (
                  <Button
                    size="sm"
                    onClick={handleStartWork}
                    disabled={updating}
                  >
                    <Play className="h-4 w-4" />
                    {updating ? "Updating..." : "Start Work"}
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm leading-relaxed">{complaint.description}</p>
              <div className="flex flex-wrap gap-4 text-xs text-[#4A635C]">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-[#237C70]" />
                  {complaint.location.coordinates[1].toFixed(6)},{" "}
                  {complaint.location.coordinates[0].toFixed(6)}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 text-[#237C70]" />
                  {new Date(complaint.createdAt).toLocaleString()}
                </span>
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={complaint.beforeImage}
                alt="Citizen evidence"
                className="max-h-96 w-full rounded-lg border border-[#D5E0D9] object-cover"
              />
            </CardContent>
          </Card>
        )}

        {complaint && complaint.status === "in_progress" && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <CheckCircle2 className="h-5 w-5 text-[#237C70]" />
                Upload Resolution Evidence
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleResolveSubmit} className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium" htmlFor="after-photo">
                    After-Cleanup Photograph (JPEG, PNG, WebP • Max 5 MB)
                  </label>
                  <label
                    htmlFor="after-photo"
                    className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-[#D5E0D9] bg-[#F4F5EF]/60 p-6 text-center hover:border-[#237C70]"
                  >
                    <Camera className="h-6 w-6 text-[#237C70]" />
                    <span className="text-sm font-medium">
                      {afterFile ? afterFile.name : "Select after-cleanup photo"}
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
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={afterPreview}
                      alt="After cleanup preview"
                      className="max-h-64 w-full rounded-lg border border-[#D5E0D9] object-cover"
                    />
                  )}
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium" htmlFor="res-notes">
                    Resolution Notes
                  </label>
                  <textarea
                    id="res-notes"
                    required
                    minLength={10}
                    maxLength={2000}
                    rows={3}
                    value={resolutionNotes}
                    onChange={(e) => setResolutionNotes(e.target.value)}
                    placeholder="Describe the cleanup or corrective action taken..."
                    className="w-full rounded-lg border border-[#D5E0D9] bg-white px-3 py-2 text-sm text-[#123D32]"
                  />
                </div>

                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={confirmed}
                    onChange={(e) => setConfirmed(e.target.checked)}
                    required
                  />
                  <span>
                    I confirm the issue has been resolved and the uploaded photo is accurate.
                  </span>
                </label>

                {resolving && (
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#DCEBE3]">
                    <div
                      className="h-full bg-[#237C70] transition-all"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                )}

                <Button
                  type="submit"
                  disabled={resolving || !afterFile || !confirmed}
                >
                  {resolving ? "Submitting Resolution..." : "Mark as Resolved"}
                </Button>
              </form>
            </CardContent>
          </Card>
        )}

        {complaint && complaint.status === "resolved" && complaint.afterImage && (
          <BeforeAfterComparison
            beforeImage={complaint.beforeImage}
            afterImage={complaint.afterImage}
            createdAt={complaint.createdAt}
            resolvedAt={complaint.resolvedAt}
            resolutionNotes={complaint.resolutionNotes}
          />
        )}

        {complaint && (
          <>
            <ProcessingTimeline complaint={complaint} viewerRole="officer" />
            {complaint.statusHistory?.length > 0 && (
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
            )}
          </>
        )}
      </div>
  );
}

export default function OfficerComplaintDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F4F5EF] p-8 text-sm text-[#4A635C]">
          Loading complaint details...
        </div>
      }
    >
      <OfficerComplaintDetailContent />
    </Suspense>
  );
}
