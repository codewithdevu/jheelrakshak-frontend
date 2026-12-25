"use client";

import { useLanguage } from "@/components/LanguageProvider";
import { LakeglassMap } from "@/components/map/LakeglassMap";

interface LocationPickerMapProps {
  latitude: number | null;
  longitude: number | null;
  onChange: (lat: number, lng: number) => void;
}

const UDAIPUR_CENTER: [number, number] = [24.5854, 73.7125];

export default function LocationPickerMap({
  latitude,
  longitude,
  onChange,
}: LocationPickerMapProps) {
  const { t } = useLanguage();

  const pickedLocation: [number, number] | null =
    latitude !== null && longitude !== null ? [latitude, longitude] : null;

  return (
    <div className="relative h-64 w-full overflow-hidden rounded-xl border border-[#123C3A]/15 bg-[#EBF2EF] shadow-xs sm:h-72">
      <LakeglassMap
        center={pickedLocation ?? UDAIPUR_CENTER}
        zoom={14}
        pickerMode
        pickedLocation={pickedLocation}
        onPickLocation={onChange}
        showNavigationControl
        showCompass={false}
        attributionCompact
        cluster={false}
        tileErrorMessage={t.publicMap.tileErrorNotice}
      />
    </div>
  );
}
