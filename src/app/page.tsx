"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  Camera,
  CheckCircle2,
  Droplets,
  MapPin,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PublicComplaint, publicApi } from "@/lib/api";

const PublicComplaintsMap = dynamic(
  () => import("@/components/PublicComplaintsMap"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-80 items-center justify-center rounded-xl border border-[#D5E0D9] bg-[#DCEBE3]/30 text-sm text-[#4A635C]">
        Loading interactive map preview...
      </div>
    ),
  }
);

export default function HomePage() {
  const [stats, setStats] = useState({
    total: 0,
    pending: 0,
    in_progress: 0,
    resolved: 0,
  });
  const [complaints, setComplaints] = useState<PublicComplaint[]>([]);

  useEffect(() => {
    publicApi
      .getStats()
      .then((res) => setStats(res.data.stats))
      .catch(() => {});
    publicApi
      .getComplaints()
      .then((res) => setComplaints(res.data.complaints.slice(0, 50)))
      .catch(() => {});
  }, []);

  return (
    <div className="min-h-screen bg-[#F4F5EF] text-[#123D32]">
      <header className="sticky top-0 z-20 border-b border-[#D5E0D9] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2 font-bold text-xl">
            <Droplets className="h-6 w-6 text-[#237C70]" />
            <span>JheelRakshak</span>
          </Link>
          <div className="flex items-center gap-3">
            <Link href="/map" className="hidden text-sm font-medium hover:text-[#237C70] sm:inline">
              Public Map
            </Link>
            <Link href="/login">
              <Button variant="ghost" size="sm">Log In</Button>
            </Link>
            <Link href="/register">
              <Button size="sm">Report an Issue</Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-20 px-4 py-14 sm:px-6">
        {/* 1. Hero Section */}
        <section className="max-w-3xl space-y-6">
          <span className="inline-flex items-center gap-2 rounded-full bg-[#DCEBE3] px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[#123D32]">
            Report. Track. Protect.
          </span>
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
            Protect Our Lakes. Report What Matters.
          </h1>
          <p className="text-lg text-[#4A635C]">
            A geo-tagged civic grievance platform connecting Udaipur citizens
            with lake-protection teams and administrative reviewers to safeguard
            Lake Pichola, Fateh Sagar Lake, and surrounding public spaces.
          </p>
          <div className="flex flex-wrap gap-4 pt-2">
            <Link href="/citizen/report">
              <Button size="lg">Report an Issue</Button>
            </Link>
            <Link href="/map">
              <Button size="lg" variant="outline">
                Explore Public Map
              </Button>
            </Link>
          </div>
        </section>

        {/* 2. Live Public Statistics */}
        <section className="grid gap-4 sm:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium text-[#4A635C]">
                Total Reports
              </CardTitle>
            </CardHeader>
            <CardContent className="text-3xl font-bold tabular-nums">
              {stats.total}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium text-[#4A635C]">
                Pending
              </CardTitle>
            </CardHeader>
            <CardContent className="text-3xl font-bold tabular-nums text-amber-700">
              {stats.pending}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium text-[#4A635C]">
                In Progress
              </CardTitle>
            </CardHeader>
            <CardContent className="text-3xl font-bold tabular-nums text-[#237C70]">
              {stats.in_progress}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium text-[#4A635C]">
                Resolved
              </CardTitle>
            </CardHeader>
            <CardContent className="text-3xl font-bold tabular-nums text-emerald-700">
              {stats.resolved}
            </CardContent>
          </Card>
        </section>

        {/* 3. How It Works */}
        <section className="space-y-6">
          <h2 className="text-2xl font-bold tracking-tight">How JheelRakshak Works</h2>
          <div className="grid gap-6 sm:grid-cols-3">
            <Card>
              <CardHeader>
                <Camera className="h-6 w-6 text-[#237C70]" />
                <CardTitle className="pt-2 text-lg">1. Geo-Tagged Report</CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-[#4A635C]">
                Capture a photo and GPS coordinates of garbage dumping, sewage
                overflow, or plastic waste near any lake.
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <ShieldCheck className="h-6 w-6 text-[#237C70]" />
                <CardTitle className="pt-2 text-lg">2. Smart Ward Routing</CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-[#4A635C]">
                Our geospatial engine matches coordinates against configured
                municipal wards or demonstration zones, alerting active ward
                officers when assigned or routing cases for administrative review.
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CheckCircle2 className="h-6 w-6 text-[#237C70]" />
                <CardTitle className="pt-2 text-lg">3. Before/After Proof</CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-[#4A635C]">
                Officers upload after-cleanup photographs so citizens can verify
                every resolution transparently.
              </CardContent>
            </Card>
          </div>
        </section>

        {/* 4. Interactive Map Preview */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold tracking-tight">
                Live Lake Protection Map
              </h2>
              <p className="text-sm text-[#4A635C]">
                Anonymized civic reports across Udaipur.
              </p>
            </div>
            <Link href="/map">
              <Button variant="outline" size="sm">
                <MapPin className="h-4 w-4" />
                Full Map
              </Button>
            </Link>
          </div>
          <PublicComplaintsMap complaints={complaints} heightClass="h-80" />
        </section>

        {/* 5. Citizen Participation CTA */}
        <section className="rounded-2xl border border-[#D5E0D9] bg-[#123D32] p-8 text-white sm:p-12">
          <div className="max-w-2xl space-y-4">
            <Users className="h-7 w-7 text-[#DCEBE3]" />
            <h2 className="text-2xl font-bold sm:text-3xl">
              Join Udaipur&apos;s Lake Protection Network
            </h2>
            <p className="text-sm text-[#DCEBE3]">
              Every report helps municipal teams respond faster and keeps
              Lake Pichola and Fateh Sagar Lake clean for everyone.
            </p>
            <Link href="/register" className="inline-block pt-2">
              <Button variant="secondary" size="lg">
                Create Citizen Account
              </Button>
            </Link>
          </div>
        </section>
      </main>

      <footer className="mt-16 border-t border-[#D5E0D9] bg-white py-8">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-4 px-4 text-xs text-[#4A635C] sm:flex-row sm:px-6">
          <p>© 2026 JheelRakshak • Udaipur Civic-Tech Initiative</p>
          <div className="flex gap-4">
            <Link href="/map" className="hover:underline">Public Map</Link>
            <Link href="/login" className="hover:underline">Login</Link>
            <Link href="/register" className="hover:underline">Register</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
