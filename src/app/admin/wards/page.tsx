"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AdminWard, ApiError, adminApi } from "@/lib/api";

export default function AdminWardsPage() {
  const { refreshAuth } = useAuth();
  const [wards, setWards] = useState<AdminWard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadWards = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminApi.listWards();
      setWards(res.data.wards);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        void refreshAuth();
        return;
      }
      setError(err instanceof Error ? err.message : "Failed to load wards");
    } finally {
      setLoading(false);
    }
  }, [refreshAuth]);

  useEffect(() => {
    let active = true;
    adminApi
      .listWards()
      .then((res) => {
        if (!active) return;
        setWards(res.data.wards);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401) {
          void refreshAuth();
          return;
        }
        setError(err instanceof Error ? err.message : "Failed to load wards");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshAuth]);

  async function toggleActive(ward: AdminWard) {
    setError(null);
    try {
      const res = await adminApi.updateWard(ward._id, {
        isActive: !ward.isActive,
      });
      setWards((prev) =>
        prev.map((w) => (w._id === ward._id ? res.data.ward : w))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update ward");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Ward Management</h1>
        <p className="text-sm text-[#4A635C]">
          Manage municipal ward polygons, demo boundaries, and active status.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Configured Wards</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-[#4A635C]">Loading wards...</p>
          ) : error ? (
            <div className="flex flex-col items-start justify-between gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-[#B91C1C] sm:flex-row sm:items-center">
              <span className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {error}
              </span>
              <Button variant="outline" size="sm" onClick={loadWards}>
                <RefreshCw className="h-4 w-4" />
                Retry
              </Button>
            </div>
          ) : wards.length === 0 ? (
            <p className="text-sm text-[#4A635C]">
              No wards seeded in database yet. Illustrative demo polygons are active as fallback.
            </p>
          ) : (
            <div className="divide-y divide-[#D5E0D9]">
              {wards.map((w) => (
                <div
                  key={w._id}
                  className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-[#237C70]">
                        {w.code}
                      </span>
                      <span className="font-medium">{w.name}</span>
                      <span className="rounded-full bg-[#DCEBE3] px-2 py-0.5 text-[10px] font-semibold uppercase">
                        {w.isDemo ? "Demo Boundary" : "Official"}
                      </span>
                    </div>
                    <p className="text-xs text-[#4A635C]">
                      Officer: {w.assignedOfficer?.name || "Unassigned"}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => toggleActive(w)}
                  >
                    {w.isActive ? "Deactivate" : "Activate"}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
