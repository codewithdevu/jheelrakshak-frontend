import test from "node:test";
import assert from "node:assert/strict";
import {
  createSessionRefresher,
  getRoleDashboardPath,
  performLogout,
  resolveAuthAccess,
  resolveGuestOnlyAccess,
  restoreAuthSession,
} from "./authGuard.ts";
import type { AuthUser } from "../types/auth.ts";

const makeUser = (role: AuthUser["role"]): AuthUser => ({
  id: `user-${role}`,
  name: `Test ${role}`,
  email: `${role}@example.com`,
  role,
  assignedWard: role === "officer" ? "ward-1" : null,
  createdAt: "2026-12-13T00:00:00.000Z",
});

test("1. Valid citizen session allows citizen routes", async () => {
  const citizen = makeUser("citizen");
  const session = await restoreAuthSession(async () => ({
    data: { user: citizen },
  }));
  assert.deepEqual(session, { user: citizen, error: null });

  const decision = resolveAuthAccess({
    user: session.user,
    isLoading: false,
    error: session.error,
    allowedRoles: ["citizen"],
  });
  assert.deepEqual(decision, { status: "allow" });
});

test("2. Valid officer session allows officer routes", async () => {
  const officer = makeUser("officer");
  const session = await restoreAuthSession(async () => ({
    data: { user: officer },
  }));
  assert.deepEqual(session, { user: officer, error: null });

  const decision = resolveAuthAccess({
    user: session.user,
    isLoading: false,
    error: session.error,
    allowedRoles: ["officer"],
  });
  assert.deepEqual(decision, { status: "allow" });
});

test("3. Valid admin session allows admin routes", async () => {
  const admin = makeUser("admin");
  const session = await restoreAuthSession(async () => ({
    data: { user: admin },
  }));
  assert.deepEqual(session, { user: admin, error: null });

  const decision = resolveAuthAccess({
    user: session.user,
    isLoading: false,
    error: session.error,
    allowedRoles: ["admin"],
  });
  assert.deepEqual(decision, { status: "allow" });
});

test("4. Unauthenticated session (401/403) resolves to redirect_login without error banner", async () => {
  const session = await restoreAuthSession(async () => {
    const err = new Error("Authentication required") as Error & { status: number };
    err.status = 401;
    throw err;
  });
  assert.deepEqual(session, { user: null, error: null });

  const decision = resolveAuthAccess({
    user: session.user,
    isLoading: false,
    error: session.error,
    allowedRoles: ["citizen"],
  });
  assert.deepEqual(decision, { status: "redirect_login" });
});

test("5. Wrong-role access redirects each role to its own dashboard", () => {
  const citizen = makeUser("citizen");
  const officer = makeUser("officer");
  const admin = makeUser("admin");

  assert.deepEqual(
    resolveAuthAccess({
      user: citizen,
      isLoading: false,
      error: null,
      allowedRoles: ["officer"],
    }),
    { status: "redirect_role", destination: "/citizen/dashboard" }
  );

  assert.deepEqual(
    resolveAuthAccess({
      user: officer,
      isLoading: false,
      error: null,
      allowedRoles: ["admin"],
    }),
    { status: "redirect_role", destination: "/officer/dashboard" }
  );

  assert.deepEqual(
    resolveAuthAccess({
      user: admin,
      isLoading: false,
      error: null,
      allowedRoles: ["citizen"],
    }),
    { status: "redirect_role", destination: "/admin/dashboard" }
  );

  assert.equal(getRoleDashboardPath("citizen"), "/citizen/dashboard");
  assert.equal(getRoleDashboardPath("officer"), "/officer/dashboard");
  assert.equal(getRoleDashboardPath("admin"), "/admin/dashboard");
});

test("6. API/network failure surfaces error state separately from unauthenticated redirect", async () => {
  const session = await restoreAuthSession(async () => {
    throw new TypeError("Failed to fetch");
  });
  assert.equal(session.user, null);
  assert.equal(session.error, "Failed to fetch");

  const decision = resolveAuthAccess({
    user: session.user,
    isLoading: false,
    error: session.error,
    allowedRoles: ["citizen"],
  });
  assert.deepEqual(decision, { status: "error", message: "Failed to fetch" });
});

test("7. createSessionRefresher deduplicates concurrent /api/auth/me calls and clears ref after settlement", async () => {
  let fetchCount = 0;
  let shouldFail = false;
  const citizen = makeUser("citizen");

  const refresher = createSessionRefresher(async () => {
    fetchCount++;
    await new Promise((r) => setTimeout(r, 30));
    if (shouldFail) throw new Error("Temporary error");
    return { data: { user: citizen } };
  });

  // Concurrent calls share one request
  const [r1, r2] = await Promise.all([refresher(), refresher()]);
  assert.equal(fetchCount, 1);
  assert.deepEqual(r1, { user: citizen, error: null });
  assert.deepEqual(r2, { user: citizen, error: null });

  // After settlement, ref is cleared so a new call triggers a fresh request (even after failure)
  shouldFail = true;
  const r3 = await refresher();
  assert.equal(fetchCount, 2);
  assert.equal(r3.error, "Temporary error");

  shouldFail = false;
  const r4 = await refresher();
  assert.equal(fetchCount, 3);
  assert.deepEqual(r4, { user: citizen, error: null });
});

test("8. performLogout clears auth state and disconnects socket even if logout API fails", async () => {
  let socketDisconnected = 0;
  let stateCleared = 0;

  await performLogout({
    apiLogout: async () => {
      throw new Error("Network error");
    },
    disconnectSocket: () => {
      socketDisconnected++;
    },
    clearAuthState: () => {
      stateCleared++;
    },
  });

  assert.equal(socketDisconnected, 1);
  assert.equal(stateCleared, 1);
});

test("9. Expired citizen and officer sessions clear stale user via refresher and redirect to /login", async () => {
  let expired = false;
  let currentRole: AuthUser["role"] = "citizen";

  const refresher = createSessionRefresher(async () => {
    if (expired) {
      const err = new Error("Token expired") as Error & { status: number };
      err.status = 401;
      throw err;
    }
    return { data: { user: makeUser(currentRole) } };
  });

  // Citizen valid -> expired
  const citValid = await refresher();
  assert.equal(citValid.user?.role, "citizen");
  expired = true;
  const citExpired = await refresher();
  assert.deepEqual(citExpired, { user: null, error: null });
  assert.deepEqual(
    resolveAuthAccess({
      user: citExpired.user,
      isLoading: false,
      error: citExpired.error,
      allowedRoles: ["citizen"],
    }),
    { status: "redirect_login" }
  );

  // Officer valid -> expired
  expired = false;
  currentRole = "officer";
  const offValid = await refresher();
  assert.equal(offValid.user?.role, "officer");
  expired = true;
  const offExpired = await refresher();
  assert.deepEqual(offExpired, { user: null, error: null });
  assert.deepEqual(
    resolveAuthAccess({
      user: offExpired.user,
      isLoading: false,
      error: offExpired.error,
      allowedRoles: ["officer"],
    }),
    { status: "redirect_login" }
  );
});

test("10. Login/Register guest guard redirects authenticated roles and surfaces network errors separately", () => {
  assert.deepEqual(
    resolveGuestOnlyAccess({ user: null, isLoading: true, error: null }),
    { status: "loading" }
  );
  assert.deepEqual(
    resolveGuestOnlyAccess({ user: null, isLoading: false, error: null }),
    { status: "allow" }
  );
  assert.deepEqual(
    resolveGuestOnlyAccess({
      user: makeUser("citizen"),
      isLoading: false,
      error: null,
    }),
    { status: "redirect_role", destination: "/citizen/dashboard" }
  );
  assert.deepEqual(
    resolveGuestOnlyAccess({
      user: makeUser("officer"),
      isLoading: false,
      error: null,
    }),
    { status: "redirect_role", destination: "/officer/dashboard" }
  );
  assert.deepEqual(
    resolveGuestOnlyAccess({
      user: makeUser("admin"),
      isLoading: false,
      error: null,
    }),
    { status: "redirect_role", destination: "/admin/dashboard" }
  );
  assert.deepEqual(
    resolveGuestOnlyAccess({
      user: null,
      isLoading: false,
      error: "Network error",
    }),
    { status: "error", message: "Network error" }
  );
});
