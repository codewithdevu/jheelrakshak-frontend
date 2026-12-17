"use client";

import { useEffect, useMemo } from "react";
import L from "leaflet";
import { Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { SafeMapContainer } from "@/components/SafeMapContainer";

interface LocationPickerMapProps {
  latitude: number | null;
  longitude: number | null;
  onChange: (lat: number, lng: number) => void;
}

const UDAIPUR_CENTER: [number, number] = [24.5854, 73.7125];

function MapController({
  latitude,
  longitude,
  onChange,
}: LocationPickerMapProps) {
  const map = useMap();

  useEffect(() => {
    if (latitude !== null && longitude !== null) {
      map.setView([latitude, longitude], Math.max(map.getZoom(), 15), {
        animate: true,
      });
    }
  }, [latitude, longitude, map]);

  useMapEvents({
    click(e) {
      onChange(
        Number(e.latlng.lat.toFixed(6)),
        Number(e.latlng.lng.toFixed(6))
      );
    },
  });

  return null;
}

export default function LocationPickerMap({
  latitude,
  longitude,
  onChange,
}: LocationPickerMapProps) {
  const markerIcon = useMemo(
    () =>
      L.divIcon({
        className: "jr-map-pin",
        html: `<div style="width:20px;height:20px;border-radius:9999px;background:#123D32;border:3px solid #FFFFFF;box-shadow:0 2px 6px rgba(0,0,0,0.35);"></div>`,
        iconSize: [20, 20],
        iconAnchor: [10, 10],
      }),
    []
  );

  const center: [number, number] =
    latitude !== null && longitude !== null
      ? [latitude, longitude]
      : UDAIPUR_CENTER;

  return (
    <div className="h-64 w-full overflow-hidden rounded-xl border border-[#DCD8CD] bg-[#EEEAE0]">
      <SafeMapContainer
        center={center}
        zoom={14}
        scrollWheelZoom={true}
        className="h-full w-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <MapController
          latitude={latitude}
          longitude={longitude}
          onChange={onChange}
        />
        {latitude !== null && longitude !== null && (
          <Marker
            position={[latitude, longitude]}
            icon={markerIcon}
            draggable={true}
            eventHandlers={{
              dragend: (e) => {
                const pos = e.target.getLatLng();
                onChange(
                  Number(pos.lat.toFixed(6)),
                  Number(pos.lng.toFixed(6))
                );
              },
            }}
          />
        )}
      </SafeMapContainer>
    </div>
  );
}
