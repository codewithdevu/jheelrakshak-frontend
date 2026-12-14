"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Droplets } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PublicComplaint, publicApi } from "@/lib/api";
import { COMPLAINT_CATEGORIES } from "@/types/complaint";

const PublicComplaintsMap = dynamic(
  () => import("@/components/PublicComplaintsMap"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[520px] items-center justify-center rounded-xl border border-[#D5E0D9] bg-[#DCEBE3]/30 text-sm text-[#4A635C]">
        Loading public lake map...
      </div>
    ),
  }
);

export default function PublicMapPage() {
  const [complaints, setComplaints] = useState<PublicComplaint[]>([]);
  const [status, setStatus] = useState("");
  const [category, setCategory] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    publicApi
      .getComplaints({
        status: status || undefined,
        category: category || undefined,
      })
      .then((res) => {
        if (active) setComplaints(res.data.complaints);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [status, category]);

  return (
    <div className="min-h-screen bg-[#F4F5EF] text-[#123D32]">
      <header className="border-b border-[#D5E0D9] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2 font-bold text-xl">
            <Droplets className="h-6 w-6 text-[#237C70]" />
            <span>JheelRakshak</span>
          </Link>
          <div className="flex items-center gap-3">
            <Link href="/citizen/report">
              <Button size="sm">Report an Issue</Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Public Lake Protection Map
            </h1>
            <p className="text-sm text-[#4A635C]">
              Anonymized environmental reports around Udaipur&apos;s lakes.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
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
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="h-10 rounded-lg border border-[#D5E0D9] bg-white px-3 text-sm"
            >
              <option value="">All Categories</option>
              {COMPLAINT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="flex h-[520px] items-center justify-center rounded-xl border border-[#D5E0D9] bg-white text-sm text-[#4A635C]">
            Loading anonymized reports...
          </div>
        ) : (
          <PublicComplaintsMap complaints={complaints} />
        )}
      </main>
    </div>
  );
}
