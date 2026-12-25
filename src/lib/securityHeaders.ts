export interface SecurityHeaderEntry {
  key: string;
  value: string;
}

export interface CspOptions {
  isDev?: boolean;
  apiUrl?: string;
  socketUrl?: string;
  enableUpgradeInsecure?: boolean;
}

export interface SecurityHeadersOptions extends CspOptions {
  enableHsts?: boolean;
}

export function extractOrigin(url?: string): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

export function toWebSocketOrigin(origin: string): string | null {
  if (origin.startsWith("https://")) {
    return `wss://${origin.slice("https://".length)}`;
  }
  if (origin.startsWith("http://")) {
    return `ws://${origin.slice("http://".length)}`;
  }
  return null;
}

const GOOGLE_IDENTITY_ORIGIN = "https://accounts.google.com/gsi/";
const GOOGLE_IDENTITY_SCRIPT = "https://accounts.google.com/gsi/client";
const GOOGLE_IDENTITY_STYLE = "https://accounts.google.com/gsi/style";

export function buildConnectSources(options: CspOptions = {}): string[] {
  const isDev = options.isDev ?? process.env.NODE_ENV !== "production";
  const apiOrigin =
    extractOrigin(options.apiUrl ?? process.env.NEXT_PUBLIC_API_URL) ??
    "http://localhost:5000";
  const socketOrigin =
    extractOrigin(options.socketUrl ?? process.env.NEXT_PUBLIC_SOCKET_URL) ??
    "http://localhost:5000";

  const sources = new Set<string>([
    "'self'",
    apiOrigin,
    socketOrigin,
    GOOGLE_IDENTITY_ORIGIN,
    "https://api.maptiler.com",
    "https://tile.openstreetmap.org",
    "https://server.arcgisonline.com",
  ]);

  const wsOrigin = toWebSocketOrigin(socketOrigin);
  if (wsOrigin) {
    sources.add(wsOrigin);
  }

  if (isDev) {
    // Allow local Next.js HMR websockets without wildcard ws:
    sources.add("ws://localhost:3000");
    sources.add("ws://127.0.0.1:3000");
    sources.add("ws://localhost:3001");
    sources.add("ws://127.0.0.1:3001");
  }

  return Array.from(sources);
}

export function buildCspPolicy(options: CspOptions = {}): string {
  const isDev = options.isDev ?? process.env.NODE_ENV !== "production";
  const connectSrc = buildConnectSources({ ...options, isDev }).join(" ");
  const scriptSrc = isDev
    ? `'self' 'unsafe-inline' 'unsafe-eval' ${GOOGLE_IDENTITY_SCRIPT}`
    : `'self' 'unsafe-inline' ${GOOGLE_IDENTITY_SCRIPT}`;

  const directives = [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "script-src-attr 'none'",
    `style-src 'self' 'unsafe-inline' ${GOOGLE_IDENTITY_STYLE}`,
    "img-src 'self' data: blob: https://res.cloudinary.com https://tile.openstreetmap.org https://server.arcgisonline.com https://api.maptiler.com",
    "font-src 'self' data:",
    `connect-src ${connectSrc}`,
    "worker-src 'self' blob:",
    "media-src 'self'",
    "manifest-src 'self'",
    `frame-src ${GOOGLE_IDENTITY_ORIGIN}`,
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ];

  if (options.enableUpgradeInsecure) {
    directives.push("upgrade-insecure-requests");
  }

  return directives.join("; ");
}

export function isHttpsDeployment(options: SecurityHeadersOptions = {}): boolean {
  const isDev = options.isDev ?? process.env.NODE_ENV !== "production";
  if (isDev) return false;
  if (options.enableHsts !== undefined) {
    return options.enableHsts;
  }
  const apiUrl = options.apiUrl ?? process.env.NEXT_PUBLIC_API_URL ?? "";
  return (
    process.env.ENABLE_HSTS === "true" ||
    process.env.VERCEL === "1" ||
    apiUrl.startsWith("https://")
  );
}

export function buildSecurityHeaders(
  options: SecurityHeadersOptions = {}
): SecurityHeaderEntry[] {
  const httpsEnabled = isHttpsDeployment(options);
  const csp = buildCspPolicy({
    ...options,
    enableUpgradeInsecure: options.enableUpgradeInsecure ?? httpsEnabled,
  });

  const headers: SecurityHeaderEntry[] = [
    {
      key: "Content-Security-Policy",
      value: csp,
    },
    {
      key: "X-Content-Type-Options",
      value: "nosniff",
    },
    {
      key: "Referrer-Policy",
      value: "strict-origin-when-cross-origin",
    },
    {
      key: "X-Frame-Options",
      value: "DENY",
    },
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=(self)",
    },
  ];

  if (httpsEnabled) {
    headers.push({
      key: "Strict-Transport-Security",
      value: "max-age=31536000; includeSubDomains",
    });
  }

  return headers;
}
