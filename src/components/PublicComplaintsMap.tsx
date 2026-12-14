"use client";

import L from "leaflet";
import { MapContainer, Marker, Popup, TileLayer } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { PublicComplaint } from "@/lib/api";

const STATUS_COLORS: Record<string, string> = {
  pending: "#D97706",
  in_progress: "#237C70",
  resolved: "#059669",
};

function createStatusIcon(status: string) {
  const color = STATUS_COLORS[status] || "#237C70";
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
}: {
  complaints: PublicComplaint[];
  heightClass?: string;
}) {
  const center: [number, number] =
    complaints.length > 0
      ? [
          complaints[0].location.coordinates[1],
          complaints[0].location.coordinates[0],
        ]
      : [24.5854, 73.7125];

  return (
    <div
      className={`${heightClass} w-full overflow-hidden rounded-xl border border-[#D5E0D9]`}
    >
      <MapContainer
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
              <div className="space-y-1 text-xs text-[#123D32]">
                <p className="font-mono font-semibold text-[#237C70]">
                  {c.complaintId}
                </p>
                <p className="font-semibold">{c.category}</p>
                <p className="capitalize">
                  Status: {c.status.replace("_", " ")} • Priority: {c.priority}
                </p>
                <p className="text-[11px] text-[#4A635C]">
                  Reported {new Date(c.createdAt).toLocaleDateString()}
                </p>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
