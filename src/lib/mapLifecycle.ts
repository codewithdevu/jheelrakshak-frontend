export interface MapLifecycleState {
  mountKey: string | null;
  sequence: number;
}

/**
 * Computes a fresh monotonic React key when a map host attaches, and clears the
 * key on detach/Activity hide so react-leaflet unmounts and recreates MapContainer
 * with a clean DOM element and fresh layer refs.
 */
export function transitionMapMountKey(
  baseId: string,
  currentSequence: number,
  attached: boolean
): MapLifecycleState {
  if (!attached) {
    return {
      mountKey: null,
      sequence: currentSequence,
    };
  }

  const nextSequence = currentSequence + 1;
  return {
    mountKey: `${baseId}-map-${nextSequence}`,
    sequence: nextSequence,
  };
}
