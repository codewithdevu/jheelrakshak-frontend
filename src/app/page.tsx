"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  MapPin,
  ShieldCheck,
  Users,
} from "lucide-react";
import { AnimatedCounter } from "@/components/AnimatedCounter";
import { useLanguage } from "@/components/LanguageProvider";
import { PublicHeader } from "@/components/PublicHeader";
import { UdaipurLakeArtwork } from "@/components/UdaipurLakeArtwork";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PublicComplaint, publicApi } from "@/lib/api";

function MapPreviewSkeleton() {
  return (
    <div className="flex h-80 flex-col justify-between rounded-xl border border-[#DCD8CD] bg-white p-4">
      <div className="flex justify-between">
        <Skeleton className="h-4 w-36" />
        <Skeleton className="h-4 w-20" />
      </div>
      <Skeleton className="h-52 w-full" />
      <Skeleton className="h-6 w-56" />
    </div>
  );
}

const PublicComplaintsMap = dynamic(
  () => import("@/components/PublicComplaintsMap"),
  {
    ssr: false,
    loading: () => <MapPreviewSkeleton />,
  }
);

export default function HomePage() {
  const { t } = useLanguage();
  const [stats, setStats] = useState({
    total: 0,
    pending: 0,
    in_progress: 0,
    resolved: 0,
  });
  const [complaints, setComplaints] = useState<PublicComplaint[]>([]);

  useEffect(() => {
    let active = true;
    publicApi
      .getStats()
      .then((res) => {
        if (active) setStats(res.data.stats);
      })
      .catch(() => {});
    publicApi
      .getComplaints()
      .then((res) => {
        if (active) setComplaints(res.data.complaints.slice(0, 50));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const statItems = [
    {
      label: t.landing.statsTotal,
      value: stats.total,
      valueClass: "text-[#0F382F]",
      dotClass: "bg-[#0F382F]",
    },
    {
      label: t.landing.statsPending,
      value: stats.pending,
      valueClass: "text-[#C97A16]",
      dotClass: "bg-[#D97706]",
    },
    {
      label: t.landing.statsInProgress,
      value: stats.in_progress,
      valueClass: "text-[#1E6F64]",
      dotClass: "bg-[#237C70]",
    },
    {
      label: t.landing.statsResolved,
      value: stats.resolved,
      valueClass: "text-[#0F7652]",
      dotClass: "bg-[#059669]",
    },
  ];

  const workflowSteps = [
    {
      num: "01",
      icon: Camera,
      title: t.landing.step1Title,
      desc: t.landing.step1Desc,
    },
    {
      num: "02",
      icon: ShieldCheck,
      title: t.landing.step2Title,
      desc: t.landing.step2Desc,
    },
    {
      num: "03",
      icon: CheckCircle2,
      title: t.landing.step3Title,
      desc: t.landing.step3Desc,
    },
  ];

  return (
    <div className="min-h-screen bg-[#F6F4EE] text-[#0F382F]">
      <PublicHeader activeRoute="/" />

      <main className="mx-auto max-w-6xl space-y-14 px-3 py-8 sm:space-y-20 sm:px-6 sm:py-14">
        {/* 1. Editorial Hero */}
        <section className="grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
          <div className="jr-hero-in space-y-6 lg:col-span-7">
            <div className="inline-flex max-w-full items-center gap-2 rounded-full border border-[#DCD8CD] bg-white px-3 py-1 text-xs font-medium text-[#4B615A]">
              <span
                className="h-2 w-2 shrink-0 rounded-full bg-[#B85338]"
                aria-hidden="true"
              />
              <span className="truncate">{t.landing.heroLocationChip}</span>
            </div>

            <div className="space-y-4">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#B38734]">
                {t.landing.eyebrow}
              </p>
              <h1 className="font-display text-3xl font-semibold tracking-tight text-[#0F382F] sm:text-5xl sm:leading-[1.12]">
                {t.landing.heroTitle}
              </h1>
              <p className="max-w-2xl text-base leading-relaxed text-[#4B615A] sm:text-lg">
                {t.landing.heroSubtitle}
              </p>
            </div>

            <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:flex-wrap sm:items-center">
              <Link href="/citizen/report" className="w-full sm:w-auto">
                <Button
                  variant="terracotta"
                  size="lg"
                  className="w-full sm:w-auto"
                >
                  {t.landing.heroPrimaryCta}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </Link>
              <Link href="/map" className="w-full sm:w-auto">
                <Button
                  variant="outline"
                  size="lg"
                  className="w-full sm:w-auto"
                >
                  <MapPin className="h-4 w-4 text-[#1E6F64]" aria-hidden="true" />
                  {t.landing.heroSecondaryCta}
                </Button>
              </Link>
            </div>
          </div>

          <div className="jr-hero-in lg:col-span-5">
            <UdaipurLakeArtwork totalReports={stats.total} />
          </div>
        </section>

        {/* 2. Live Public Ledger (Real API counts only) */}
        <section aria-labelledby="public-ledger-heading" className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2
              id="public-ledger-heading"
              className="text-xs font-semibold uppercase tracking-wider text-[#4B615A]"
            >
              {t.landing.statsHeading}
            </h2>
            <p className="text-xs text-[#4B615A]">{t.landing.statsDisclaimer}</p>
          </div>

          <div className="jr-stagger grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {statItems.map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-[#DCD8CD] bg-white p-4 sm:p-5"
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${item.dotClass}`}
                    aria-hidden="true"
                  />
                  <span className="text-xs font-medium text-[#4B615A]">
                    {item.label}
                  </span>
                </div>
                <div
                  className={`mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl ${item.valueClass}`}
                >
                  <AnimatedCounter value={item.value} />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 3. How JheelRakshak Works */}
        <section className="space-y-6 border-t border-[#DCD8CD] pt-10 sm:pt-14">
          <div className="max-w-2xl space-y-2">
            <h2 className="font-display text-2xl font-semibold tracking-tight text-[#0F382F] sm:text-3xl">
              {t.landing.howItWorksTitle}
            </h2>
            <p className="text-sm text-[#4B615A] sm:text-base">
              {t.landing.howItWorksLead}
            </p>
          </div>

          <div className="jr-stagger grid gap-5 md:grid-cols-3">
            {workflowSteps.map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.num}
                  className="flex flex-col justify-between rounded-xl border border-[#DCD8CD] bg-white p-5 transition-colors hover:border-[#B38734]/70 sm:p-6"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#DCD8CD] bg-[#EEEAE0]/60 text-[#1E6F64]">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <span className="font-mono text-xs font-semibold text-[#B85338]">
                        {t.landing.workflowStepLabel} {step.num}
                      </span>
                    </div>
                    <h3 className="font-display text-lg font-semibold text-[#0F382F]">
                      {step.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-[#4B615A]">
                      {step.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 4. Interactive Map Preview */}
        <section className="space-y-4 border-t border-[#DCD8CD] pt-10 sm:pt-14">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="space-y-1">
              <h2 className="font-display text-2xl font-semibold tracking-tight text-[#0F382F] sm:text-3xl">
                {t.landing.mapTitle}
              </h2>
              <p className="text-sm text-[#4B615A]">{t.landing.mapSubtitle}</p>
            </div>
            <Link href="/map">
              <Button variant="outline" size="sm">
                <MapPin className="h-4 w-4 text-[#1E6F64]" aria-hidden="true" />
                {t.landing.fullMapCta}
              </Button>
            </Link>
          </div>
          <PublicComplaintsMap complaints={complaints} heightClass="h-80" />
        </section>

        {/* 5. Citizen Stewardship CTA */}
        <section className="rounded-2xl border border-[#0F382F] bg-[#0F382F] p-6 text-white sm:p-10">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-2xl space-y-3">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/20 bg-white/10 text-[#B38734]">
                <Users className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="font-display text-2xl font-semibold text-white sm:text-3xl">
                {t.landing.communityTitle}
              </h2>
              <p className="text-sm leading-relaxed text-[#DCEBE3] sm:text-base">
                {t.landing.communitySubtitle}
              </p>
            </div>
            <div className="shrink-0">
              <Link href="/register" className="block sm:inline-block">
                <Button
                  variant="terracotta"
                  size="lg"
                  className="w-full sm:w-auto"
                >
                  {t.landing.communityCta}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="mt-14 border-t border-[#DCD8CD] bg-white py-10">
        <div className="mx-auto grid max-w-6xl gap-8 px-3 text-sm sm:grid-cols-3 sm:px-6">
          <div className="space-y-2">
            <p className="font-display text-base font-semibold text-[#0F382F]">
              {t.meta.brand}
            </p>
            <p className="text-xs leading-relaxed text-[#4B615A]">
              {t.auth.brandLead}
            </p>
          </div>
          <div className="space-y-2 text-xs">
            <p className="font-semibold uppercase tracking-wider text-[#4B615A]">
              {t.landing.exploreHeading}
            </p>
            <ul className="space-y-1.5 text-[#0F382F]">
              <li>
                <Link href="/map" className="hover:text-[#B85338] hover:underline">
                  {t.nav.publicMap}
                </Link>
              </li>
              <li>
                <Link
                  href="/citizen/report"
                  className="hover:text-[#B85338] hover:underline"
                >
                  {t.nav.reportIssue}
                </Link>
              </li>
            </ul>
          </div>
          <div className="space-y-2 text-xs">
            <p className="font-semibold uppercase tracking-wider text-[#4B615A]">
              {t.landing.portalsHeading}
            </p>
            <ul className="space-y-1.5 text-[#0F382F]">
              <li>
                <Link href="/login" className="hover:text-[#B85338] hover:underline">
                  {t.nav.login}
                </Link>
              </li>
              <li>
                <Link href="/register" className="hover:text-[#B85338] hover:underline">
                  {t.nav.register}
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="mx-auto mt-8 max-w-6xl border-t border-[#DCD8CD] px-3 pt-5 text-xs text-[#4B615A] sm:px-6">
          <p>{t.landing.footerCopyright}</p>
        </div>
      </footer>
    </div>
  );
}
