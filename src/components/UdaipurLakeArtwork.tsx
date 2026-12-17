"use client";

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

      {/* Architectural Udaipur ghat & Aravalli topographic vector motif */}
      <div className="mt-4 overflow-hidden rounded-xl border border-[#DCD8CD]/80 bg-[#F6F4EE]">
        <svg
          viewBox="0 0 460 250"
          role="img"
          aria-hidden="true"
          className="h-auto w-full"
        >
          {/* Warm limestone sky */}
          <rect width="460" height="250" fill="#F6F4EE" />

          {/* Soft golden sun disc */}
          <circle
            cx="362"
            cy="56"
            r="26"
            fill="#B38734"
            fillOpacity="0.16"
          />
          <circle cx="362" cy="56" r="14" fill="#B38734" fillOpacity="0.32" />

          {/* Far Aravalli ridge */}
          <path
            d="M0 132 L68 92 L138 116 L216 74 L292 108 L368 82 L460 118 L460 156 L0 156 Z"
            fill="#DCEBE3"
          />

          {/* Closer hill contour with crisp architectural ridge line */}
          <path
            d="M0 144 L94 114 L178 134 L268 98 L354 128 L460 104 L460 162 L0 162 Z"
            fill="#1E6F64"
            fillOpacity="0.18"
          />

          {/* Heritage Rajasthani triple-arch ghat colonnade silhouette */}
          <g transform="translate(24, 98)">
            <rect x="0" y="28" width="166" height="36" fill="#FFFFFF" stroke="#DCD8CD" />
            <rect x="0" y="24" width="166" height="5" fill="#B85338" fillOpacity="0.88" />
            {/* Three cusped pavilion arches */}
            <path
              d="M14 64 L14 44 C14 35, 29 31, 31 31 C33 31, 48 35, 48 44 L48 64 Z"
              fill="#0F382F"
              fillOpacity="0.88"
            />
            <path
              d="M66 64 L66 42 C66 33, 81 29, 83 29 C85 29, 100 33, 100 42 L100 64 Z"
              fill="#0F382F"
              fillOpacity="0.88"
            />
            <path
              d="M118 64 L118 44 C118 35, 133 31, 135 31 C137 31, 152 35, 152 44 L152 64 Z"
              fill="#0F382F"
              fillOpacity="0.88"
            />
            {/* Brass finial crest accents */}
            <line x1="31" y1="18" x2="31" y2="24" stroke="#B38734" strokeWidth="2" />
            <line x1="83" y1="15" x2="83" y2="24" stroke="#B38734" strokeWidth="2" />
            <line x1="135" y1="18" x2="135" y2="24" stroke="#B38734" strokeWidth="2" />
          </g>

          {/* Lake water basin */}
          <rect x="0" y="160" width="460" height="90" fill="#0F382F" />
          <path
            d="M0 160 L460 160 L460 180 L0 180 Z"
            fill="#1E6F64"
            fillOpacity="0.45"
          />

          {/* Ghat sandstone steps into water */}
          <rect x="20" y="156" width="174" height="6" fill="#EEEAE0" />
          <rect x="26" y="162" width="162" height="5" fill="#DCD8CD" />

          {/* Calm Pichola & Fateh Sagar geometric contours */}
          <path
            d="M238 198 C262 182, 304 180, 326 196 C348 212, 322 232, 286 230 C252 228, 224 214, 238 198 Z"
            fill="#1E6F64"
            fillOpacity="0.38"
            stroke="#DCEBE3"
            strokeOpacity="0.55"
            strokeWidth="1.25"
          />
          <path
            d="M352 192 C372 180, 408 184, 424 198 C436 210, 418 228, 386 226 C360 224, 342 204, 352 192 Z"
            fill="#1E6F64"
            fillOpacity="0.28"
            stroke="#B38734"
            strokeOpacity="0.55"
            strokeWidth="1.25"
          />

          {/* Subtle water lines */}
          <line x1="42" y1="192" x2="148" y2="192" stroke="#DCEBE3" strokeOpacity="0.3" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="74" y1="210" x2="192" y2="210" stroke="#DCEBE3" strokeOpacity="0.22" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="252" y1="206" x2="296" y2="206" stroke="#B38734" strokeOpacity="0.45" strokeWidth="1.5" strokeLinecap="round" />

          {/* Terracotta geo-tag pin beacon on basin */}
          <circle cx="294" cy="204" r="9" fill="#B85338" fillOpacity="0.28" />
          <circle cx="294" cy="204" r="4.5" fill="#B85338" stroke="#FFFFFF" strokeWidth="1.5" />
        </svg>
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
