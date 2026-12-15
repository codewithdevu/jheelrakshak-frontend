"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Clock,
  Flame,
  TrendingUp,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AdminAnalytics, ApiError, adminApi } from "@/lib/api";
import { getSocket } from "@/lib/socket";

export default function AdminDashboardPage() {
  const { refreshAuth } = useAuth();
  const [data, setData] = useState<AdminAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    function load() {
      adminApi
        .getAnalytics()
        .then((res) => {
          if (active) setData(res.data);
        })
        .catch((err) => {
          if (!active) return;
          if (err instanceof ApiError && err.status === 401) {
            void refreshAuth();
            return;
          }
          const msg = err instanceof Error ? err.message : "Failed to load analytics";
          setError(msg);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }

    load();
    const socket = getSocket();
    socket.on("connect", load);
    socket.on("complaint.received", load);
    socket.on("complaint.assigned", load);
    socket.on("complaint.manual_review_required", load);
    socket.on("complaint.status_updated", load);

    return () => {
      active = false;
      socket.off("connect", load);
      socket.off("complaint.received", load);
      socket.off("complaint.assigned", load);
      socket.off("complaint.manual_review_required", load);
      socket.off("complaint.status_updated", load);
    };
  }, [refreshAuth]);

  const s = data?.summary;
  const officialWardStats =
    data?.wardStats.filter((w) => w._id !== null && w.isDemo !== true) ?? [];
  const demoZoneStats =
    data?.wardStats.filter((w) => w._id !== null && w.isDemo === true) ?? [];
  const unassignedWardStats =
    data?.wardStats.filter((w) => w._id === null) ?? [];

  function renderWardBar(
    w: AdminAnalytics["wardStats"][number],
    key: string,
    badge?: React.ReactNode
  ) {
    const pct = s?.total ? Math.round((w.total / s.total) * 100) : 0;
    return (
      <div key={key} className="space-y-1 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-medium">{w.wardName}</span>
            {badge}
          </div>
          <span className="tabular-nums text-xs text-[#4A635C]">
            {w.total} total ({w.resolved} resolved)
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-[#DCEBE3]">
          <div className="h-full bg-[#237C70]" style={{ width: `${pct}%` }} />
        </div>
      </div>
    );
  }

  return (
      <div className="space-y-8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Admin Analytics &amp; Operations
          </h1>
          <p className="text-sm text-[#4A635C]">
            Real-time municipal metrics, ward performance, and pollution hotspots.
          </p>
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-[#B91C1C]">
            {error}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-medium text-[#4A635C]">
                Total Complaints
              </CardTitle>
              <ClipboardList className="h-4 w-4 text-[#237C70]" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold tabular-nums">
                {loading ? "—" : s?.total ?? 0}
              </div>
              <p className="text-xs text-[#4A635C]">
                Awaiting Admin Review:{" "}
                <Link
                  href="/admin/manual-review"
                  className="font-semibold text-[#237C70] underline-offset-2 hover:underline"
                >
                  {loading ? "—" : s?.manualReview ?? 0}
                </Link>
              </p>
              {!loading && (s?.manualReview ?? 0) > 0 && (
                <p className="mt-1 text-[11px] text-amber-800">
                  Outside active ward polygons or missing an active ward officer.
                </p>
              )}
              {!loading && (s?.demoFallback ?? 0) > 0 && (
                <p className="mt-0.5 text-[11px] text-[#4A635C]">
                  Demo fallback matches: {s?.demoFallback}
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-medium text-[#4A635C]">
                Resolution Rate
              </CardTitle>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold tabular-nums">
                {loading ? "—" : `${s?.resolutionRate ?? 0}%`}
              </div>
              <p className="text-xs text-[#4A635C]">
                Resolved: {loading ? "—" : s?.resolved ?? 0}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-medium text-[#4A635C]">
                Avg Resolution Time
              </CardTitle>
              <Clock className="h-4 w-4 text-[#237C70]" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold tabular-nums">
                {loading ? "—" : `${s?.avgResolutionHours ?? 0} hrs`}
              </div>
              <p className="text-xs text-[#4A635C]">
                In Progress: {loading ? "—" : s?.inProgress ?? 0}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-medium text-[#4A635C]">
                High Priority
              </CardTitle>
              <AlertTriangle className="h-4 w-4 text-[#B91C1C]" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold tabular-nums text-[#B91C1C]">
                {loading ? "—" : s?.highPriority ?? 0}
              </div>
              <p className="text-xs text-[#4A635C]">
                Pending: {loading ? "—" : s?.pending ?? 0}
              </p>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <TrendingUp className="h-4 w-4 text-[#237C70]" />
                Ward &amp; Zone Analytics
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {!data || data.wardStats.length === 0 ? (
                <p className="text-sm text-[#4A635C]">No ward or complaint data yet.</p>
              ) : (
                <>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#4A635C]">
                      Official Municipal Wards
                    </p>
                    {officialWardStats.length === 0 ? (
                      <p className="text-xs text-[#4A635C]">
                        No complaints matched to seeded official municipal wards yet.
                      </p>
                    ) : (
                      officialWardStats.map((w, idx) =>
                        renderWardBar(
                          w,
                          `official-${w._id ?? idx}`,
                          <span className="rounded-full bg-[#DCEBE3] px-2 py-0.5 text-[10px] font-semibold uppercase text-[#123D32]">
                            Official
                          </span>
                        )
                      )
                    )}
                  </div>

                  {demoZoneStats.length > 0 && (
                    <div className="space-y-2 border-t border-[#D5E0D9] pt-3">
                      <p className="text-xs font-semibold uppercase tracking-wider text-amber-800">
                        Demonstration Zones (Not Official Municipal Wards)
                      </p>
                      {demoZoneStats.map((w, idx) =>
                        renderWardBar(
                          w,
                          `demo-${w._id ?? idx}`,
                          <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold uppercase text-amber-800">
                            Demo Zone
                          </span>
                        )
                      )}
                    </div>
                  )}

                  {unassignedWardStats.length > 0 && (
                    <div className="space-y-2 border-t border-[#D5E0D9] pt-3">
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#4A635C]">
                        Unassigned / Manual Review Queue
                      </p>
                      {unassignedWardStats.map((w, idx) =>
                        renderWardBar(
                          {
                            ...w,
                            wardName: "Awaiting Ward Assignment / Manual Review",
                          },
                          `unassigned-${idx}`
                        )
                      )}
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Flame className="h-4 w-4 text-amber-600" />
                Geographic Hotspots (Clustered)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {!data || data.hotspots.length === 0 ? (
                <p className="text-sm text-[#4A635C]">No hotspot clusters yet.</p>
              ) : (
                <div className="divide-y divide-[#D5E0D9]">
                  {data.hotspots.map((h, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between py-2 text-sm"
                    >
                      <div>
                        <p className="font-mono text-xs text-[#237C70]">
                          {h._id.lat}, {h._id.lng}
                        </p>
                        <p className="text-xs text-[#4A635C]">
                          {h.categories.join(", ")}
                        </p>
                      </div>
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                        {h.count} reports
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Officer Performance</CardTitle>
          </CardHeader>
          <CardContent>
            {!data || data.officerPerformance.length === 0 ? (
              <p className="text-sm text-[#4A635C]">
                No officer performance metrics yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#D5E0D9] text-xs uppercase text-[#4A635C]">
                    <tr>
                      <th className="py-2 pr-4">Officer</th>
                      <th className="py-2 pr-4">Assigned</th>
                      <th className="py-2 pr-4">Resolved</th>
                      <th className="py-2">Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D5E0D9]">
                    {data.officerPerformance.map((o) => (
                      <tr key={o._id}>
                        <td className="py-2.5 pr-4 font-medium">
                          {o.name || o.email}
                        </td>
                        <td className="py-2.5 pr-4 tabular-nums">{o.assigned}</td>
                        <td className="py-2.5 pr-4 tabular-nums">{o.resolved}</td>
                        <td className="py-2.5 tabular-nums">
                          {o.assigned
                            ? `${Math.round((o.resolved / o.assigned) * 100)}%`
                            : "0%"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
  );
}
