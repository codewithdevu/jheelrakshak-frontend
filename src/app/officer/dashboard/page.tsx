"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  ClipboardList,
  Clock,
  Wrench,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ApiError, complaintsApi, notificationsApi } from "@/lib/api";
import { getSocket } from "@/lib/socket";
import { Complaint } from "@/types/complaint";
import { AppNotification, OfficerSummary } from "@/types/notification";

export default function OfficerDashboardPage() {
  const { refreshAuth } = useAuth();
  const [summary, setSummary] = useState<OfficerSummary>({
    total: 0,
    pending: 0,
    in_progress: 0,
    resolved: 0,
    highPriority: 0,
  });
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [compRes, notifRes] = await Promise.all([
          complaintsApi.getAssigned(),
          notificationsApi.list(1, 5),
        ]);
        if (!active) return;
        setSummary(compRes.data.summary);
        setComplaints(compRes.data.complaints.slice(0, 5));
        setNotifications(notifRes.data.notifications);
      } catch (err) {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401) {
          void refreshAuth();
          return;
        }
        const msg = err instanceof Error ? err.message : "Failed to load dashboard";
        setError(msg);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();

    const socket = getSocket();
    const onAssigned = () => {
      load();
    };
    socket.on("connect", load);
    socket.on("complaint.assigned", onAssigned);
    return () => {
      active = false;
      socket.off("connect", load);
      socket.off("complaint.assigned", onAssigned);
    };
  }, [refreshAuth]);

  return (
      <div className="space-y-8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Officer Dashboard
          </h1>
          <p className="text-sm text-[#4A635C]">
            Monitor assigned lake protection issues and real-time ward alerts.
          </p>
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-[#B91C1C]">
            {error}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-medium text-[#4A635C]">
                Total Assigned
              </CardTitle>
              <ClipboardList className="h-4 w-4 text-[#237C70]" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold tabular-nums">
                {loading ? "—" : summary.total}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-medium text-[#4A635C]">
                Pending
              </CardTitle>
              <Clock className="h-4 w-4 text-amber-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold tabular-nums">
                {loading ? "—" : summary.pending}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-medium text-[#4A635C]">
                In Progress
              </CardTitle>
              <Wrench className="h-4 w-4 text-[#237C70]" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold tabular-nums">
                {loading ? "—" : summary.in_progress}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-medium text-[#4A635C]">
                Resolved
              </CardTitle>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold tabular-nums">
                {loading ? "—" : summary.resolved}
              </div>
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
                {loading ? "—" : summary.highPriority}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-lg">Recent Assignments</CardTitle>
              <Link
                href="/officer/complaints"
                className="text-xs font-medium text-[#237C70] hover:underline"
              >
                View all →
              </Link>
            </CardHeader>
            <CardContent>
              {loading ? (
                <p className="text-sm text-[#4A635C]">Loading assignments...</p>
              ) : complaints.length === 0 ? (
                <p className="text-sm text-[#4A635C]">
                  No complaints assigned yet.
                </p>
              ) : (
                <div className="divide-y divide-[#D5E0D9]">
                  {complaints.map((c) => (
                    <Link
                      key={c._id}
                      href={`/officer/complaints/${c._id}`}
                      className="flex items-center justify-between py-3 hover:bg-[#DCEBE3]/20"
                    >
                      <div>
                        <p className="font-mono text-xs font-semibold text-[#237C70]">
                          {c.complaintId}
                        </p>
                        <p className="text-sm font-medium">{c.category}</p>
                      </div>
                      <span className="rounded-full bg-[#DCEBE3] px-2.5 py-0.5 text-xs font-medium capitalize">
                        {c.priority}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Bell className="h-4 w-4 text-[#237C70]" />
                Recent Notifications
              </CardTitle>
              <Link
                href="/officer/notifications"
                className="text-xs font-medium text-[#237C70] hover:underline"
              >
                View all →
              </Link>
            </CardHeader>
            <CardContent>
              {loading ? (
                <p className="text-sm text-[#4A635C]">Loading notifications...</p>
              ) : notifications.length === 0 ? (
                <p className="text-sm text-[#4A635C]">No notifications yet.</p>
              ) : (
                <div className="divide-y divide-[#D5E0D9]">
                  {notifications.map((n) => (
                    <div key={n._id} className="py-3 text-sm">
                      <p className="font-medium">{n.title}</p>
                      <p className="text-xs text-[#4A635C]">{n.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
  );
}
