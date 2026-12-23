import test from "node:test";
import assert from "node:assert/strict";
import {
  ApiError,
  createApiClient,
  executeRequest,
  registerAuthFailureHandler,
  shouldAttachBearer,
  shouldSkipAuthRefresh,
  uploadWithAuth,
  type XhrLike,
} from "./api.ts";
import {
  getRoleDashboardPath,
  resolveAuthAccess,
  shouldVerifyAuthSession,
} from "./authGuard.ts";
import {
  type BroadcastChannelLike,
  DEFAULT_MUTEX_TTL_MS,
  DEFAULT_MUTEX_WAIT_MS,
  FALLBACK_MUTEX_STORAGE_KEY,
  shouldClearSessionFromStorageEvent,
  type WebLocksLike,
} from "./crossTabAuth.ts";
import {
  buildSocketAuthPayload,
  handleSocketAuthFailure,
} from "./socketAuth.ts";
import {
  ACCESS_TOKEN_STORAGE_KEY,
  clearAuthTokens,
  getAccessToken,
  getRefreshToken,
  hasStoredAuthTokens,
  LEGACY_SESSION_HINT_KEY,
  REFRESH_TOKEN_STORAGE_KEY,
  setAuthTokens,
  type TokenStorage,
} from "./tokenStorage.ts";

function makeMemoryStorage(): TokenStorage & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
  };
}

test("1. Token storage persists login/register tokens, clears legacy hint, and wipes on logout", () => {
  const storage = makeMemoryStorage();
  storage.setItem(LEGACY_SESSION_HINT_KEY, "1");

  setAuthTokens(
    { accessToken: "acc-1", refreshToken: "ref-1" },
    storage
  );
  assert.equal(getAccessToken(storage), "acc-1");
  assert.equal(getRefreshToken(storage), "ref-1");
  assert.equal(hasStoredAuthTokens(storage), true);
  assert.equal(storage.getItem(LEGACY_SESSION_HINT_KEY), null);
  assert.equal(storage.getItem(ACCESS_TOKEN_STORAGE_KEY), "acc-1");
  assert.equal(storage.getItem(REFRESH_TOKEN_STORAGE_KEY), "ref-1");

  clearAuthTokens(storage);
  assert.equal(getAccessToken(storage), null);
  assert.equal(getRefreshToken(storage), null);
  assert.equal(hasStoredAuthTokens(storage), false);
});

test("2. Protected API requests attach Authorization Bearer header and never send credentials", async () => {
  const storage = makeMemoryStorage();
  setAuthTokens({ accessToken: "acc-xyz", refreshToken: "ref-xyz" }, storage);

  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const fakeFetch: typeof fetch = async (input, init) => {
    calls.push({ url: String(input), init });
    return new Response(JSON.stringify({ success: true, data: { ok: 1 } }), {
      status: 200,
    });
  };

  await executeRequest(
    "/complaints/my",
    { method: "GET" },
    { fetchFn: fakeFetch, storage, apiUrl: "https://api.example/api" }
  );

  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://api.example/api/complaints/my");
  assert.equal(calls[0].init?.credentials, undefined);
  assert.equal(
    (calls[0].init?.headers as Record<string, string>).Authorization,
    "Bearer acc-xyz"
  );

  // Public routes omit Authorization header
  await executeRequest(
    "/public/stats",
    { method: "GET" },
    { fetchFn: fakeFetch, storage, apiUrl: "https://api.example/api" }
  );
  assert.equal(
    (calls[1].init?.headers as Record<string, string>).Authorization,
    undefined
  );
});

test("3. Concurrent 401 responses share a single refresh call and retry original requests once", async () => {
  const storage = makeMemoryStorage();
  setAuthTokens({ accessToken: "expired-acc", refreshToken: "ref-1" }, storage);

  let refreshCalls = 0;
  const endpointCalls: string[] = [];

  const fakeFetch: typeof fetch = async (input, init) => {
    const url = String(input);
    const authHeader = (init?.headers as Record<string, string> | undefined)
      ?.Authorization;

    if (url.endsWith("/auth/refresh")) {
      refreshCalls++;
      // Small delay ensures concurrent 401 callers hit the in-flight lock
      await new Promise((r) => setTimeout(r, 15));
      return new Response(
        JSON.stringify({
          success: true,
          data: { accessToken: "fresh-acc", refreshToken: "ref-2" },
        }),
        { status: 200 }
      );
    }

    endpointCalls.push(`${url}:${authHeader}`);
    if (authHeader === "Bearer expired-acc") {
      return new Response(JSON.stringify({ message: "Access token expired" }), {
        status: 401,
      });
    }
    return new Response(JSON.stringify({ success: true, data: { url } }), {
      status: 200,
    });
  };

  const [r1, r2] = await Promise.all([
    executeRequest<{ success: boolean }>(
      "/complaints/my",
      {},
      { fetchFn: fakeFetch, storage, apiUrl: "https://api.example/api" }
    ),
    executeRequest<{ success: boolean }>(
      "/notifications",
      {},
      { fetchFn: fakeFetch, storage, apiUrl: "https://api.example/api" }
    ),
  ]);

  assert.equal(r1.success, true);
  assert.equal(r2.success, true);
  assert.equal(refreshCalls, 1);
  assert.equal(getAccessToken(storage), "fresh-acc");
  assert.equal(getRefreshToken(storage), "ref-2");
  assert.ok(
    endpointCalls.includes(
      "https://api.example/api/complaints/my:Bearer fresh-acc"
    )
  );
  assert.ok(
    endpointCalls.includes(
      "https://api.example/api/notifications:Bearer fresh-acc"
    )
  );
});

test("4. Refresh failure and repeated 401 prevent infinite loops and invoke auth failure cleanup", async () => {
  const storage = makeMemoryStorage();
  setAuthTokens({ accessToken: "bad-acc", refreshToken: "bad-ref" }, storage);

  let authFailures = 0;
  registerAuthFailureHandler(() => {
    authFailures++;
  });

  try {
    let refreshAttempts = 0;
    const fakeFetch: typeof fetch = async (input) => {
      if (String(input).endsWith("/auth/refresh")) {
        refreshAttempts++;
        return new Response(JSON.stringify({ message: "Token revoked" }), {
          status: 401,
        });
      }
      return new Response(JSON.stringify({ message: "Unauthorized" }), {
        status: 401,
      });
    };

    await assert.rejects(
      () =>
        executeRequest(
          "/auth/me",
          {},
          { fetchFn: fakeFetch, storage, apiUrl: "https://api.example/api" }
        ),
      (err: Error & { status?: number }) => err.status === 401
    );

    assert.equal(refreshAttempts, 1);
    assert.equal(authFailures, 1);
    assert.equal(hasStoredAuthTokens(storage), false);
  } finally {
    registerAuthFailureHandler(null);
  }
});

test("5. Multipart XHR upload attaches Authorization Bearer, omits manual Content-Type, preserves progress, and retries on 401", async () => {
  const storage = makeMemoryStorage();
  setAuthTokens({ accessToken: "old-upload-acc", refreshToken: "ref-u1" }, storage);

  const recordedXhrs: Array<{
    url: string;
    headers: Record<string, string>;
  }> = [];
  let attempt = 0;
  const progressEvents: number[] = [];

  const createMockXhr = (): XhrLike => {
    const headers: Record<string, string> = {};
    let openedUrl = "";
    const xhr: XhrLike = {
      status: 0,
      responseText: "",
      upload: { onprogress: null },
      onload: null,
      onerror: null,
      open(_method, url) {
        openedUrl = url;
      },
      setRequestHeader(name, value) {
        headers[name] = value;
      },
      send() {
        attempt++;
        recordedXhrs.push({ url: openedUrl, headers: { ...headers } });
        xhr.upload.onprogress?.({
          lengthComputable: true,
          loaded: 50,
          total: 100,
        } as ProgressEvent);
        if (attempt === 1) {
          xhr.status = 401;
          xhr.responseText = JSON.stringify({ message: "Access token expired" });
        } else {
          xhr.status = 201;
          xhr.responseText = JSON.stringify({
            success: true,
            data: { complaint: { _id: "c1" } },
          });
        }
        xhr.onload?.();
      },
    };
    return xhr;
  };

  const fakeFormData = {} as FormData;
  const result = await uploadWithAuth<{ success: boolean }>(
    {
      endpoint: "/complaints",
      formData: fakeFormData,
      onProgress: (p) => progressEvents.push(p),
    },
    {
      createXhr: createMockXhr,
      storage,
      apiUrl: "https://api.example/api",
      refreshFn: async () => {
        setAuthTokens(
          { accessToken: "fresh-upload-acc", refreshToken: "ref-u2" },
          storage
        );
        return "fresh-upload-acc";
      },
    }
  );

  assert.equal(result.success, true);
  assert.equal(recordedXhrs.length, 2);
  assert.equal(
    recordedXhrs[0].headers.Authorization,
    "Bearer old-upload-acc"
  );
  assert.equal(
    recordedXhrs[1].headers.Authorization,
    "Bearer fresh-upload-acc"
  );
  assert.equal(recordedXhrs[0].headers["Content-Type"], undefined);
  assert.equal(recordedXhrs[1].headers["Content-Type"], undefined);
  assert.deepEqual(progressEvents, [50, 50]);
});

test("6. Socket.IO auth helper passes handshake token and refreshes/reconnects or disconnects safely", async () => {
  const storage = makeMemoryStorage();
  setAuthTokens({ accessToken: "sock-acc-1", refreshToken: "sock-ref-1" }, storage);

  assert.deepEqual(buildSocketAuthPayload(storage), { token: "sock-acc-1" });

  let reconnected = 0;
  let disconnected = 0;
  const res1 = await handleSocketAuthFailure({
    message: "Invalid or expired token",
    refreshTokenFn: async () => {
      setAuthTokens(
        { accessToken: "sock-acc-2", refreshToken: "sock-ref-2" },
        storage
      );
      return "sock-acc-2";
    },
    reconnectFn: () => {
      reconnected++;
    },
    disconnectFn: () => {
      disconnected++;
    },
    storage,
  });
  assert.equal(res1, "reconnected");
  assert.equal(reconnected, 1);
  assert.equal(disconnected, 0);
  assert.deepEqual(buildSocketAuthPayload(storage), { token: "sock-acc-2" });

  // Revoked/deactivated socket disconnects and wipes tokens immediately
  let unrecoverable = 0;
  const res2 = await handleSocketAuthFailure({
    message: "Account is deactivated",
    refreshTokenFn: async () => "should-not-run",
    reconnectFn: () => {},
    disconnectFn: () => {
      disconnected++;
    },
    onUnrecoverableAuth: () => {
      unrecoverable++;
    },
    storage,
  });
  assert.equal(res2, "disconnected");
  assert.equal(disconnected, 1);
  assert.equal(unrecoverable, 1);
  assert.equal(hasStoredAuthTokens(storage), false);
});

test("7. Protected route reload restoration & role access preserve Citizen, Officer, and Admin RBAC", () => {
  assert.equal(
    shouldVerifyAuthSession({
      pathname: "/citizen/dashboard",
      hasSessionHint: true,
      hasServerChecked: false,
    }),
    true
  );
  assert.equal(
    shouldVerifyAuthSession({
      pathname: "/citizen/dashboard",
      hasSessionHint: false,
      hasServerChecked: true,
    }),
    false
  );

  for (const role of ["citizen", "officer", "admin"] as const) {
    assert.deepEqual(
      resolveAuthAccess({
        user: {
          id: "u-1",
          name: "Test",
          email: "t@example.com",
          role,
          createdAt: "2026-12-17T00:00:00.000Z",
        },
        isLoading: false,
        error: null,
        allowedRoles: [role],
      }),
      { status: "allow" }
    );
    assert.ok(getRoleDashboardPath(role).startsWith(`/${role}`));
  }
});

function createSharedWebLocks(): WebLocksLike {
  const tails = new Map<string, Promise<unknown>>();
  return {
    request<T>(name: string, callback: () => Promise<T>): Promise<T> {
      const prev = tails.get(name) ?? Promise.resolve();
      const next = prev.then(
        () => callback(),
        () => callback()
      );
      tails.set(
        name,
        next.catch(() => {})
      );
      return next;
    },
  };
}

function createMemoryBroadcastBus(): () => BroadcastChannelLike {
  const listeners = new Set<(event: { data?: unknown }) => void>();
  return () => {
    let closed = false;
    const owned = new Set<(event: { data?: unknown }) => void>();
    return {
      postMessage(message: unknown) {
        if (closed) return;
        for (const fn of Array.from(listeners)) {
          if (!owned.has(fn)) {
            fn({ data: message });
          }
        }
      },
      addEventListener(_type, fn) {
        owned.add(fn);
        listeners.add(fn);
      },
      removeEventListener(_type, fn) {
        owned.delete(fn);
        listeners.delete(fn);
      },
      close() {
        closed = true;
        for (const fn of owned) {
          listeners.delete(fn);
        }
        owned.clear();
      },
    };
  };
}

test("8. Two tabs hitting 401 simultaneously coordinate via Web Locks so only one /auth/refresh runs", async () => {
  const sharedStorage = makeMemoryStorage();
  const sharedLocks = createSharedWebLocks();
  const channelFactory = createMemoryBroadcastBus();
  setAuthTokens({ accessToken: "AT1", refreshToken: "RT1" }, sharedStorage);

  let refreshRequests = 0;
  const submittedRefreshTokens: string[] = [];

  const sharedFetch: typeof fetch = async (input, init) => {
    const url = String(input);
    if (url.endsWith("/auth/refresh")) {
      refreshRequests++;
      const parsed = JSON.parse(String(init?.body || "{}")) as {
        refreshToken?: string;
      };
      submittedRefreshTokens.push(parsed.refreshToken || "");
      await new Promise((r) => setTimeout(r, 20));
      if (parsed.refreshToken !== "RT1") {
        return new Response(JSON.stringify({ message: "Already rotated" }), {
          status: 409,
        });
      }
      return new Response(
        JSON.stringify({
          success: true,
          data: { accessToken: "AT2", refreshToken: "RT2" },
        }),
        { status: 200 }
      );
    }

    const auth = (init?.headers as Record<string, string> | undefined)
      ?.Authorization;
    if (auth === "Bearer AT1") {
      return new Response(JSON.stringify({ message: "Access token expired" }), {
        status: 401,
      });
    }
    if (auth === "Bearer AT2") {
      return new Response(JSON.stringify({ success: true, data: { ok: 1 } }), {
        status: 200,
      });
    }
    return new Response(JSON.stringify({ message: "Unauthorized" }), {
      status: 401,
    });
  };

  // Separate client instances simulate separate browser tab heaps sharing only storage & Web Locks
  const tabA = createApiClient({
    storage: sharedStorage,
    locks: sharedLocks,
    fetchFn: sharedFetch,
    apiUrl: "https://api.example/api",
    broadcastChannelFactory: channelFactory,
  });
  const tabB = createApiClient({
    storage: sharedStorage,
    locks: sharedLocks,
    fetchFn: sharedFetch,
    apiUrl: "https://api.example/api",
    broadcastChannelFactory: channelFactory,
  });

  const [resA, resB] = await Promise.all([
    tabA.executeRequest<{ success: boolean }>("/complaints/my"),
    tabB.executeRequest<{ success: boolean }>("/notifications"),
  ]);

  assert.equal(resA.success, true);
  assert.equal(resB.success, true);
  assert.equal(refreshRequests, 1);
  assert.deepEqual(submittedRefreshTokens, ["RT1"]);
  assert.equal(getAccessToken(sharedStorage), "AT2");
  assert.equal(getRefreshToken(sharedStorage), "RT2");
});

test("9. Fallback localStorage mutex & stale lock recovery work when Web Locks are unavailable", async () => {
  const sharedStorage = makeMemoryStorage();
  const channelFactory = createMemoryBroadcastBus();
  // Seed a stale expired mutex from a crashed tab
  sharedStorage.setItem(
    FALLBACK_MUTEX_STORAGE_KEY,
    JSON.stringify({ ownerId: "dead-tab", expiresAt: Date.now() - 5_000 })
  );
  setAuthTokens({ accessToken: "AT1", refreshToken: "RT1" }, sharedStorage);

  let refreshRequests = 0;
  const fallbackFetch: typeof fetch = async (input, init) => {
    const url = String(input);
    if (url.endsWith("/auth/refresh")) {
      refreshRequests++;
      await new Promise((r) => setTimeout(r, 20));
      return new Response(
        JSON.stringify({
          success: true,
          data: { accessToken: "AT2", refreshToken: "RT2" },
        }),
        { status: 200 }
      );
    }
    const auth = (init?.headers as Record<string, string> | undefined)
      ?.Authorization;
    return auth === "Bearer AT2"
      ? new Response(JSON.stringify({ success: true }), { status: 200 })
      : new Response(JSON.stringify({ message: "Expired" }), { status: 401 });
  };

  const tabA = createApiClient({
    storage: sharedStorage,
    locks: null,
    verifyDelayMs: 5,
    mutexPollMs: 10,
    fetchFn: fallbackFetch,
    apiUrl: "https://api.example/api",
    broadcastChannelFactory: channelFactory,
  });
  const tabB = createApiClient({
    storage: sharedStorage,
    locks: null,
    verifyDelayMs: 5,
    mutexPollMs: 10,
    fetchFn: fallbackFetch,
    apiUrl: "https://api.example/api",
    broadcastChannelFactory: channelFactory,
  });

  const [resA, resB] = await Promise.all([
    tabA.executeRequest<{ success: boolean }>("/complaints/my"),
    tabB.executeRequest<{ success: boolean }>("/auth/me"),
  ]);

  assert.equal(resA.success, true);
  assert.equal(resB.success, true);
  assert.equal(refreshRequests, 1);
  assert.equal(sharedStorage.getItem(FALLBACK_MUTEX_STORAGE_KEY), null);
});

test("10. HTTP 409 REFRESH_ALREADY_ROTATED waits for winning tab tokens and retries once without clearing valid session", async () => {
  const sharedStorage = makeMemoryStorage();
  const channelFactory = createMemoryBroadcastBus();
  setAuthTokens({ accessToken: "AT1", refreshToken: "RT1" }, sharedStorage);

  let refreshRequests = 0;
  let authFailures = 0;

  // Tab B hits 409 REFRESH_ALREADY_ROTATED while Tab A finishes writing AT2/RT2 25ms later
  const raceFetch: typeof fetch = async (input, init) => {
    const url = String(input);
    if (url.endsWith("/auth/refresh")) {
      refreshRequests++;
      setTimeout(() => {
        setAuthTokens({ accessToken: "AT2", refreshToken: "RT2" }, sharedStorage);
        channelFactory().postMessage({ type: "tokens_updated" });
      }, 25);
      return new Response(
        JSON.stringify({
          success: false,
          code: "REFRESH_ALREADY_ROTATED",
          message: "Already rotated",
        }),
        { status: 409 }
      );
    }

    const auth = (init?.headers as Record<string, string> | undefined)
      ?.Authorization;
    return auth === "Bearer AT2"
      ? new Response(JSON.stringify({ success: true, data: { recovered: true } }), {
          status: 200,
        })
      : new Response(JSON.stringify({ message: "Expired" }), { status: 401 });
  };

  const tabB = createApiClient({
    storage: sharedStorage,
    locks: null,
    verifyDelayMs: 0,
    mutexPollMs: 10,
    concurrentWaitMs: 500,
    fetchFn: raceFetch,
    apiUrl: "https://api.example/api",
    broadcastChannelFactory: channelFactory,
    onAuthFailure: () => {
      authFailures++;
    },
  });

  const result = await tabB.executeRequest<{
    success: boolean;
    data: { recovered: boolean };
  }>("/complaints/my");

  assert.equal(result.success, true);
  assert.equal(result.data.recovered, true);
  assert.equal(refreshRequests, 1);
  assert.equal(authFailures, 0);
  assert.equal(getAccessToken(sharedStorage), "AT2");

  // Stolen-token race: 409 timeout with NO sibling tokens calls /auth/logout to revoke attacker RT2
  setAuthTokens({ accessToken: "AT_VICTIM", refreshToken: "RT_VICTIM" }, sharedStorage);
  let deadRefreshCalls = 0;
  const logoutPayloads: Array<{ refreshToken?: string; auth?: string }> = [];
  const deadTab = createApiClient({
    storage: sharedStorage,
    locks: null,
    verifyDelayMs: 0,
    mutexPollMs: 10,
    concurrentWaitMs: 30,
    logoutRetryDelayMs: 5,
    fetchFn: async (input, init) => {
      const url = String(input);
      if (url.endsWith("/auth/refresh")) {
        deadRefreshCalls++;
        return new Response(
          JSON.stringify({ success: false, code: "REFRESH_ALREADY_ROTATED" }),
          { status: 409 }
        );
      }
      if (url.endsWith("/auth/logout")) {
        const body = JSON.parse(String(init?.body || "{}")) as {
          refreshToken?: string;
        };
        const auth = (init?.headers as Record<string, string> | undefined)
          ?.Authorization;
        logoutPayloads.push({ refreshToken: body.refreshToken, auth });
        return new Response(JSON.stringify({ success: true }), { status: 200 });
      }
      return new Response(JSON.stringify({ message: "Unauthorized" }), {
        status: 401,
      });
    },
    apiUrl: "https://api.example/api",
    onAuthFailure: () => {
      authFailures++;
    },
  });

  await assert.rejects(() => deadTab.executeRequest("/complaints/my"));
  assert.equal(deadRefreshCalls, 1);
  assert.equal(authFailures, 1);
  assert.deepEqual(logoutPayloads, [
    { refreshToken: "RT_VICTIM", auth: "Bearer AT_VICTIM" },
  ]);
  assert.equal(hasStoredAuthTokens(sharedStorage), false);
});

test("11. Cross-tab storage logout signal detects token removal cleanly without triggering false clears", () => {
  const storage = makeMemoryStorage();
  setAuthTokens({ accessToken: "acc", refreshToken: "ref" }, storage);

  // Storage event with tokens still present must NOT clear state
  assert.equal(
    shouldClearSessionFromStorageEvent(ACCESS_TOKEN_STORAGE_KEY, storage),
    false
  );
  // Unrelated key (e.g. locale) must NOT clear auth state
  clearAuthTokens(storage);
  assert.equal(
    shouldClearSessionFromStorageEvent("jr_locale", storage),
    false
  );
  // Clearing access/refresh token triggers immediate cross-tab AuthProvider + Socket.IO cleanup
  assert.equal(
    shouldClearSessionFromStorageEvent(ACCESS_TOKEN_STORAGE_KEY, storage),
    true
  );
  assert.equal(
    shouldClearSessionFromStorageEvent(REFRESH_TOKEN_STORAGE_KEY, storage),
    true
  );
  assert.equal(shouldClearSessionFromStorageEvent(null, storage), true);
});

test("12. Logout escalation handles 5xx/network errors explicitly with bounded retry without claiming server revocation", async () => {
  const storage = makeMemoryStorage();
  setAuthTokens({ accessToken: "AT_EXPIRED", refreshToken: "RT_STOLEN" }, storage);

  let logoutAttempts = 0;
  let failureReported: { serverRevoked: boolean; attempts: number } | undefined;
  let authOutcome: { serverRevoked: boolean; attempts: number } | undefined;

  const client = createApiClient({
    storage,
    locks: null,
    verifyDelayMs: 0,
    mutexPollMs: 5,
    concurrentWaitMs: 20,
    logoutRetryCount: 1,
    logoutRetryDelayMs: 5,
    fetchFn: async (input) => {
      const url = String(input);
      if (url.endsWith("/auth/refresh")) {
        return new Response(
          JSON.stringify({ success: false, code: "REFRESH_ALREADY_ROTATED" }),
          { status: 409 }
        );
      }
      if (url.endsWith("/auth/logout")) {
        logoutAttempts++;
        return new Response(JSON.stringify({ message: "Service unavailable" }), {
          status: 503,
        });
      }
      return new Response(JSON.stringify({ message: "Unauthorized" }), {
        status: 401,
      });
    },
    apiUrl: "https://api.example/api",
    onRevocationFailure: (outcome) => {
      failureReported = outcome;
    },
    onAuthFailure: (detail) => {
      authOutcome = detail?.revocationOutcome;
    },
  });

  await assert.rejects(() => client.executeRequest("/complaints/my"));
  assert.equal(logoutAttempts, 2);
  assert.equal(failureReported?.serverRevoked, false);
  assert.equal(authOutcome?.serverRevoked, false);
  // Local cleanup still completes cleanly even when logout API fails
  assert.equal(hasStoredAuthTokens(storage), false);
});

test("13. Mutex wait exceeds TTL (11s > 10s) and holds Tab B across a slow 9-second cold-start refresh", async () => {
  assert.ok(DEFAULT_MUTEX_WAIT_MS > DEFAULT_MUTEX_TTL_MS);

  const storage = makeMemoryStorage();
  const channelFactory = createMemoryBroadcastBus();
  setAuthTokens({ accessToken: "AT1", refreshToken: "RT1" }, storage);

  let fakeTimeMs = 1_000_000;
  const virtualNow = () => fakeTimeMs;
  const waiters: Array<{ at: number; resolve: () => void }> = [];
  const virtualSleep = (ms: number) =>
    new Promise<void>((resolve) => {
      waiters.push({ at: fakeTimeMs + ms, resolve });
    });

  let schedulerActive = true;
  const runScheduler = (async () => {
    while (schedulerActive) {
      await new Promise((r) => setTimeout(r, 1));
      if (waiters.length === 0) continue;
      waiters.sort((a, b) => a.at - b.at);
      const nextTime = waiters[0].at;
      if (nextTime > fakeTimeMs) fakeTimeMs = nextTime;
      while (waiters.length > 0 && waiters[0].at <= fakeTimeMs) {
        waiters.shift()!.resolve();
      }
    }
  })();

  let refreshRequests = 0;
  const coldStartFetch: typeof fetch = async (input, init) => {
    const url = String(input);
    if (url.endsWith("/auth/refresh")) {
      refreshRequests++;
      // Simulate a 9-second Render backend cold start before Tab A completes rotation
      await virtualSleep(9_000);
      return new Response(
        JSON.stringify({
          success: true,
          data: { accessToken: "AT2", refreshToken: "RT2" },
        }),
        { status: 200 }
      );
    }

    const auth = (init?.headers as Record<string, string> | undefined)
      ?.Authorization;
    return auth === "Bearer AT2"
      ? new Response(JSON.stringify({ success: true, coldRecovered: true }), {
          status: 200,
        })
      : new Response(JSON.stringify({ message: "Expired" }), { status: 401 });
  };

  try {
    const tabA = createApiClient({
      storage,
      locks: null,
      now: virtualNow,
      sleep: virtualSleep,
      verifyDelayMs: 0,
      mutexPollMs: 100,
      fetchFn: coldStartFetch,
      apiUrl: "https://api.example/api",
      broadcastChannelFactory: channelFactory,
    });
    const tabB = createApiClient({
      storage,
      locks: null,
      now: virtualNow,
      sleep: virtualSleep,
      verifyDelayMs: 0,
      mutexPollMs: 100,
      fetchFn: coldStartFetch,
      apiUrl: "https://api.example/api",
      broadcastChannelFactory: channelFactory,
    });

    // Start Tab A first (acquires mutex at T=1_000_000), then Tab B immediately enters wait loop
    const pA = tabA.executeRequest<{ success: boolean }>("/complaints/my");
    await Promise.resolve();
    await Promise.resolve();
    const pB = tabB.executeRequest<{ success: boolean }>("/notifications");

    const [resA, resB] = await Promise.all([pA, pB]);
    assert.equal(resA.success, true);
    assert.equal(resB.success, true);
    assert.equal(refreshRequests, 1);
    assert.equal(storage.getItem(FALLBACK_MUTEX_STORAGE_KEY), null);

    // If wait timeout ever expires while lock still valid (e.g. shorter custom waitMs), Tab B refuses to break mutex
    storage.setItem(
      FALLBACK_MUTEX_STORAGE_KEY,
      JSON.stringify({ ownerId: "active-other-tab", expiresAt: fakeTimeMs + 50_000 })
    );
    setAuthTokens({ accessToken: "AT_STILL_1", refreshToken: "RT_STILL_1" }, storage);
    let leakedRefresh = 0;
    const blockedTab = createApiClient({
      storage,
      locks: null,
      now: virtualNow,
      sleep: virtualSleep,
      verifyDelayMs: 0,
      mutexPollMs: 50,
      mutexWaitTimeoutMs: 150,
      fetchFn: async (input) => {
        if (String(input).endsWith("/auth/refresh")) {
          leakedRefresh++;
        }
        return new Response(JSON.stringify({ message: "Expired" }), { status: 401 });
      },
      apiUrl: "https://api.example/api",
      broadcastChannelFactory: null,
    });
    await assert.rejects(() => blockedTab.executeRequest("/complaints/my"));
    assert.equal(leakedRefresh, 0);
  } finally {
    schedulerActive = false;
    await runScheduler;
  }
});

test("14. Public Google and password reset endpoints omit Bearer header, skip refresh, and propagate ApiError.code", async () => {
  assert.equal(shouldAttachBearer("/auth/login"), false);
  assert.equal(shouldAttachBearer("/auth/register"), false);
  assert.equal(shouldAttachBearer("/auth/google"), false);
  assert.equal(shouldAttachBearer("/auth/forgot-password"), false);
  assert.equal(shouldAttachBearer("/auth/reset-password"), false);
  assert.equal(shouldAttachBearer("/auth/refresh"), false);
  assert.equal(shouldSkipAuthRefresh("/auth/google"), true);
  assert.equal(shouldSkipAuthRefresh("/auth/forgot-password"), true);
  assert.equal(shouldSkipAuthRefresh("/auth/reset-password"), true);

  const storage = makeMemoryStorage();
  setAuthTokens(
    { accessToken: "stale-access", refreshToken: "stale-refresh" },
    storage
  );

  const calls: Array<{ url: string; authHeader: string | null }> = [];
  const client = createApiClient({
    apiUrl: "http://localhost:5000/api",
    storage,
    fetchFn: async (input, init) => {
      const headers = new Headers(init?.headers);
      calls.push({ url: String(input), authHeader: headers.get("Authorization") });
      return new Response(
        JSON.stringify({
          success: false,
          message: "Google Sign-In is available for citizen accounts only.",
          code: "GOOGLE_ROLE_NOT_ALLOWED",
        }),
        { status: 403, headers: { "Content-Type": "application/json" } }
      );
    },
  });

  await assert.rejects(
    () =>
      client.executeRequest("/auth/google", {
        method: "POST",
        body: JSON.stringify({ credential: "mock-google-id-token" }),
      }),
    (err: unknown) =>
      err instanceof ApiError &&
      err.status === 403 &&
      err.code === "GOOGLE_ROLE_NOT_ALLOWED"
  );
  assert.equal(calls.length, 1);
  assert.equal(calls[0].authHeader, null);

  // 401 on public auth endpoints never triggers refresh-token retry or wipes valid tokens
  const auth401Calls: string[] = [];
  let authFailed = false;
  const resetClient = createApiClient({
    apiUrl: "http://localhost:5000/api",
    storage,
    onAuthFailure: () => {
      authFailed = true;
    },
    fetchFn: async (input) => {
      auth401Calls.push(String(input));
      return new Response(
        JSON.stringify({
          success: false,
          message: "Invalid or expired password reset token",
          code: "INVALID_RESET_TOKEN",
        }),
        { status: 401, headers: { "Content-Type": "application/json" } }
      );
    },
  });

  await assert.rejects(
    () =>
      resetClient.executeRequest("/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ token: "bad", password: "NewPassword123!" }),
      }),
    (err: unknown) =>
      err instanceof ApiError &&
      err.status === 401 &&
      err.code === "INVALID_RESET_TOKEN"
  );
  assert.equal(auth401Calls.length, 1);
  assert.equal(authFailed, false);
});
