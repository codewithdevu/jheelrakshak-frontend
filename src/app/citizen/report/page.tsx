"use client";

import { useState } from "react";
import { preconnect } from "react-dom";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  Camera,
  CheckCircle2,
  ChevronDown,
  Crosshair,
  Loader2,
  MapPin,
  UploadCloud,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { useToast } from "@/components/ui/toast";
import { ApiError, complaintsApi } from "@/lib/api";
import { translateCategory } from "@/lib/i18n";
import { localizeGeolocationError } from "@/lib/i18n/citizenHelpers";
import { localizeApiError } from "@/lib/i18n/dynamicHelpers";
import {
  canSubmitReportLocation,
  formatLatLngPair,
  isCoarseGeolocationAccuracy,
  isWithinUdaipurJurisdiction,
} from "@/lib/jurisdiction";
import { getMapTilerKey } from "@/lib/mapStyle";
import { COMPLAINT_CATEGORIES, ComplaintCategory } from "@/types/complaint";

function MapFallback() {
  const { t } = useLanguage();
  return (
    <div className="flex h-64 w-full items-center justify-center rounded-2xl border border-[#123C3A]/10 bg-[#F7F8F3]/80 text-sm text-[#52636A]">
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

  if (getMapTilerKey()) {
    preconnect("https://api.maptiler.com", { crossOrigin: "anonymous" });
  }

  const [category, setCategory] = useState<ComplaintCategory>(
    COMPLAINT_CATEGORIES[0]
  );
  const [description, setDescription] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [locationConfirmed, setLocationConfirmed] = useState(false);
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
        setLocationConfirmed(false);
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

    const locationCheck = canSubmitReportLocation({
      latitude,
      longitude,
      locationConfirmed,
    });
    if (!locationCheck.allowed) {
      setError(
        locationCheck.reason === "missing_location"
          ? t.citizen.missingGpsError
          : t.citizen.locationConfirmError
      );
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
      const message = localizeApiError(locale, err, t.common.unavailable);
      setError(message);
      setUploadProgress(0);
    } finally {
      setSubmitting(false);
    }
  }

  const hasPinnedLocation = latitude !== null && longitude !== null;
  const formattedCoords = hasPinnedLocation
    ? formatLatLngPair(latitude, longitude)
    : "";
  const isCoarseAccuracy = isCoarseGeolocationAccuracy(accuracy);
  const isOutsideUdaipur =
    hasPinnedLocation && !isWithinUdaipurJurisdiction(latitude, longitude);

  return (
    <div className="mx-auto w-full max-w-3xl">
      <div className="overflow-hidden rounded-2xl border border-[#123C3A]/10 bg-white/85 backdrop-blur-md shadow-[0_8px_28px_-16px_rgba(18,60,58,0.16)]">
        <header className="space-y-1.5 border-b border-[#123C3A]/8 px-4 py-4 sm:px-7 sm:py-6">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#187C68]">
            {t.meta.civicEdition}
          </p>
          <h1 className="jr-sans text-2xl font-semibold tracking-tight text-[#123C3A] sm:text-3xl">
            {t.citizen.reportTitle}
          </h1>
          <p className="text-sm leading-relaxed text-[#52636A]">
            {t.citizen.reportSubtitle}
          </p>
        </header>

        <div className="p-4 sm:p-7">
          <form onSubmit={handleSubmit} noValidate className="space-y-8">
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-2xl border border-red-200/90 bg-red-50/90 p-3.5 text-sm text-[#B42318]"
              >
                <AlertCircle
                  className="mt-0.5 h-[18px] w-[18px] shrink-0"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>{error}</span>
              </div>
            )}

            <section className="space-y-4">
              <h2 className="jr-sans border-b border-[#123C3A]/8 pb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#52636A]">
                {t.citizen.reportStep1Label}
              </h2>

              <div className="space-y-1.5">
                <label
                  className="block text-sm font-medium text-[#123C3A]"
                  htmlFor="category"
                >
                  {t.citizen.categoryField}
                </label>
                <div className="relative flex items-center">
                  <select
                    id="category"
                    name="category"
                    value={category}
                    onChange={(e) =>
                      setCategory(e.target.value as ComplaintCategory)
                    }
                    className="h-11 w-full appearance-none rounded-xl border border-[#123C3A]/15 bg-white pl-3.5 pr-10 text-sm text-[#123C3A] transition-colors focus-visible:border-[#187C68] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]/20"
                  >
                    {COMPLAINT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {translateCategory(locale, cat)}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute right-3.5 h-4 w-4 shrink-0 text-[#52636A]"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  className="block text-sm font-medium text-[#123C3A]"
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
                  className="w-full rounded-xl border border-[#123C3A]/15 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-[#123C3A] placeholder:text-[#52636A]/65 transition-colors focus-visible:border-[#187C68] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]/20"
                />
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#52636A]/85">
                  <span>{t.citizen.descriptionHint}</span>
                  <span className="tabular-nums">
                    {description.trim().length} / 2000
                  </span>
                </div>
              </div>
            </section>

            <section className="space-y-3">
              <h2 className="jr-sans border-b border-[#123C3A]/8 pb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#52636A]">
                {t.citizen.reportStep2Label}
              </h2>

              <div className="space-y-2">
                <span className="block text-sm font-medium text-[#123C3A]">
                  {t.citizen.photoField}
                </span>
                <label
                  htmlFor="photo"
                  className="group flex cursor-pointer flex-col items-center justify-center gap-2.5 rounded-2xl border border-dashed border-[#123C3A]/20 bg-[linear-gradient(180deg,rgba(141,221,208,0.12)_0%,rgba(247,248,243,0.75)_100%)] p-4 text-center transition-colors hover:border-[#187C68]/60 hover:bg-[linear-gradient(180deg,rgba(141,221,208,0.2)_0%,rgba(247,248,243,0.85)_100%)] sm:p-6"
                >
                  <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-white text-[#187C68] shadow-sm transition-transform duration-200 group-hover:scale-105">
                    <Camera
                      className="h-5 w-5 shrink-0"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </span>
                  <span className="max-w-full break-all text-sm font-medium text-[#123C3A]">
                    {imageFile
                      ? `${t.citizen.photoSelectedLabel} ${imageFile.name}`
                      : t.citizen.photoTapHint}
                  </span>
                  {imageFile && (
                    <span className="text-xs text-[#52636A]">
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
                  <div className="mt-3 overflow-hidden rounded-2xl border border-[#123C3A]/10 bg-[#F7F8F3]">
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
              <h2 className="jr-sans border-b border-[#123C3A]/8 pb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#52636A]">
                {t.citizen.reportStep3Label}
              </h2>

              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                <span className="text-sm font-medium text-[#123C3A]">
                  {t.citizen.gpsField}
                </span>
                <button
                  type="button"
                  onClick={handleDetectLocation}
                  disabled={gpsLoading}
                  className="inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#187C68] px-4 text-xs font-medium text-white shadow-[0_8px_18px_-10px_rgba(24,124,104,0.65)] transition-colors hover:bg-[#123C3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-60"
                >
                  {gpsLoading ? (
                    <Loader2
                      className="h-4 w-4 shrink-0 animate-spin"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  ) : (
                    <Crosshair
                      className="h-4 w-4 shrink-0"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  )}
                  <span>
                    {gpsLoading
                      ? t.citizen.detectingGps
                      : t.citizen.detectLocation}
                  </span>
                </button>
              </div>

              {gpsError && (
                <div
                  role="alert"
                  className="rounded-xl border border-amber-200/90 bg-amber-50/90 p-3 text-xs leading-relaxed text-amber-800"
                >
                  {gpsError}
                </div>
              )}

              <div className="overflow-hidden rounded-2xl border border-[#123C3A]/10">
                <LocationPickerMap
                  latitude={latitude}
                  longitude={longitude}
                  onChange={(lat, lng) => {
                    setLatitude(lat);
                    setLongitude(lng);
                    setAccuracy(null);
                    setLocationConfirmed(false);
                  }}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#52636A]">
                <span className="inline-flex items-center gap-1.5">
                  {hasPinnedLocation ? (
                    <CheckCircle2
                      className="h-4 w-4 shrink-0 text-[#187C68]"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  ) : (
                    <MapPin
                      className="h-4 w-4 shrink-0 text-[#187C68]"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  )}
                  <span className="tabular-nums">
                    {hasPinnedLocation
                      ? `${t.common.coordinates}: ${latitude}, ${longitude}`
                      : t.citizen.gpsHint}
                  </span>
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {hasPinnedLocation && (
                    <span className="rounded-full border border-[#187C68]/25 bg-[#8DDDD0]/25 px-2.5 py-0.5 font-medium text-[#123C3A]">
                      {t.citizen.gpsSelectedStatus}
                    </span>
                  )}
                  {accuracy !== null && (
                    <span
                      className={`rounded-full border px-2.5 py-0.5 font-medium tabular-nums ${
                        isCoarseAccuracy
                          ? "border-amber-200/90 bg-amber-50/90 text-amber-800"
                          : "border-[#123C3A]/10 bg-[#F7F8F3] text-[#123C3A]"
                      }`}
                    >
                      {t.citizen.accuracyPrefix} ±{accuracy} {t.units.m}
                    </span>
                  )}
                </div>
              </div>

              {isCoarseAccuracy && accuracy !== null && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-amber-200/90 bg-amber-50/90 p-3 text-xs leading-relaxed text-amber-900"
                >
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span>
                    {t.citizen.coarseAccuracyWarning.replace(
                      "{accuracy}",
                      String(accuracy)
                    )}
                  </span>
                </div>
              )}

              {isOutsideUdaipur && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-orange-200/90 border-l-[3px] border-l-orange-500/85 bg-orange-50/90 p-3.5 text-xs leading-relaxed text-orange-950"
                >
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0 text-orange-700"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <div className="space-y-0.5">
                    <p className="font-semibold text-orange-950">
                      {t.citizen.outsideUdaipurTitle}
                    </p>
                    <p>
                      {t.citizen.outsideUdaipurWarning.replace(
                        "{coords}",
                        formattedCoords
                      )}
                    </p>
                  </div>
                </div>
              )}

              {hasPinnedLocation && (
                <label
                  htmlFor="confirm-location"
                  className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#123C3A]/12 bg-[#F7F8F3]/85 p-3 text-xs leading-relaxed text-[#123C3A]"
                >
                  <input
                    id="confirm-location"
                    name="confirmLocation"
                    type="checkbox"
                    checked={locationConfirmed}
                    onChange={(e) => {
                      setLocationConfirmed(e.target.checked);
                      if (e.target.checked) setError(null);
                    }}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#123C3A]/30 accent-[#187C68]"
                  />
                  <span className="tabular-nums">
                    {t.citizen.locationConfirmLabel.replace(
                      "{coords}",
                      formattedCoords
                    )}
                  </span>
                </label>
              )}
            </section>

            {submitting && (
              <div className="space-y-1.5" aria-live="polite">
                <div className="flex justify-between text-xs text-[#52636A]">
                  <span>{t.citizen.uploadingStatus}</span>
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
              disabled={submitting}
              className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#123C3A] px-6 text-sm font-medium text-white shadow-[0_12px_26px_-12px_rgba(18,60,58,0.58)] transition-all duration-150 hover:bg-[#187C68] active:scale-[0.99] motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-60"
            >
              {submitting ? (
                <Loader2
                  className="h-[18px] w-[18px] shrink-0 animate-spin"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              ) : (
                <UploadCloud
                  className="h-[18px] w-[18px] shrink-0"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              )}
              <span>
                {submitting
                  ? t.citizen.submittingComplaint
                  : t.citizen.submitComplaint}
              </span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
