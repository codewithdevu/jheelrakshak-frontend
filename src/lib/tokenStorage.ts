export const ACCESS_TOKEN_STORAGE_KEY = "jr_access_token";
export const REFRESH_TOKEN_STORAGE_KEY = "jr_refresh_token";
export const LEGACY_SESSION_HINT_KEY = "jr_has_session";

export type TokenStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function resolveStorage(storage?: TokenStorage | null): TokenStorage | null {
  if (storage !== undefined) {
    return storage;
  }
  if (typeof window === "undefined") {
    return null;
  }
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function getAccessToken(storage?: TokenStorage | null): string | null {
  const target = resolveStorage(storage);
  if (!target) return null;
  try {
    const val = target.getItem(ACCESS_TOKEN_STORAGE_KEY);
    return val && val.trim().length > 0 ? val.trim() : null;
  } catch {
    return null;
  }
}

export function getRefreshToken(storage?: TokenStorage | null): string | null {
  const target = resolveStorage(storage);
  if (!target) return null;
  try {
    const val = target.getItem(REFRESH_TOKEN_STORAGE_KEY);
    return val && val.trim().length > 0 ? val.trim() : null;
  } catch {
    return null;
  }
}

export function hasStoredAuthTokens(storage?: TokenStorage | null): boolean {
  return Boolean(getAccessToken(storage) || getRefreshToken(storage));
}

export function setAuthTokens(
  tokens: { accessToken: string; refreshToken: string },
  storage?: TokenStorage | null
): void {
  const target = resolveStorage(storage);
  if (!target) return;
  try {
    target.setItem(ACCESS_TOKEN_STORAGE_KEY, tokens.accessToken);
    target.setItem(REFRESH_TOKEN_STORAGE_KEY, tokens.refreshToken);
    target.removeItem(LEGACY_SESSION_HINT_KEY);
  } catch {
    // Ignore storage access failures in restricted environments
  }
}

export function clearAuthTokens(storage?: TokenStorage | null): void {
  const target = resolveStorage(storage);
  if (!target) return;
  try {
    target.removeItem(ACCESS_TOKEN_STORAGE_KEY);
    target.removeItem(REFRESH_TOKEN_STORAGE_KEY);
    target.removeItem(LEGACY_SESSION_HINT_KEY);
  } catch {
    // Ignore storage access failures in restricted environments
  }
}
