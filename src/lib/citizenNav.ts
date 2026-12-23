export const CITIZEN_SIDEBAR_STORAGE_KEY = "jr_citizen_sidebar_collapsed";

export type CitizenNavRoute =
  | "/citizen/dashboard"
  | "/citizen/complaints"
  | "/citizen/notifications"
  | "/citizen/map"
  | "/citizen/report";

export type StorageReader = Pick<Storage, "getItem">;
export type StorageWriter = Pick<Storage, "setItem">;

/**
 * Determines whether a Citizen portal navigation link should render as active
 * for the current pathname, keeping complaint detail routes under My Complaints.
 */
export function isCitizenNavItemActive(
  href: CitizenNavRoute,
  pathname: string | null | undefined
): boolean {
  if (!pathname) return false;
  if (href === "/citizen/complaints") {
    return (
      pathname === "/citizen/complaints" ||
      pathname.startsWith("/citizen/complaints/")
    );
  }
  return pathname === href;
}

export function readCitizenSidebarCollapsed(storage?: StorageReader | null): boolean {
  const target =
    storage !== undefined
      ? storage
      : typeof window !== "undefined"
        ? window.localStorage
        : null;
  if (!target) return false;
  try {
    return target.getItem(CITIZEN_SIDEBAR_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

const sidebarListeners = new Set<() => void>();

export function subscribeCitizenSidebar(listener: () => void): () => void {
  sidebarListeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === CITIZEN_SIDEBAR_STORAGE_KEY || event.key === null) {
      listener();
    }
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
  }
  return () => {
    sidebarListeners.delete(listener);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
    }
  };
}

export function writeCitizenSidebarCollapsed(
  collapsed: boolean,
  storage?: StorageWriter | null
): void {
  const target =
    storage !== undefined
      ? storage
      : typeof window !== "undefined"
        ? window.localStorage
        : null;
  if (!target) return;
  try {
    target.setItem(CITIZEN_SIDEBAR_STORAGE_KEY, collapsed ? "1" : "0");
    sidebarListeners.forEach((listener) => listener());
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function isCitizenDrawerOpenForPath(
  openForPathname: string | null,
  currentPathname: string | null | undefined
): boolean {
  return Boolean(
    openForPathname && currentPathname && openForPathname === currentPathname
  );
}

/**
 * Computes the next drawer pathname on a native dialog close/cancel/resize event.
 * Returns the same reference when already null to avoid redundant React updates.
 */
export function resolveClosedDrawerPathname(
  previousOpenPathname: string | null,
  isNativeDialogStillOpen = false
): string | null {
  if (isNativeDialogStillOpen || previousOpenPathname === null) {
    return previousOpenPathname;
  }
  return null;
}
