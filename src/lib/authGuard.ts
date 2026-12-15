import type { AuthUser, UserRole } from "../types/auth.ts";

export function getRoleDashboardPath(role: UserRole): string {
  if (role === "officer") return "/officer/dashboard";
  if (role === "admin") return "/admin/dashboard";
  return "/citizen/dashboard";
}

export type AuthAccessDecision =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "redirect_login" }
  | { status: "redirect_role"; destination: string }
  | { status: "allow" };

export function resolveAuthAccess(params: {
  user: AuthUser | null;
  isLoading: boolean;
  error: string | null;
  allowedRoles: UserRole[];
}): AuthAccessDecision {
  if (params.isLoading) {
    return { status: "loading" };
  }

  if (params.error) {
    return { status: "error", message: params.error };
  }

  if (!params.user) {
    return { status: "redirect_login" };
  }

  if (!params.allowedRoles.includes(params.user.role)) {
    return {
      status: "redirect_role",
      destination: getRoleDashboardPath(params.user.role),
    };
  }

  return { status: "allow" };
}

export type GuestAccessDecision =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "redirect_role"; destination: string }
  | { status: "allow" };

export function resolveGuestOnlyAccess(params: {
  user: AuthUser | null;
  isLoading: boolean;
  error: string | null;
}): GuestAccessDecision {
  if (params.isLoading) {
    return { status: "loading" };
  }

  if (params.error) {
    return { status: "error", message: params.error };
  }

  if (params.user) {
    return {
      status: "redirect_role",
      destination: getRoleDashboardPath(params.user.role),
    };
  }

  return { status: "allow" };
}

export const SESSION_HINT_STORAGE_KEY = "jr_has_session";

export function isProtectedRoutePath(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return (
    pathname.startsWith("/citizen") ||
    pathname.startsWith("/officer") ||
    pathname.startsWith("/admin")
  );
}

export function shouldVerifyAuthSession(params: {
  pathname: string | null | undefined;
  hasSessionHint: boolean;
  hasServerChecked: boolean;
}): boolean {
  if (params.hasSessionHint) {
    return true;
  }
  return isProtectedRoutePath(params.pathname) && !params.hasServerChecked;
}

export function readSessionHint(storage?: Pick<Storage, "getItem"> | null): boolean {
  const target =
    storage !== undefined
      ? storage
      : typeof window !== "undefined"
        ? window.localStorage
        : null;
  if (!target) return false;
  try {
    return target.getItem(SESSION_HINT_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function writeSessionHint(
  active: boolean,
  storage?: Pick<Storage, "setItem" | "removeItem"> | null
): void {
  const target =
    storage !== undefined
      ? storage
      : typeof window !== "undefined"
        ? window.localStorage
        : null;
  if (!target) return;
  try {
    if (active) {
      target.setItem(SESSION_HINT_STORAGE_KEY, "1");
    } else {
      target.removeItem(SESSION_HINT_STORAGE_KEY);
    }
  } catch {
    // Ignore storage access failures in restricted environments
  }
}

export async function restoreAuthSession(
  fetchMe: () => Promise<{ data: { user: AuthUser } }>,
  onUnauthenticated?: () => void
): Promise<{ user: AuthUser | null; error: string | null }> {
  try {
    const res = await fetchMe();
    return { user: res.data.user, error: null };
  } catch (err) {
    const status = (err as { status?: number })?.status;
    if (status === 401 || status === 403) {
      onUnauthenticated?.();
      return { user: null, error: null };
    }
    return {
      user: null,
      error:
        err instanceof Error
          ? err.message
          : "Unable to verify authentication session",
    };
  }
}

export function createSessionRefresher(
  fetchMe: () => Promise<{ data: { user: AuthUser } }>
): () => Promise<{ user: AuthUser | null; error: string | null }> {
  let inFlight: Promise<{ user: AuthUser | null; error: string | null }> | null =
    null;

  return () => {
    if (!inFlight) {
      inFlight = restoreAuthSession(fetchMe).finally(() => {
        inFlight = null;
      });
    }
    return inFlight;
  };
}

export async function performLogout(params: {
  apiLogout: () => Promise<unknown>;
  disconnectSocket: () => void;
  clearAuthState: () => void;
}): Promise<void> {
  try {
    await params.apiLogout();
  } catch {
    // Clear local state and disconnect socket even if logout API fails
  } finally {
    params.disconnectSocket();
    params.clearAuthState();
  }
}
