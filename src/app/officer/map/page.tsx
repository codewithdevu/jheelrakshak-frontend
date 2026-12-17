"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { AlertCircle, MapPin, RefreshCw } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { OFFICER_PRIORITY_COLORS } from "@/components/OfficerComplaintsMap";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError, complaintsApi } from "@/lib/api";
import {
  formatLocalizedReportCount,
  translatePriority,
  translateStatus,
} from "@/lib/i18n";
import type { Complaint } from "@/types/complaint";

function OfficerMapPlaceholder() {
  const { t } = useLanguage();
  return (
    <div className="flex h-[400px] items-center justify-center rounded-xl border border-[#DCD8CD] bg-[#EEEAE0]/70 text-sm text-[#455F59] sm:h-[520px]">
      {t.officer.loadingMarkers}
    </div>
  );
}

const OfficerComplaintsMap = dynamic(
  () => import("@/components/OfficerComplaintsMap"),
  {
    ssr: false,
    loading: () => <OfficerMapPlaceholder />,
  }
);

const PRIORITY_LEGEND_KEYS = ["critical", "high", "medium", "low"] as const;

export default function OfficerMapPage() {
  const { refreshAuth } = useAuth();
  const { locale, t } = useLanguage();
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadMap = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await complaintsApi.getAssigned({
        status: status || undefined,
      });
      setComplaints(res.data.complaints);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        void refreshAuth();
        return;
      }
      setError(err instanceof Error ? err.message : t.common.unavailable);
    } finally {
      setLoading(false);
    }
  }, [status, refreshAuth, t.common.unavailable]);

  useEffect(() => {
    let active = true;
    complaintsApi
      .getAssigned({ status: status || undefined })
      .then((res) => {
        if (!active) return;
        setComplaints(res.data.complaints);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401) {
          void refreshAuth();
          return;
        }
        setError(err instanceof Error ? err.message : t.common.unavailable);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [status, refreshAuth, t.common.unavailable]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[#DCD8CD] pb-5 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#1E6F64]">
            {t.nav.officerSubtitle}
          </p>
          <h1 className="font-serif text-2xl font-bold tracking-tight text-[#0F382F] sm:text-3xl">
            {t.officer.mapTitle}
          </h1>
          <p className="text-sm text-[#455F59]">{t.officer.mapSubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!loading && !error && (
            <span className="rounded-full border border-[#DCD8CD] bg-[#EEEAE0] px-3 py-1 text-xs font-semibold text-[#0F382F]">
              {formatLocalizedReportCount(locale, complaints.length)}
            </span>
          )}
          <select
            id="officer-map-status"
            name="status"
            aria-label={t.officer.statusFilterLabel}
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="h-10 rounded-xl border border-[#DCD8CD] bg-[#FFFDF8] px-3 text-sm text-[#0F382F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E6F64]"
          >
            <option value="">{t.officer.allStatuses}</option>
            <option value="pending">{translateStatus(locale, "pending")}</option>
            <option value="in_progress">
              {translateStatus(locale, "in_progress")}
            </option>
            <option value="resolved">{translateStatus(locale, "resolved")}</option>
          </select>
        </div>
      </div>

      {/* Priority Legend */}
      <div
        aria-label={t.officer.priorityLegendTitle}
        className="flex flex-wrap items-center gap-3 rounded-xl border border-[#DCD8CD] bg-[#FFFDF8] px-4 py-2.5 text-xs text-[#455F59]"
      >
        <span className="font-semibold uppercase tracking-wider text-[#0F382F]">
          {t.officer.priorityLegendTitle}:
        </span>
        {PRIORITY_LEGEND_KEYS.map((key) => (
          <span key={key} className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-2.5 w-2.5 rounded-full border border-white shadow-sm"
              style={{ backgroundColor: OFFICER_PRIORITY_COLORS[key] }}
              aria-hidden="true"
            />
            <span>{translatePriority(locale, key)}</span>
          </span>
        ))}
      </div>

      {loading ? (
        <Skeleton
          className="h-[400px] w-full rounded-xl sm:h-[520px]"
          aria-label={t.officer.loadingMarkers}
        />
      ) : error ? (
        <div
          role="alert"
          className="flex h-64 flex-col items-center justify-center gap-3 rounded-xl border border-[#B85338]/35 bg-[#B85338]/10 p-6 text-center text-sm text-[#8F351F]"
        >
          <AlertCircle className="h-6 w-6" />
          <p>{error}</p>
          <Button variant="outline" size="sm" onClick={loadMap}>
            <RefreshCw className="h-4 w-4" />
            {t.common.retry}
          </Button>
        </div>
      ) : complaints.length === 0 ? (
        <EmptyState
          icon={<MapPin className="h-6 w-6" />}
          title={t.officer.emptyMapTitle}
          description={t.officer.emptyMapDescription}
          action={
            status ? (
              <Button variant="outline" size="sm" onClick={() => setStatus("")}>
                {t.common.clearFilters}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <OfficerComplaintsMap complaints={complaints} />
      )}
    </div>
  );
}
