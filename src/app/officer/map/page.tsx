"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { AlertCircle, RefreshCw } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { Button } from "@/components/ui/button";
import { ApiError, complaintsApi } from "@/lib/api";
import { Complaint } from "@/types/complaint";

const OfficerComplaintsMap = dynamic(
  () => import("@/components/OfficerComplaintsMap"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[520px] items-center justify-center rounded-xl border border-[#D5E0D9] bg-[#DCEBE3]/30 text-sm text-[#4A635C]">
        Loading interactive officer map...
      </div>
    ),
  }
);

export default function OfficerMapPage() {
  const { refreshAuth } = useAuth();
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
      setError(
        err instanceof Error ? err.message : "Failed to load map complaints"
      );
    } finally {
      setLoading(false);
    }
  }, [status, refreshAuth]);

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
        setError(
          err instanceof Error ? err.message : "Failed to load map complaints"
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [status, refreshAuth]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Ward Complaint Map</h1>
          <p className="text-sm text-[#4A635C]">
            Color-coded by priority (Red: High, Amber: Medium, Teal: Low).
          </p>
        </div>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="h-10 rounded-lg border border-[#D5E0D9] bg-white px-3 text-sm"
        >
          <option value="">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="in_progress">In Progress</option>
          <option value="resolved">Resolved</option>
        </select>
      </div>

      {loading ? (
        <div className="flex h-[520px] items-center justify-center rounded-xl border border-[#D5E0D9] bg-white text-sm text-[#4A635C]">
          Loading map markers...
        </div>
      ) : error ? (
        <div className="flex h-64 flex-col items-center justify-center gap-3 rounded-xl border border-red-200 bg-red-50 p-6 text-center text-sm text-[#B91C1C]">
          <AlertCircle className="h-6 w-6" />
          <p>{error}</p>
          <Button variant="outline" size="sm" onClick={loadMap}>
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
        </div>
      ) : (
        <OfficerComplaintsMap complaints={complaints} />
      )}
    </div>
  );
}
