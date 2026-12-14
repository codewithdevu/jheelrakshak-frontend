"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PlusCircle } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { CitizenNav } from "@/components/CitizenNav";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ApiError, complaintsApi } from "@/lib/api";
import { Complaint } from "@/types/complaint";

export default function CitizenComplaintsListPage() {
  const { refreshAuth } = useAuth();
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    complaintsApi
      .getMy()
      .then((res) => {
        if (active) {
          setComplaints(res.data.complaints);
          setError(null);
        }
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401) {
          void refreshAuth();
          return;
        }
        setError(
          err instanceof Error ? err.message : "Failed to load complaints"
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshAuth]);

  return (
    <div className="min-h-screen bg-[#F4F5EF] text-[#123D32]">
      <CitizenNav />
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">My Complaints</h1>
            <p className="text-sm text-[#4A635C]">
              All environmental issues you have reported.
            </p>
          </div>
          <Link href="/citizen/report">
            <Button size="sm">
              <PlusCircle className="h-4 w-4" />
              Report Issue
            </Button>
          </Link>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Submissions</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-sm text-[#4A635C]">Loading complaints...</p>
            ) : error ? (
              <p className="text-sm text-[#B91C1C]">{error}</p>
            ) : complaints.length === 0 ? (
              <p className="text-sm text-[#4A635C]">No complaints found.</p>
            ) : (
              <div className="divide-y divide-[#D5E0D9]">
                {complaints.map((c) => (
                  <Link
                    key={c._id}
                    href={`/citizen/complaints/${c._id}`}
                    className="flex flex-col justify-between gap-2 py-4 hover:bg-[#DCEBE3]/20 sm:flex-row sm:items-center sm:px-2"
                  >
                    <div>
                      <span className="font-mono text-xs font-semibold text-[#237C70]">
                        {c.complaintId}
                      </span>
                      <p className="font-medium">{c.category}</p>
                      <p className="line-clamp-1 text-xs text-[#4A635C]">
                        {c.description}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 text-xs">
                      <span className="rounded-full bg-[#DCEBE3] px-2.5 py-0.5 font-medium capitalize">
                        {c.status.replace("_", " ")}
                      </span>
                      <span className="text-[#4A635C]">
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
