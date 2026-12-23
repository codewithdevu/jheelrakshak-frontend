import test from "node:test";
import assert from "node:assert/strict";
import {
  CITIZEN_SIDEBAR_STORAGE_KEY,
  isCitizenDrawerOpenForPath,
  isCitizenNavItemActive,
  readCitizenSidebarCollapsed,
  resolveClosedDrawerPathname,
  writeCitizenSidebarCollapsed,
} from "./citizenNav.ts";

test("isCitizenNavItemActive matches exact routes and complaint detail subpaths", () => {
  assert.equal(isCitizenNavItemActive("/citizen/dashboard", "/citizen/dashboard"), true);
  assert.equal(isCitizenNavItemActive("/citizen/dashboard", "/citizen/complaints"), false);

  assert.equal(isCitizenNavItemActive("/citizen/complaints", "/citizen/complaints"), true);
  assert.equal(
    isCitizenNavItemActive("/citizen/complaints", "/citizen/complaints/6b2188a98176dfb4580a8e27"),
    true
  );
  assert.equal(isCitizenNavItemActive("/citizen/complaints", "/citizen/report"), false);

  assert.equal(
    isCitizenNavItemActive("/citizen/notifications", "/citizen/notifications"),
    true
  );
  assert.equal(isCitizenNavItemActive("/citizen/map", "/citizen/map"), true);
  assert.equal(isCitizenNavItemActive("/citizen/map", "/map"), false);
  assert.equal(isCitizenNavItemActive("/citizen/report", "/citizen/report"), true);
  assert.equal(isCitizenNavItemActive("/citizen/dashboard", null), false);
});

test("readCitizenSidebarCollapsed and writeCitizenSidebarCollapsed persist state safely", () => {
  const map = new Map<string, string>();
  const mockStorage = {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
  };

  assert.equal(readCitizenSidebarCollapsed(mockStorage), false);

  writeCitizenSidebarCollapsed(true, mockStorage);
  assert.equal(map.get(CITIZEN_SIDEBAR_STORAGE_KEY), "1");
  assert.equal(readCitizenSidebarCollapsed(mockStorage), true);

  writeCitizenSidebarCollapsed(false, mockStorage);
  assert.equal(map.get(CITIZEN_SIDEBAR_STORAGE_KEY), "0");
  assert.equal(readCitizenSidebarCollapsed(mockStorage), false);

  const throwingStorage = {
    getItem: () => {
      throw new Error("blocked");
    },
    setItem: () => {
      throw new Error("blocked");
    },
  };
  assert.equal(readCitizenSidebarCollapsed(throwingStorage), false);
  assert.doesNotThrow(() => writeCitizenSidebarCollapsed(true, throwingStorage));
});

test("drawer pathname sync closes safely on native close, repeated close, navigation, and resize", () => {
  assert.equal(isCitizenDrawerOpenForPath(null, "/citizen/dashboard"), false);
  assert.equal(
    isCitizenDrawerOpenForPath("/citizen/dashboard", "/citizen/dashboard"),
    true
  );
  // Navigating to another route auto-closes the drawer view
  assert.equal(
    isCitizenDrawerOpenForPath("/citizen/dashboard", "/citizen/complaints"),
    false
  );

  // Native close event when dialog.open is false clears previous pathname
  assert.equal(resolveClosedDrawerPathname("/citizen/dashboard", false), null);
  // If native dialog still reports open, preserve state
  assert.equal(
    resolveClosedDrawerPathname("/citizen/dashboard", true),
    "/citizen/dashboard"
  );
  // Repeated close events stay idempotent (null -> null)
  assert.equal(resolveClosedDrawerPathname(null, false), null);
});
