"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, RefreshCw, Search } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ApiError, complaintsApi } from "@/lib/api";
import { Complaint } from "@/types/complaint";

export default function OfficerComplaintsPage() {
  const { refreshAuth } = useAuth();
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [status, setStatus] = useState("");
  const [priority, setPriority] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchComplaints = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await complaintsApi.getAssigned({
        status: status || undefined,
        priority: priority || undefined,
        search: search || undefined,
      });
      setComplaints(res.data.complaints);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        void refreshAuth();
        return;
      }
      setError(
        err instanceof Error ? err.message : "Failed to load assigned complaints"
      );
    } finally {
      setLoading(false);
    }
  }, [status, priority, search, refreshAuth]);

  useEffect(() => {
    let active = true;
    complaintsApi
      .getAssigned({
        status: status || undefined,
        priority: priority || undefined,
        search: search || undefined,
      })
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
          err instanceof Error ? err.message : "Failed to load assigned complaints"
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [status, priority, search, refreshAuth]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Assigned Complaints</h1>
        <p className="text-sm text-[#4A635C]">
          Filter, search, and manage complaints assigned to your ward.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Filters</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-3">
          <div className="relative">
            <Search className="absolute left-3 top-3 h-4 w-4 text-[#4A635C]" />
            <Input
              placeholder="Search Complaint ID (e.g. JR-...)"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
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
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
            className="h-10 rounded-lg border border-[#D5E0D9] bg-white px-3 text-sm"
          >
            <option value="">All Priorities</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <p className="p-6 text-sm text-[#4A635C]">Loading complaints...</p>
          ) : error ? (
            <div className="flex flex-col items-start justify-between gap-3 p-6 text-sm text-[#B91C1C] sm:flex-row sm:items-center">
              <span className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {error}
              </span>
              <Button variant="outline" size="sm" onClick={fetchComplaints}>
                <RefreshCw className="h-4 w-4" />
                Retry
              </Button>
            </div>
          ) : complaints.length === 0 ? (
            <p className="p-6 text-sm text-[#4A635C]">
              No complaints match your current filters.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#D5E0D9] bg-[#F4F5EF] text-xs uppercase text-[#4A635C]">
                  <tr>
                    <th className="px-4 py-3">ID</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Priority</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Submitted</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D5E0D9]">
                  {complaints.map((c) => (
                    <tr key={c._id} className="hover:bg-[#DCEBE3]/20">
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-[#237C70]">
                        <Link
                          href={`/officer/complaints/${c._id}`}
                          className="hover:underline"
                        >
                          {c.complaintId}
                        </Link>
                      </td>
                      <td className="px-4 py-3 font-medium">{c.category}</td>
                      <td className="px-4 py-3 capitalize">{c.priority}</td>
                      <td className="px-4 py-3 capitalize">
                        {c.status.replace("_", " ")}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#4A635C]">
                        {new Date(c.createdAt).toLocaleDateString()}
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
