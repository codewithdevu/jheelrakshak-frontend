import test from "node:test";
import assert from "node:assert/strict";
import {
  buildConnectSources,
  buildCspPolicy,
  buildSecurityHeaders,
} from "./securityHeaders.ts";

test("1. Production CSP omits unsafe-eval and wildcards while allowing required app origins", () => {
  const csp = buildCspPolicy({
    isDev: false,
    apiUrl: "https://api.jheelrakshak.example/api",
    socketUrl: "https://api.jheelrakshak.example",
  });

  assert.equal(csp.includes("'unsafe-eval'"), false);
  assert.equal(csp.includes("'wasm-unsafe-eval'"), false);
  assert.equal(csp.includes("img-src *"), false);
  assert.equal(csp.includes("connect-src *"), false);
  assert.ok(csp.includes("default-src 'self'"));
  assert.ok(csp.includes("script-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/client"));
  assert.ok(csp.includes("script-src-attr 'none'"));
  assert.ok(csp.includes("style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style"));
  assert.ok(csp.includes("frame-src https://accounts.google.com/gsi/"));
  assert.ok(csp.includes("https://res.cloudinary.com"));
  assert.ok(csp.includes("https://tile.openstreetmap.org"));
  assert.ok(csp.includes("https://server.arcgisonline.com"));
  assert.ok(csp.includes("https://api.maptiler.com"));
  assert.equal(csp.includes("basemaps.cartocdn.com"), false);
  assert.ok(
    csp.includes(
      "connect-src 'self' https://api.jheelrakshak.example https://accounts.google.com/gsi/ https://api.maptiler.com https://tile.openstreetmap.org https://server.arcgisonline.com wss://api.jheelrakshak.example"
    )
  );
  assert.equal(csp.includes("https://accounts.google.com/*"), false);
  assert.ok(csp.includes("frame-ancestors 'none'"));
  assert.ok(csp.includes("object-src 'none'"));
  assert.ok(csp.includes("base-uri 'self'"));
  assert.ok(csp.includes("form-action 'self'"));
});

test("2. Development CSP separates dev policy with unsafe-eval and local HMR websockets", () => {
  const csp = buildCspPolicy({
    isDev: true,
    apiUrl: "http://localhost:5001/api",
    socketUrl: "http://localhost:5001",
  });

  assert.ok(
    csp.includes(
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://accounts.google.com/gsi/client"
    )
  );
  assert.ok(csp.includes("http://localhost:5001"));
  assert.ok(csp.includes("ws://localhost:5001"));
  assert.ok(csp.includes("ws://localhost:3000"));
  assert.equal(csp.includes("upgrade-insecure-requests"), false);

  const devConnect = buildConnectSources({ isDev: true });
  assert.equal(devConnect.includes("*"), false);
});

test("3. Security headers include nosniff, Referrer-Policy, Permissions-Policy, and conditional HSTS", () => {
  const httpHeaders = buildSecurityHeaders({
    isDev: false,
    apiUrl: "http://localhost:5001/api",
    socketUrl: "http://localhost:5001",
  });
  const mapHttp = new Map(httpHeaders.map((h) => [h.key, h.value]));

  assert.equal(mapHttp.get("X-Content-Type-Options"), "nosniff");
  assert.equal(
    mapHttp.get("Referrer-Policy"),
    "strict-origin-when-cross-origin"
  );
  assert.equal(mapHttp.get("X-Frame-Options"), "DENY");
  assert.equal(
    mapHttp.get("Permissions-Policy"),
    "camera=(), microphone=(), geolocation=(self)"
  );
  assert.equal(mapHttp.has("Strict-Transport-Security"), false);

  const httpsHeaders = buildSecurityHeaders({
    isDev: false,
    apiUrl: "https://api.jheelrakshak.example/api",
    socketUrl: "https://api.jheelrakshak.example",
  });
  const mapHttps = new Map(httpsHeaders.map((h) => [h.key, h.value]));
  assert.equal(
    mapHttps.get("Strict-Transport-Security"),
    "max-age=31536000; includeSubDomains"
  );
  assert.ok(
    mapHttps.get("Content-Security-Policy")?.includes("upgrade-insecure-requests")
  );
});
