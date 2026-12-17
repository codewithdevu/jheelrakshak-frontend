"use client";

import L from "leaflet";
import Link from "next/link";
import { Marker, Popup, TileLayer } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { useLanguage } from "@/components/LanguageProvider";
import { SafeMapContainer } from "@/components/SafeMapContainer";
import {
  translateCategory,
  translatePriority,
  translateStatus,
} from "@/lib/i18n";
import type { Complaint } from "@/types/complaint";

export const OFFICER_PRIORITY_COLORS: Record<string, string> = {
  critical: "#991B1B",
  high: "#B91C1C",
  medium: "#D97706",
  low: "#237C70",
};

function createPriorityIcon(priority: string) {
  const color = OFFICER_PRIORITY_COLORS[priority] || "#237C70";
  return L.divIcon({
    className: "jr-officer-pin",
    html: `<div style="width:18px;height:18px;border-radius:9999px;background:${color};border:3px solid #FFFFFF;box-shadow:0 2px 6px rgba(0,0,0,0.35);"></div>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });
}

export default function OfficerComplaintsMap({
  complaints,
}: {
  complaints: Complaint[];
}) {
  const { locale, t } = useLanguage();
  const center: [number, number] =
    complaints.length > 0
      ? [
          complaints[0].location.coordinates[1],
          complaints[0].location.coordinates[0],
        ]
      : [24.5854, 73.7125];

  return (
    <div className="h-[400px] w-full overflow-hidden rounded-xl border border-[#DCD8CD] bg-[#EEEAE0] sm:h-[520px]">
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
            icon={createPriorityIcon(c.priority)}
          >
            <Popup>
              <div className="space-y-1.5 text-xs text-[#0F382F]">
                <p className="font-mono font-semibold text-[#1E6F64]">
                  {c.complaintId}
                </p>
                <p className="font-semibold">
                  {translateCategory(locale, c.category)}
                </p>
                <p className="text-[#455F59]">
                  {t.officer.popupStatusLabel}:{" "}
                  <span className="font-medium text-[#0F382F]">
                    {translateStatus(locale, c.status)}
                  </span>
                  {" • "}
                  {t.officer.popupPriorityLabel}:{" "}
                  <span className="font-medium text-[#0F382F]">
                    {translatePriority(locale, c.priority)}
                  </span>
                </p>
                <Link
                  href={`/officer/complaints/${c._id}`}
                  className="inline-block pt-0.5 font-semibold text-[#1E6F64] underline hover:text-[#0F382F]"
                >
                  {t.common.viewDetails} →
                </Link>
              </div>
            </Popup>
          </Marker>
        ))}
      </SafeMapContainer>
    </div>
  );
}
