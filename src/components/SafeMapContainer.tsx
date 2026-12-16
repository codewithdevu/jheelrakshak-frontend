"use client";

import {
  useCallback,
  useId,
  useRef,
  useState,
  type ComponentProps,
} from "react";
import { MapContainer } from "react-leaflet";
import { transitionMapMountKey } from "@/lib/mapLifecycle";

export type SafeMapContainerProps = ComponentProps<typeof MapContainer>;

/**
 * Lifecycle-safe wrapper around react-leaflet's MapContainer.
 *
 * Under Next.js cacheComponents / React 19 <Activity>, route transitions clean up
 * effects (calling map.remove()) while preserving refs and state. Using a fresh
 * key per host attachment guarantees MapContainer and its child layer refs unmount
 * cleanly on hide/unmount and remount onto a brand-new DOM container on return.
 */
export function SafeMapContainer({
  className,
  id,
  placeholder,
  style,
  ...props
}: SafeMapContainerProps) {
  const baseId = useId();
  const sequenceRef = useRef(0);
  const [mountKey, setMountKey] = useState<string | null>(null);

  const hostRef = useCallback(
    (node: HTMLDivElement | null) => {
      const next = transitionMapMountKey(
        baseId,
        sequenceRef.current,
        node !== null
      );
      sequenceRef.current = next.sequence;
      setMountKey(next.mountKey);
    },
    [baseId]
  );

  return (
    <div ref={hostRef} id={id} className={className} style={style}>
      {mountKey !== null ? (
        <MapContainer
          key={mountKey}
          className="h-full w-full"
          placeholder={placeholder}
          {...props}
        />
      ) : (
        placeholder ?? null
      )}
    </div>
  );
}
