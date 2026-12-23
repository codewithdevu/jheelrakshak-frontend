"use client";

import Image from "next/image";
import { Compass } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

export function UdaipurLakeArtwork({ totalReports }: { totalReports: number }) {
  const { t } = useLanguage();

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#DCD8CD] bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCD8CD] pb-3 text-xs text-[#4B615A]">
        <span className="inline-flex items-center gap-1.5 font-medium text-[#0F382F]">
          <Compass className="h-3.5 w-3.5 text-[#B85338]" aria-hidden="true" />
          {t.landing.heroVisualTitle}
        </span>
        <span className="font-mono text-[11px] text-[#4B615A]">
          24.5854° N, 73.7125° E
        </span>
      </div>

      {/* Fateh Sagar Lake editorial photograph */}
      <div className="mt-4 overflow-hidden rounded-xl border border-[#DCD8CD]/80 bg-[#F6F4EE]">
        <Image
          src="/images/fateh-sagar-lake-udaipur.jpeg"
          alt={t.landing.heroVisualTitle}
          width={1280}
          height={720}
          priority
          sizes="(min-width: 1024px) 460px, (min-width: 640px) 600px, 100vw"
          className="aspect-video w-full object-cover"
        />
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-[#4B615A]">{t.landing.heroVisualSubtitle}</span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DCD8CD] bg-[#EEEAE0]/70 px-2.5 py-1 font-medium text-[#0F382F] tabular-nums">
          <span className="h-2 w-2 rounded-full bg-[#1E6F64]" aria-hidden="true" />
          {t.landing.statsTotal}: {totalReports}
        </span>
      </div>
    </div>
  );
}
