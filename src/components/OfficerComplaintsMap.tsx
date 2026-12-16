"use client";

import L from "leaflet";
import Link from "next/link";
import { Marker, Popup, TileLayer } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { SafeMapContainer } from "@/components/SafeMapContainer";
import { Complaint } from "@/types/complaint";

const PRIORITY_COLORS: Record<string, string> = {
  high: "#B91C1C",
  critical: "#991B1B",
  medium: "#D97706",
  low: "#237C70",
};

function createPriorityIcon(priority: string) {
  const color = PRIORITY_COLORS[priority] || "#237C70";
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
  const center: [number, number] =
    complaints.length > 0
      ? [
          complaints[0].location.coordinates[1],
          complaints[0].location.coordinates[0],
        ]
      : [24.5854, 73.7125];

  return (
    <div className="h-[520px] w-full overflow-hidden rounded-xl border border-[#D5E0D9]">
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
              <div className="space-y-1 text-xs text-[#123D32]">
                <p className="font-mono font-semibold text-[#237C70]">
                  {c.complaintId}
                </p>
                <p className="font-semibold">{c.category}</p>
                <p className="capitalize">
                  Status: {c.status.replace("_", " ")} • Priority: {c.priority}
                </p>
                <Link
                  href={`/officer/complaints/${c._id}`}
                  className="inline-block pt-1 font-medium text-[#237C70] underline"
                >
                  View Details →
                </Link>
              </div>
            </Popup>
          </Marker>
        ))}
      </SafeMapContainer>
    </div>
  );
}
