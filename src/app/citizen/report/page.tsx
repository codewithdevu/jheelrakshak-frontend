"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Crosshair,
  Loader2,
  MapPin,
  UploadCloud,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { CitizenNav } from "@/components/CitizenNav";
import { useLanguage } from "@/components/LanguageProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { ApiError, complaintsApi } from "@/lib/api";
import { translateCategory } from "@/lib/i18n";
import { localizeGeolocationError } from "@/lib/i18n/citizenHelpers";
import { COMPLAINT_CATEGORIES, ComplaintCategory } from "@/types/complaint";

function MapFallback() {
  const { t } = useLanguage();
  return (
    <div className="flex h-64 w-full items-center justify-center rounded-xl border border-[#DCD8CD] bg-[#EEEAE0]/70 text-sm text-[#455F59]">
      {t.common.loading}
    </div>
  );
}

const LocationPickerMap = dynamic(
  () => import("@/components/LocationPickerMap"),
  {
    ssr: false,
    loading: () => <MapFallback />,
  }
);

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export default function ReportIssuePage() {
  const router = useRouter();
  const { refreshAuth } = useAuth();
  const { locale, t } = useLanguage();
  const { pushToast } = useToast();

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
      setError(t.citizen.invalidFormatError);
      e.target.value = "";
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setError(t.citizen.maxFileSizeError);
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
      setGpsError(t.citizen.gpsUnsupportedError);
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
        setGpsError(localizeGeolocationError(err.code, t));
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

    if (description.trim().length < 10) {
      setError(t.citizen.shortDescriptionError);
      return;
    }

    if (!imageFile) {
      setError(t.citizen.missingPhotoError);
      return;
    }

    if (latitude === null || longitude === null) {
      setError(t.citizen.missingGpsError);
      return;
    }

    setSubmitting(true);
    setUploadProgress(0);

    try {
      const formData = new FormData();
      formData.append("category", category);
      formData.append("description", description.trim());
      formData.append("latitude", String(latitude));
      formData.append("longitude", String(longitude));
      formData.append("image", imageFile);

      const res = await complaintsApi.create(formData, (percent) => {
        setUploadProgress(percent);
      });
      pushToast({
        title: t.citizen.submitSuccessToast,
        tone: "success",
      });
      router.push(`/citizen/complaints/${res.data.complaint._id}`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        void refreshAuth();
        return;
      }
      const message =
        err instanceof Error ? err.message : t.common.unavailable;
      setError(message);
      setUploadProgress(0);
    } finally {
      setSubmitting(false);
    }
  }

  const hasPinnedLocation = latitude !== null && longitude !== null;

  return (
    <div className="min-h-screen bg-[#F6F4EE] text-[#0F382F]">
      <CitizenNav />
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <Card className="border-[#DCD8CD] bg-[#FFFDF8]">
          <CardHeader className="border-b border-[#DCD8CD]/70 pb-5">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#1E6F64]">
              {t.meta.civicEdition}
            </p>
            <CardTitle className="font-serif text-2xl font-bold text-[#0F382F] sm:text-3xl">
              {t.citizen.reportTitle}
            </CardTitle>
            <p className="text-sm leading-relaxed text-[#455F59]">
              {t.citizen.reportSubtitle}
            </p>
          </CardHeader>

          <CardContent className="pt-6">
            <form onSubmit={handleSubmit} noValidate className="space-y-8">
              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-[#B85338]/35 bg-[#B85338]/10 p-3.5 text-sm text-[#8F351F]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <section className="space-y-4">
                <h2 className="border-b border-[#DCD8CD]/70 pb-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#455F59]">
                  {t.citizen.reportStep1Label}
                </h2>

                <div className="space-y-2">
                  <label
                    className="block text-sm font-medium text-[#0F382F]"
                    htmlFor="category"
                  >
                    {t.citizen.categoryField}
                  </label>
                  <select
                    id="category"
                    name="category"
                    value={category}
                    onChange={(e) =>
                      setCategory(e.target.value as ComplaintCategory)
                    }
                    className="flex h-10 w-full rounded-xl border border-[#DCD8CD] bg-[#FFFDF8] px-3 py-2 text-sm text-[#0F382F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E6F64]"
                  >
                    {COMPLAINT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {translateCategory(locale, cat)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <label
                    className="block text-sm font-medium text-[#0F382F]"
                    htmlFor="description"
                  >
                    {t.citizen.descriptionField}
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
                    placeholder={t.citizen.descriptionPlaceholder}
                    className="w-full rounded-xl border border-[#DCD8CD] bg-[#FFFDF8] px-3.5 py-2.5 text-sm leading-relaxed text-[#0F382F] placeholder:text-[#6A7E78] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E6F64]"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6A7E78]">
                    <span>{t.citizen.descriptionHint}</span>
                    <span className="tabular-nums">
                      {description.trim().length} / 2000
                    </span>
                  </div>
                </div>
              </section>

              <section className="space-y-3">
                <h2 className="border-b border-[#DCD8CD]/70 pb-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#455F59]">
                  {t.citizen.reportStep2Label}
                </h2>

                <div className="space-y-2">
                  <span className="block text-sm font-medium text-[#0F382F]">
                    {t.citizen.photoField}
                  </span>
                  <label
                    htmlFor="photo"
                    className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#DCD8CD] bg-[#F6F4EE]/75 p-6 text-center transition-colors hover:border-[#1E6F64]"
                  >
                    <Camera className="h-7 w-7 text-[#1E6F64]" />
                    <span className="max-w-full break-all text-sm font-medium text-[#0F382F]">
                      {imageFile
                        ? `${t.citizen.photoSelectedLabel} ${imageFile.name}`
                        : t.citizen.photoTapHint}
                    </span>
                    {imageFile && (
                      <span className="text-xs text-[#6A7E78]">
                        {t.citizen.changePhotoHint}
                      </span>
                    )}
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
                    <div className="mt-3 overflow-hidden rounded-xl border border-[#DCD8CD] bg-[#EEEAE0]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={imagePreview}
                        alt={t.citizen.photoField}
                        className="max-h-64 w-full object-cover"
                      />
                    </div>
                  )}
                </div>
              </section>

              <section className="space-y-3">
                <h2 className="border-b border-[#DCD8CD]/70 pb-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#455F59]">
                  {t.citizen.reportStep3Label}
                </h2>

                <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                  <span className="text-sm font-medium text-[#0F382F]">
                    {t.citizen.gpsField}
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
                    {gpsLoading
                      ? t.citizen.detectingGps
                      : t.citizen.detectLocation}
                  </Button>
                </div>

                {gpsError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-[#B38734]/35 bg-[#B38734]/12 p-3 text-xs leading-relaxed text-[#6F5014]"
                  >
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

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#455F59]">
                  <span className="inline-flex items-center gap-1.5">
                    {hasPinnedLocation ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#1E6F64]" />
                    ) : (
                      <MapPin className="h-3.5 w-3.5 text-[#1E6F64]" />
                    )}
                    {hasPinnedLocation
                      ? `${t.common.coordinates}: ${latitude}, ${longitude}`
                      : t.citizen.gpsHint}
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {hasPinnedLocation && (
                      <span className="rounded-full border border-[#1E6F64]/25 bg-[#1E6F64]/10 px-2.5 py-0.5 font-medium text-[#0F382F]">
                        {t.citizen.gpsSelectedStatus}
                      </span>
                    )}
                    {accuracy !== null && (
                      <span className="rounded-full border border-[#DCD8CD] bg-[#EEEAE0] px-2.5 py-0.5 font-medium text-[#0F382F]">
                        {t.citizen.accuracyPrefix} ±{accuracy} m
                      </span>
                    )}
                  </div>
                </div>
              </section>

              {submitting && (
                <div className="space-y-1.5" aria-live="polite">
                  <div className="flex justify-between text-xs text-[#455F59]">
                    <span>{t.citizen.uploadingStatus}</span>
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
                size="lg"
                className="w-full"
                disabled={submitting}
              >
                <UploadCloud className="h-4 w-4" />
                {submitting
                  ? t.citizen.submittingComplaint
                  : t.citizen.submitComplaint}
              </Button>
            </form>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
