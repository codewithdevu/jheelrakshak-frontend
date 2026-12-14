"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileText,
  MapPin,
  PlusCircle,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { CitizenNav } from "@/components/CitizenNav";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ApiError, complaintsApi } from "@/lib/api";
import { getSocket } from "@/lib/socket";
import { Complaint, ComplaintSummary } from "@/types/complaint";

const STATUS_BADGE: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800",
  in_progress: "bg-[#DCEBE3] text-[#123D32]",
  resolved: "bg-emerald-100 text-emerald-800",
};

export default function CitizenDashboardPage() {
  const { refreshAuth } = useAuth();
  const [summary, setSummary] = useState<ComplaintSummary>({
    total: 0,
    pending: 0,
    in_progress: 0,
    resolved: 0,
  });
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await complaintsApi.getMy();
        if (!active) return;
        setSummary(res.data.summary);
        setComplaints(res.data.complaints);
      } catch (err) {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401) {
          void refreshAuth();
          return;
        }
        const message = err instanceof Error ? err.message : "Failed to load complaints";
        setError(message);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();

    const socket = getSocket();
    socket.on("connect", load);
    socket.on("complaint.assigned", load);
    socket.on("complaint.status_updated", load);

    return () => {
      active = false;
      socket.off("connect", load);
      socket.off("complaint.assigned", load);
      socket.off("complaint.status_updated", load);
    };
  }, [refreshAuth]);

  return (
    <div className="min-h-screen bg-[#F4F5EF] text-[#123D32]">
      <CitizenNav />
      <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Citizen Dashboard
            </h1>
            <p className="text-sm text-[#4A635C]">
              Track your environmental reports and lake protection updates.
            </p>
          </div>
          <Link href="/citizen/report">
            <Button size="lg">
              <PlusCircle className="h-4 w-4" />
              Report New Issue
            </Button>
          </Link>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-[#B91C1C]">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-[#4A635C]">
                Total Reports
              </CardTitle>
              <FileText className="h-4 w-4 text-[#237C70]" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold tabular-nums">
                {loading ? "—" : summary.total}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-[#4A635C]">
                Pending
              </CardTitle>
              <Clock className="h-4 w-4 text-amber-600" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold tabular-nums">
                {loading ? "—" : summary.pending}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-[#4A635C]">
                In Progress
              </CardTitle>
              <MapPin className="h-4 w-4 text-[#237C70]" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold tabular-nums">
                {loading ? "—" : summary.in_progress}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-[#4A635C]">
                Resolved
              </CardTitle>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold tabular-nums">
                {loading ? "—" : summary.resolved}
              </div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Recent Reports</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-sm text-[#4A635C]">Loading your reports...</p>
            ) : complaints.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[#D5E0D9] p-8 text-center">
                <p className="text-sm text-[#4A635C]">
                  You haven&apos;t submitted any complaints yet.
                </p>
                <Link href="/citizen/report" className="mt-4 inline-block">
                  <Button variant="secondary" size="sm">
                    Report Your First Issue
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-[#D5E0D9]">
                {complaints.map((c) => (
                  <Link
                    key={c._id}
                    href={`/citizen/complaints/${c._id}`}
                    className="flex flex-col justify-between gap-2 py-4 transition-colors hover:bg-[#DCEBE3]/20 sm:flex-row sm:items-center sm:px-2"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-[#237C70]">
                          {c.complaintId}
                        </span>
                        <span className="font-medium">{c.category}</span>
                      </div>
                      <p className="line-clamp-1 text-sm text-[#4A635C]">
                        {c.description}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                          STATUS_BADGE[c.status] || "bg-gray-100 text-gray-800"
                        }`}
                      >
                        {c.status.replace("_", " ")}
                      </span>
                      <span className="text-xs text-[#4A635C]">
                        {new Date(c.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
