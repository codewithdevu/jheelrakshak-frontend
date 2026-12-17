"use client";

import L from "leaflet";
import { Marker, Popup, TileLayer } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { useLanguage } from "@/components/LanguageProvider";
import { SafeMapContainer } from "@/components/SafeMapContainer";
import { PublicComplaint } from "@/lib/api";
import {
  translateCategory,
  translatePriority,
  translateStatus,
} from "@/lib/i18n";
import { PUBLIC_STATUS_COLORS, PUBLIC_STATUS_LEGEND } from "@/lib/publicMapState";

function createStatusIcon(status: string) {
  const color = PUBLIC_STATUS_COLORS[status] || PUBLIC_STATUS_COLORS.in_progress;
  return L.divIcon({
    className: "jr-public-pin",
    html: `<div style="width:16px;height:16px;border-radius:9999px;background:${color};border:2.5px solid #FFFFFF;box-shadow:0 2px 5px rgba(0,0,0,0.3);"></div>`,
    iconSize: [16, 16],
    iconAnchor: [8, 8],
  });
}

export default function PublicComplaintsMap({
  complaints,
  heightClass = "h-[520px]",
  showLegend = true,
}: {
  complaints: PublicComplaint[];
  heightClass?: string;
  showLegend?: boolean;
}) {
  const { locale, t } = useLanguage();
  const dateLocale = locale === "hi" ? "hi-IN" : "en-IN";

  const center: [number, number] =
    complaints.length > 0
      ? [
          complaints[0].location.coordinates[1],
          complaints[0].location.coordinates[0],
        ]
      : [24.5854, 73.7125];

  return (
    <div>
      <div
        className={`${heightClass} w-full overflow-hidden rounded-xl border border-[#DCD8CD] bg-[#EEEAE0]/40`}
      >
        <SafeMapContainer
          center={center}
          zoom={13}
          scrollWheelZoom={true}
          className="h-full w-full"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {complaints.map((c) => (
            <Marker
              key={c._id}
              position={[c.location.coordinates[1], c.location.coordinates[0]]}
              icon={createStatusIcon(c.status)}
            >
              <Popup>
                <div className="space-y-1 text-xs text-[#0F382F]">
                  <p className="font-mono font-semibold text-[#1E6F64]">
                    {c.complaintId}
                  </p>
                  <p className="font-semibold">
                    {translateCategory(locale, c.category)}
                  </p>
                  <p>
                    {t.publicMap.popupStatusPrefix}{" "}
                    {translateStatus(locale, c.status)} •{" "}
                    {t.publicMap.popupPriorityPrefix}{" "}
                    {translatePriority(locale, c.priority)}
                  </p>
                  <p className="text-[11px] text-[#4B615A]">
                    {t.publicMap.popupReportedPrefix}{" "}
                    {new Date(c.createdAt).toLocaleDateString(dateLocale)}
                  </p>
                </div>
              </Popup>
            </Marker>
          ))}
        </SafeMapContainer>
      </div>

      {showLegend && (
        <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-lg border border-[#DCD8CD] bg-white px-3.5 py-2 text-xs text-[#0F382F]">
          <span className="font-semibold text-[#4B615A]">
            {t.publicMap.legendTitle}
          </span>
          <ul
            aria-label={t.publicMap.legendAriaLabel}
            className="flex flex-wrap items-center gap-x-4 gap-y-1"
          >
            {PUBLIC_STATUS_LEGEND.map((item) => (
              <li key={item.status} className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="inline-block h-3 w-3 shrink-0 rounded-full border border-white shadow-xs"
                  style={{ backgroundColor: item.color }}
                />
                <span>{translateStatus(locale, item.status)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
