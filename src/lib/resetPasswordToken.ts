export interface BrowserWindowLike {
  location: {
    hash: string;
    pathname: string;
    search: string;
  };
  history: {
    replaceState: (data: unknown, unused: string, url?: string | null) => void;
  };
}

/**
 * Extracts a password reset token from a URL fragment (`#token=...`).
 * Never reads from query parameters so tokens are not sent in HTTP requests or logs.
 */
export function extractResetTokenFromHash(hash: string): string | null {
  if (!hash || typeof hash !== "string") return null;
  const trimmed = hash.startsWith("#") ? hash.slice(1) : hash;
  if (!trimmed) return null;

  const params = new URLSearchParams(trimmed);
  const rawToken = params.get("token");
  if (!rawToken) return null;

  const normalized = rawToken.trim();
  return normalized.length > 0 ? normalized : null;
}

/**
 * Reads the reset token from `window.location.hash` and immediately clears the
 * fragment from browser history using `history.replaceState`.
 */
export function readAndClearResetTokenFromWindow(
  win: BrowserWindowLike | undefined = typeof window !== "undefined"
    ? window
    : undefined
): string | null {
  if (!win) return null;
  const token = extractResetTokenFromHash(win.location.hash);
  if (win.location.hash) {
    const cleanUrl = `${win.location.pathname}${win.location.search}`;
    win.history.replaceState(null, "", cleanUrl);
  }
  return token;
}
