"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Camera,
  Crosshair,
  Loader2,
  MapPin,
  UploadCloud,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { CitizenNav } from "@/components/CitizenNav";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ApiError, complaintsApi } from "@/lib/api";
import { COMPLAINT_CATEGORIES, ComplaintCategory } from "@/types/complaint";

const LocationPickerMap = dynamic(
  () => import("@/components/LocationPickerMap"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-64 w-full items-center justify-center rounded-lg border border-[#D5E0D9] bg-[#DCEBE3]/30 text-sm text-[#4A635C]">
        Loading interactive map...
      </div>
    ),
  }
);

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export default function ReportIssuePage() {
  const router = useRouter();
  const { refreshAuth } = useAuth();
  const [category, setCategory] = useState<ComplaintCategory>(
    COMPLAINT_CATEGORIES[0]
  );
  const [description, setDescription] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  function handleImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_TYPES.has(file.type)) {
      setError("Invalid image format. Please select a JPEG, PNG, or WebP file.");
      e.target.value = "";
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setError("Image file size must not exceed 5 MB.");
      e.target.value = "";
      return;
    }

    setImageFile(file);
    const reader = new FileReader();
    reader.onloadend = () => setImagePreview(reader.result as string);
    reader.readAsDataURL(file);
  }

  function handleDetectLocation() {
    setGpsError(null);
    if (!("geolocation" in navigator)) {
      setGpsError("Geolocation is not supported by your browser. Please click on the map to pin the location.");
      return;
    }

    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(Number(pos.coords.latitude.toFixed(6)));
        setLongitude(Number(pos.coords.longitude.toFixed(6)));
        setAccuracy(Math.round(pos.coords.accuracy));
        setGpsLoading(false);
      },
      (err) => {
        setGpsLoading(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGpsError(
            "Location permission was denied. Please enable GPS or click directly on the map to place the pin."
          );
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          setGpsError(
            "Location information is unavailable. Please click on the map to pin the exact spot."
          );
        } else if (err.code === err.TIMEOUT) {
          setGpsError(
            "Location request timed out. Please try again or pin the location on the map."
          );
        } else {
          setGpsError("Unable to retrieve your location.");
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 0,
      }
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!imageFile) {
      setError("Please upload a photograph of the environmental issue.");
      return;
    }

    if (latitude === null || longitude === null) {
      setError("Please capture your GPS location or pin the location on the map.");
      return;
    }

    setSubmitting(true);
    setUploadProgress(0);

    try {
      const formData = new FormData();
      formData.append("category", category);
      formData.append("description", description);
      formData.append("latitude", String(latitude));
      formData.append("longitude", String(longitude));
      formData.append("image", imageFile);

      const res = await complaintsApi.create(formData, (percent) => {
        setUploadProgress(percent);
      });
      router.push(`/citizen/complaints/${res.data.complaint._id}`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        void refreshAuth();
        return;
      }
      const message = err instanceof Error ? err.message : "Submission failed";
      setError(message);
      setUploadProgress(0);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F4F5EF] text-[#123D32]">
      <CitizenNav />
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">Report an Environmental Issue</CardTitle>
            <p className="text-sm text-[#4A635C]">
              Submit a geo-tagged complaint with photo evidence for Udaipur&apos;s lakes and public spaces.
            </p>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              {error && (
                <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-[#B91C1C]">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="category">
                  Complaint Category
                </label>
                <select
                  id="category"
                  name="category"
                  value={category}
                  onChange={(e) =>
                    setCategory(e.target.value as ComplaintCategory)
                  }
                  className="flex h-10 w-full rounded-lg border border-[#D5E0D9] bg-white px-3 py-2 text-sm text-[#123D32] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#237C70]"
                >
                  {COMPLAINT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="description">
                  Description
                </label>
                <textarea
                  id="description"
                  name="description"
                  required
                  minLength={10}
                  maxLength={2000}
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the issue, nearby landmark, and severity..."
                  className="w-full rounded-lg border border-[#D5E0D9] bg-white px-3 py-2 text-sm text-[#123D32] placeholder:text-[#4A635C]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#237C70]"
                />
              </div>

              <div className="space-y-2">
                <span className="block text-sm font-medium">
                  Photograph Evidence (JPEG, PNG, WebP • Max 5 MB)
                </span>
                <label
                  htmlFor="photo"
                  className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-[#D5E0D9] bg-[#F4F5EF]/60 p-6 text-center transition-colors hover:border-[#237C70]"
                >
                  <Camera className="h-7 w-7 text-[#237C70]" />
                  <span className="text-sm font-medium">
                    {imageFile ? imageFile.name : "Tap to upload or take a photo"}
                  </span>
                  <input
                    id="photo"
                    name="image"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleImageChange}
                    className="hidden"
                  />
                </label>
                {imagePreview && (
                  <div className="mt-3 overflow-hidden rounded-lg border border-[#D5E0D9]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={imagePreview}
                      alt="Complaint preview"
                      className="max-h-64 w-full object-cover"
                    />
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                  <span className="text-sm font-medium">
                    GPS Location &amp; Map Preview
                  </span>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={handleDetectLocation}
                    disabled={gpsLoading}
                  >
                    {gpsLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Crosshair className="h-4 w-4" />
                    )}
                    {gpsLoading ? "Detecting GPS..." : "Detect Current Location"}
                  </Button>
                </div>

                {gpsError && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                    {gpsError}
                  </div>
                )}

                <LocationPickerMap
                  latitude={latitude}
                  longitude={longitude}
                  onChange={(lat, lng) => {
                    setLatitude(lat);
                    setLongitude(lng);
                    setAccuracy(null);
                  }}
                />

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4A635C]">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-[#237C70]" />
                    {latitude !== null && longitude !== null
                      ? `Coordinates: ${latitude}, ${longitude}`
                      : "Click on the map or use Detect Current Location"}
                  </span>
                  {accuracy !== null && (
                    <span className="rounded-full bg-[#DCEBE3] px-2.5 py-0.5 font-medium text-[#123D32]">
                      Accuracy: ±{accuracy} m
                    </span>
                  )}
                </div>
              </div>

              {submitting && (
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-[#4A635C]">
                    <span>Uploading evidence &amp; submitting complaint...</span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#DCEBE3]">
                    <div
                      className="h-full bg-[#237C70] transition-all duration-300"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}

              <Button
                type="submit"
                size="lg"
                className="w-full"
                disabled={submitting}
              >
                <UploadCloud className="h-4 w-4" />
                {submitting ? "Submitting Complaint..." : "Submit Complaint"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
