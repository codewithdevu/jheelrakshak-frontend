"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Droplets,
  MapPin,
  Radio,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { AnimatedCounter } from "@/components/AnimatedCounter";
import { useLanguage } from "@/components/LanguageProvider";
import { PublicHeader } from "@/components/PublicHeader";
import { RevealOnScroll } from "@/components/RevealOnScroll";
import { SiteImage } from "@/components/SiteImage";
import { Skeleton } from "@/components/ui/skeleton";
import { PublicComplaint, publicApi } from "@/lib/api";
import { SITE_IMAGES } from "@/lib/siteImages";

function MapPreviewSkeleton() {
  return (
    <div className="flex h-80 flex-col justify-between rounded-2xl border border-[#123C3A]/10 bg-white p-4">
      <div className="flex justify-between">
        <Skeleton className="h-4 w-36" />
        <Skeleton className="h-4 w-20" />
      </div>
      <Skeleton className="h-52 w-full rounded-xl" />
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
  const { locale, t } = useLanguage();
  const [stats, setStats] = useState({
    total: 0,
    pending: 0,
    in_progress: 0,
    resolved: 0,
  });
  const [complaints, setComplaints] = useState<PublicComplaint[]>([]);
  const [shouldLoadMap, setShouldLoadMap] = useState(false);
  const mapSectionRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const node = mapSectionRef.current;
    if (!node) return;
    if (typeof IntersectionObserver === "undefined") {
      const timer = window.setTimeout(() => setShouldLoadMap(true), 0);
      return () => window.clearTimeout(timer);
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldLoadMap(true);
          observer.disconnect();
        }
      },
      { rootMargin: "320px 0px" }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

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
      valueClass: "text-[#123C3A]",
      dotClass: "bg-[#123C3A]",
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
      valueClass: "text-[#187C68]",
      dotClass: "bg-[#187C68]",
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
      icon: MapPin,
      title: t.landing.step2Title,
      desc: t.landing.step2Desc,
    },
    {
      num: "03",
      icon: ClipboardCheck,
      title: t.landing.step3Title,
      desc: t.landing.step3Desc,
    },
    {
      num: "04",
      icon: CheckCircle2,
      title: t.landing.step4Title,
      desc: t.landing.step4Desc,
    },
  ];

  const features = [
    {
      icon: MapPin,
      title: t.landing.feature1Title,
      desc: t.landing.feature1Desc,
    },
    {
      icon: Radio,
      title: t.landing.feature2Title,
      desc: t.landing.feature2Desc,
    },
    {
      icon: UserCheck,
      title: t.landing.feature3Title,
      desc: t.landing.feature3Desc,
    },
    {
      icon: ShieldCheck,
      title: t.landing.feature4Title,
      desc: t.landing.feature4Desc,
    },
  ];

  return (
    <div className="min-h-screen bg-[#F7F8F3] text-[#123C3A]">
      {/* Ambient soft mist behind floating navbar and hero */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-[680px] bg-[radial-gradient(ellipse_at_top,rgba(141,221,208,0.28)_0%,rgba(247,248,243,0)_70%)]"
      />

      <PublicHeader activeRoute="/" overlay />

      {/* 1. Full-Bleed Fateh Sagar Lake Hero (edge-to-edge background) */}
      <section
        aria-labelledby="hero-heading"
        className="relative w-full overflow-hidden bg-[#E6F1EF]"
      >
        <div className="relative min-h-[100svh] w-full">
          <SiteImage
            asset={SITE_IMAGES.fatehSagarHero}
            alt={t.landing.heroImageAlt}
            fill
            priority
            sizes="100vw"
            className="jr-hero-image-reveal object-cover object-[center_58%]"
          />

          {/* Clear, natural photo — subtle dark radial scrim only behind text for legibility, no white wash */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[radial-gradient(ellipse_75%_55%_at_50%_46%,rgba(12,38,37,0.42)_0%,rgba(12,38,37,0.18)_58%,rgba(12,38,37,0)_100%)]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-[linear-gradient(180deg,rgba(247,248,243,0)_0%,rgba(247,248,243,1)_100%)]"
          />

          {/* Centered editorial hero stack */}
          <div className="relative z-10 mx-auto flex min-h-[100svh] max-w-4xl flex-col items-center justify-center px-5 pb-20 pt-28 text-center sm:px-10 sm:pt-32">
            <div className="jr-hero-in inline-flex items-center gap-2 rounded-full border border-white/70 bg-white/90 px-4 py-1.5 text-xs font-medium text-[#123C3A] shadow-[0_6px_20px_rgba(12,38,37,0.18)] backdrop-blur-sm">
              <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#123C3A] text-[#8DDDD0]">
                <Droplets className="h-2.5 w-2.5" aria-hidden="true" />
              </span>
              <span>{t.landing.eyebrow}</span>
            </div>

            <h1
              id="hero-heading"
              className="jr-hero-in-delay-1 mt-6 font-display text-4xl font-semibold tracking-tight text-white [text-shadow:0_3px_22px_rgba(12,38,37,0.5)] sm:text-6xl sm:leading-[1.08] lg:text-[68px]"
            >
              <span className="block">{t.landing.heroTitleLine1}</span>
              <span
                className={`mt-1 block text-[#8DDDD0] [text-shadow:0_3px_22px_rgba(12,38,37,0.55)] ${
                  locale === "hi" ? "font-bold" : "italic"
                }`}
              >
                {t.landing.heroTitleEmphasis}
              </span>
            </h1>

            <p className="jr-hero-in-delay-2 mt-5 max-w-xl text-sm font-medium leading-relaxed text-white/95 [text-shadow:0_2px_14px_rgba(12,38,37,0.65)] sm:text-base sm:leading-7">
              {t.landing.heroSubtitle}
            </p>

            <div className="jr-hero-in-delay-3 mt-8 flex w-full flex-col items-center justify-center gap-3 sm:w-auto sm:flex-row">
              <Link
                href="/citizen/report"
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#187C68] px-7 text-sm font-semibold text-white shadow-[0_10px_28px_rgba(12,38,37,0.35)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#123C3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8DDDD0] focus-visible:ring-offset-2 sm:w-auto"
              >
                {t.landing.heroPrimaryCta}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="#how-it-works"
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full border border-white/75 bg-white/92 px-7 text-sm font-semibold text-[#123C3A] shadow-[0_8px_24px_rgba(12,38,37,0.2)] backdrop-blur-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 sm:w-auto"
              >
                {t.landing.heroSecondaryCta}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Mission / About + Live Public Ledger (Clean Soft Ivory Canvas) */}
      <section
        id="about"
        aria-labelledby="mission-heading"
        className="scroll-mt-24 bg-[#F7F8F3] py-16 sm:py-24"
      >
        <div className="mx-auto max-w-6xl px-3 sm:px-6">
          <RevealOnScroll>
            <div className="grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-14">
              <div className="space-y-5 lg:col-span-6">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#187C68]">
                  {t.landing.missionEyebrow}
                </p>
                <h2
                  id="mission-heading"
                  className="font-display text-3xl font-semibold tracking-tight text-[#123C3A] sm:text-4xl sm:leading-[1.15]"
                >
                  {t.landing.missionTitle}
                </h2>
                <p className="max-w-xl text-base leading-relaxed text-[#3E5358]">
                  {t.landing.missionBody}
                </p>
                <ul className="space-y-3 pt-1 text-sm font-medium text-[#123C3A]">
                  <li className="flex items-start gap-2.5">
                    <span
                      className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#187C68]"
                      aria-hidden="true"
                    />
                    <span>{t.landing.missionPoint1}</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span
                      className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#187C68]"
                      aria-hidden="true"
                    />
                    <span>{t.landing.missionPoint2}</span>
                  </li>
                </ul>
              </div>

              {/* Real API counters only — zero fabricated impact stats */}
              <div className="rounded-3xl border border-[#123C3A]/10 border-t-2 border-t-[#187C68] bg-white p-6 shadow-[0_14px_40px_-14px_rgba(18,60,58,0.1)] sm:p-8 lg:col-span-6">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#123C3A]/10 pb-4">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#123C3A]">
                    {t.landing.statsHeading}
                  </h3>
                  <p className="text-[11px] text-[#52636A]">
                    {t.landing.statsDisclaimer}
                  </p>
                </div>
                <div className="mt-6 grid grid-cols-2 gap-x-6 gap-y-7">
                  {statItems.map((item) => (
                    <div key={item.label} className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full ${item.dotClass}`}
                          aria-hidden="true"
                        />
                        <span className="text-xs font-medium text-[#52636A]">
                          {item.label}
                        </span>
                      </div>
                      <div
                        className={`font-display text-3xl font-semibold tracking-tight sm:text-4xl ${item.valueClass}`}
                      >
                        <AnimatedCounter value={item.value} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </RevealOnScroll>
        </div>
      </section>

      {/* 3. How It Works — Full-Bleed Lakeglass Aqua-to-Ivory Band */}
      <section
        id="how-it-works"
        aria-labelledby="how-it-works-heading"
        className="relative isolate scroll-mt-24 overflow-hidden border-y border-[#123C3A]/10 bg-[linear-gradient(168deg,#D8EFEA_0%,#CBE9E3_40%,#E5F3EF_74%,#F7F8F3_100%)] py-20 sm:py-28"
      >
        {/* Soft atmospheric pools inside isolated stacking context so backdrop-blur visibly refracts */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 top-10 -z-10 h-80 w-80 rounded-full bg-[#187C68]/18 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-[-60px] top-1/3 -z-10 h-96 w-96 rounded-full bg-[#8DDDD0]/55 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 left-1/3 -z-10 h-64 w-96 rounded-full bg-[#123C3A]/12 blur-3xl"
        />

        <div className="mx-auto max-w-6xl px-3 sm:px-6">
          <RevealOnScroll>
            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div className="max-w-2xl space-y-3.5">
                <span className="inline-flex items-center gap-2 rounded-full border border-white/85 bg-white/75 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#123C3A] shadow-[0_4px_14px_rgba(18,60,58,0.06)] backdrop-blur-sm">
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-[#187C68]"
                    aria-hidden="true"
                  />
                  {t.landing.howItWorksEyebrow}
                </span>
                <h2
                  id="how-it-works-heading"
                  className="font-display text-3xl font-semibold tracking-tight text-[#123C3A] sm:text-5xl sm:leading-[1.1]"
                >
                  {t.landing.howItWorksTitle}
                </h2>
              </div>
              <p className="max-w-sm text-sm leading-relaxed text-[#2F4A4E] sm:text-base">
                {t.landing.howItWorksLead}
              </p>
            </div>
          </RevealOnScroll>

          <div className="relative mt-14">
            {/* Subtle horizontal step connector spanning behind circular glass icon badges on desktop */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-[12%] right-[12%] top-[48px] hidden h-px bg-[linear-gradient(90deg,rgba(24,124,104,0.12)_0%,rgba(24,124,104,0.42)_50%,rgba(24,124,104,0.12)_100%)] lg:block"
            />

            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
              {workflowSteps.map((step, idx) => {
                const Icon = step.icon;
                return (
                  <RevealOnScroll
                    key={step.num}
                    delayMs={idx * 75}
                    className="h-full"
                  >
                    <article className="jr-glass-card group flex h-full flex-col rounded-[28px] p-6 sm:p-7">
                      <div className="relative z-10 flex items-center justify-between gap-3">
                        <span className="jr-glass-icon inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-[#123C3A]">
                          <Icon className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <span className="font-display text-3xl font-semibold tabular-nums leading-none tracking-tight text-[#187C68]/45 transition-colors duration-300 group-hover:text-[#187C68]">
                          {step.num}
                        </span>
                      </div>

                      <div
                        aria-hidden="true"
                        className="relative z-10 mt-6 h-px w-10 bg-[#187C68]/30 transition-all duration-300 group-hover:w-16 group-hover:bg-[#187C68]"
                      />

                      <h3 className="relative z-10 mt-4 font-display text-xl font-semibold leading-snug text-[#123C3A]">
                        {step.title}
                      </h3>
                      <p className="relative z-10 mt-2.5 text-sm leading-relaxed text-[#354B4F]">
                        {step.desc}
                      </p>
                    </article>
                  </RevealOnScroll>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 4. Key Features — Editorial Asymmetric Split on Soft Ivory */}
      <section
        aria-labelledby="features-heading"
        className="bg-[#F7F8F3] py-20 sm:py-28"
      >
        <div className="mx-auto max-w-6xl px-3 sm:px-6">
          <div className="grid gap-12 lg:grid-cols-12 lg:gap-14">
            <RevealOnScroll className="lg:col-span-5">
              <div className="space-y-4 lg:sticky lg:top-28">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#187C68]">
                  {t.landing.featuresEyebrow}
                </p>
                <h2
                  id="features-heading"
                  className="font-display text-3xl font-semibold tracking-tight text-[#123C3A] sm:text-4xl sm:leading-[1.12]"
                >
                  {t.landing.featuresTitle}
                </h2>
                <p className="max-w-md text-base leading-relaxed text-[#3E5358]">
                  {t.landing.featuresLead}
                </p>
                <div
                  aria-hidden="true"
                  className="mt-6 h-1 w-14 rounded-full bg-[linear-gradient(90deg,#187C68_0%,#8DDDD0_100%)]"
                />
              </div>
            </RevealOnScroll>

            <div className="grid gap-x-8 sm:grid-cols-2 lg:col-span-7">
              {features.map((feature, idx) => {
                const Icon = feature.icon;
                return (
                  <RevealOnScroll
                    key={feature.title}
                    delayMs={idx * 65}
                    className="h-full"
                  >
                    <div className="flex h-full flex-col border-t border-[#123C3A]/12 py-7 transition-colors duration-300 hover:border-[#187C68]/45">
                      <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#123C3A] text-[#8DDDD0] shadow-[0_8px_18px_-8px_rgba(18,60,58,0.45)]">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <h3 className="mt-5 font-display text-xl font-semibold text-[#123C3A]">
                        {feature.title}
                      </h3>
                      <p className="mt-2.5 text-sm leading-relaxed text-[#465B60]">
                        {feature.desc}
                      </p>
                    </div>
                  </RevealOnScroll>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-6xl px-3 pb-16 sm:px-6 sm:pb-24">
        {/* 5. Live Lake Protection Map Preview */}
        <section
          aria-labelledby="map-preview-heading"
          className="pt-4 sm:pt-6"
        >
          <RevealOnScroll>
            <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-1.5">
                <h2
                  id="map-preview-heading"
                  className="font-display text-3xl font-semibold tracking-tight text-[#123C3A]"
                >
                  {t.landing.mapTitle}
                </h2>
                <p className="text-sm text-[#52636A] sm:text-base">
                  {t.landing.mapSubtitle}
                </p>
              </div>
              <Link
                href="/map"
                className="inline-flex items-center gap-2 rounded-full border border-[#123C3A]/15 bg-white px-5 py-2.5 text-sm font-semibold text-[#123C3A] transition-colors hover:border-[#187C68] hover:text-[#187C68]"
              >
                <MapPin className="h-4 w-4 text-[#187C68]" aria-hidden="true" />
                {t.landing.fullMapCta}
              </Link>
            </div>
            <div
              ref={mapSectionRef}
              className="overflow-hidden rounded-[28px] border border-[#123C3A]/10 bg-white p-2 shadow-[0_12px_40px_rgba(18,60,58,0.06)]"
            >
              {shouldLoadMap ? (
                <PublicComplaintsMap complaints={complaints} heightClass="h-80" />
              ) : (
                <MapPreviewSkeleton />
              )}
            </div>
          </RevealOnScroll>
        </section>

        {/* 6. Final Call to Action */}
        <section className="pt-16 sm:pt-24">
          <RevealOnScroll>
            <div className="relative overflow-hidden rounded-[32px] bg-[#123C3A] px-7 py-12 text-white shadow-[0_24px_60px_rgba(18,60,58,0.18)] sm:px-14 sm:py-16">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#8DDDD0]/15 blur-3xl"
              />
              <div className="relative z-10 flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
                <div className="max-w-2xl space-y-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8DDDD0]">
                    {t.landing.communityEyebrow}
                  </p>
                  <h2 className="font-display text-3xl font-semibold leading-tight text-white sm:text-4xl">
                    {t.landing.communityTitle}
                  </h2>
                  <p className="text-sm leading-relaxed text-white/80 sm:text-base">
                    {t.landing.communitySubtitle}
                  </p>
                </div>
                <div className="flex flex-col gap-3 sm:flex-row lg:shrink-0">
                  <Link
                    href="/register"
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#187C68] px-7 text-sm font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#8DDDD0] hover:text-[#123C3A]"
                  >
                    {t.landing.communityCta}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <Link
                    href="/login"
                    className="inline-flex h-12 items-center justify-center rounded-full border border-white/25 bg-white/10 px-6 text-sm font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20"
                  >
                    {t.landing.communitySecondaryCta}
                  </Link>
                </div>
              </div>
            </div>
          </RevealOnScroll>
        </section>
      </main>

      {/* 7. Grounded Editorial Footer */}
      <footer
        id="contact"
        className="scroll-mt-24 border-t border-[#123C3A]/10 bg-white py-14"
      >
        <div className="mx-auto grid max-w-6xl gap-10 px-3 text-sm sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
          <div className="space-y-3 lg:col-span-2">
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 font-display text-lg font-semibold text-[#123C3A]"
            >
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#123C3A] text-[#8DDDD0]">
                <Droplets className="h-4 w-4" aria-hidden="true" />
              </span>
              <span>{t.meta.brand}</span>
            </Link>
            <p className="max-w-md text-xs leading-relaxed text-[#52636A]">
              {t.landing.projectNote}
            </p>
          </div>

          <div className="space-y-3 text-xs">
            <p className="font-semibold uppercase tracking-[0.14em] text-[#123C3A]">
              {t.landing.exploreHeading}
            </p>
            <ul className="space-y-2 text-[#52636A]">
              <li>
                <Link href="/" className="transition-colors hover:text-[#187C68]">
                  {t.nav.home}
                </Link>
              </li>
              <li>
                <Link
                  href="/#about"
                  className="transition-colors hover:text-[#187C68]"
                >
                  {t.nav.about}
                </Link>
              </li>
              <li>
                <Link
                  href="/#how-it-works"
                  className="transition-colors hover:text-[#187C68]"
                >
                  {t.nav.howItWorks}
                </Link>
              </li>
              <li>
                <Link
                  href="/map"
                  className="transition-colors hover:text-[#187C68]"
                >
                  {t.nav.publicMap}
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3 text-xs">
            <p className="font-semibold uppercase tracking-[0.14em] text-[#123C3A]">
              {t.landing.portalsHeading}
            </p>
            <ul className="space-y-2 text-[#52636A]">
              <li>
                <Link
                  href="/citizen/report"
                  className="transition-colors hover:text-[#187C68]"
                >
                  {t.nav.reportIssue}
                </Link>
              </li>
              <li>
                <Link
                  href="/login"
                  className="transition-colors hover:text-[#187C68]"
                >
                  {t.nav.login}
                </Link>
              </li>
              <li>
                <Link
                  href="/register"
                  className="transition-colors hover:text-[#187C68]"
                >
                  {t.nav.register}
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mx-auto mt-10 flex max-w-6xl flex-wrap items-center justify-between gap-2 border-t border-[#123C3A]/10 px-3 pt-6 text-xs text-[#52636A] sm:px-6">
          <p>{t.landing.footerCopyright}</p>
          <p>{t.meta.civicEdition}</p>
        </div>
      </footer>
    </div>
  );
}
