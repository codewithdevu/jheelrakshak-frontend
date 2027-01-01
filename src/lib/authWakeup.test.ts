import assert from "node:assert/strict";
import test from "node:test";
import {
  ApiError,
  BACKEND_WAKE_MAX_WAIT_MS,
  isTransientNetworkError,
  runAuthWithColdStartWakeup,
  waitForBackendAwake,
  warmUpBackend,
} from "./api.ts";

test("1. isTransientNetworkError matches fetch drops, AbortError, and 502/503/504 only", () => {
  assert.equal(isTransientNetworkError(new TypeError("Failed to fetch")), true);
  assert.equal(
    isTransientNetworkError(
      new Error("NetworkError when attempting to fetch resource.")
    ),
    true
  );
  const abortErr = new Error("aborted");
  abortErr.name = "AbortError";
  assert.equal(isTransientNetworkError(abortErr), true);

  assert.equal(isTransientNetworkError(new ApiError("Bad Gateway", 502)), true);
  assert.equal(isTransientNetworkError(new ApiError("Unavailable", 503)), true);
  assert.equal(isTransientNetworkError(new ApiError("Timeout", 504)), true);

  assert.equal(isTransientNetworkError(new ApiError("Invalid creds", 401)), false);
  assert.equal(isTransientNetworkError(new ApiError("Bad request", 400)), false);
  assert.equal(isTransientNetworkError(new ApiError("Rate limited", 429)), false);
  assert.equal(isTransientNetworkError("not an error"), false);
});

test("2. warmUpBackend hits /health and returns boolean without throwing", async () => {
  let calledUrl = "";
  const okResult = await warmUpBackend({
    apiUrl: "https://api.example/api",
    fetchFn: async (input) => {
      calledUrl = String(input);
      return new Response("{}", { status: 200 });
    },
  });
  assert.equal(okResult, true);
  assert.equal(calledUrl, "https://api.example/api/health");

  const downResult = await warmUpBackend({
    apiUrl: "https://api.example/api",
    fetchFn: async () => {
      throw new TypeError("Failed to fetch");
    },
  });
  assert.equal(downResult, false);
});

test("3. waitForBackendAwake retries past Render 502 no-deploy and network drops until 200", async () => {
  let attempts = 0;
  let now = 0;
  const awake = await waitForBackendAwake({
    apiUrl: "https://api.example/api",
    maxWaitMs: 10_000,
    retryDelayMs: 500,
    nowFn: () => now,
    sleepFn: async (ms) => {
      now += ms;
    },
    fetchFn: async () => {
      attempts += 1;
      if (attempts === 1) return new Response("Bad Gateway", { status: 502 });
      if (attempts === 2) throw new TypeError("Failed to fetch");
      return new Response('{"status":"ok"}', { status: 200 });
    },
  });
  assert.equal(awake, true);
  assert.equal(attempts, 3);
});

test("4. waitForBackendAwake stops cleanly when maxWaitMs expires", async () => {
  let attempts = 0;
  let now = 0;
  const awake = await waitForBackendAwake({
    apiUrl: "https://api.example/api",
    maxWaitMs: 1_200,
    retryDelayMs: 500,
    nowFn: () => now,
    sleepFn: async (ms) => {
      now += ms;
    },
    fetchFn: async () => {
      attempts += 1;
      return new Response("Bad Gateway", { status: 502 });
    },
  });
  assert.equal(awake, false);
  assert.equal(attempts, 3);
});

test("5. warmUpBackend strips single and multiple trailing slashes from apiUrl", async () => {
  const calledUrls: string[] = [];
  for (const apiUrl of [
    "https://api.example/api/",
    "https://api.example/api///",
  ]) {
    const ok = await warmUpBackend({
      apiUrl,
      fetchFn: async (input) => {
        calledUrls.push(String(input));
        return new Response("{}", { status: 200 });
      },
    });
    assert.equal(ok, true);
  }
  assert.deepEqual(calledUrls, [
    "https://api.example/api/health",
    "https://api.example/api/health",
  ]);
});

test("6. warmUpBackend respects pre-aborted and in-flight AbortSignal", async () => {
  let fetchCalls = 0;
  const preAborted = new AbortController();
  preAborted.abort();
  const preRes = await warmUpBackend({
    apiUrl: "https://api.example/api",
    signal: preAborted.signal,
    fetchFn: async () => {
      fetchCalls += 1;
      return new Response("{}", { status: 200 });
    },
  });
  assert.equal(preRes, false);
  assert.equal(fetchCalls, 0);

  const inFlight = new AbortController();
  let sawAbort = false;
  const promise = warmUpBackend({
    apiUrl: "https://api.example/api",
    signal: inFlight.signal,
    fetchFn: (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          sawAbort = true;
          const err = new Error("aborted");
          err.name = "AbortError";
          reject(err);
        });
      }),
  });
  inFlight.abort();
  assert.equal(await promise, false);
  assert.equal(sawAbort, true);
});

test("7. waitForBackendAwake stops immediately when aborted before or during sleep", async () => {
  const preAborted = new AbortController();
  preAborted.abort();
  let preAttempts = 0;
  assert.equal(
    await waitForBackendAwake({
      apiUrl: "https://api.example/api",
      signal: preAborted.signal,
      fetchFn: async () => {
        preAttempts += 1;
        return new Response("{}", { status: 200 });
      },
    }),
    false
  );
  assert.equal(preAttempts, 0);

  const midSleep = new AbortController();
  let midAttempts = 0;
  const pollPromise = waitForBackendAwake({
    apiUrl: "https://api.example/api",
    maxWaitMs: 60_000,
    retryDelayMs: 30_000,
    signal: midSleep.signal,
    fetchFn: async () => {
      midAttempts += 1;
      return new Response("Bad Gateway", { status: 502 });
    },
  });
  await new Promise((resolve) => setTimeout(resolve, 25));
  midSleep.abort();
  assert.equal(await pollPromise, false);
  assert.equal(midAttempts, 1);
  assert.equal(BACKEND_WAKE_MAX_WAIT_MS, 65_000);
});

test("8. runAuthWithColdStartWakeup retries idempotent login once after wake-up", async () => {
  let actionCalls = 0;
  let wokeCalls = 0;
  let onWakingCalls = 0;

  const result = await runAuthWithColdStartWakeup({
    idempotent: true,
    onWaking: () => {
      onWakingCalls += 1;
    },
    waitForAwakeFn: async () => {
      wokeCalls += 1;
      return true;
    },
    action: async () => {
      actionCalls += 1;
      if (actionCalls === 1) throw new ApiError("Bad Gateway", 502);
      return { ok: true };
    },
  });

  assert.deepEqual(result, { ok: true });
  assert.equal(actionCalls, 2);
  assert.equal(wokeCalls, 1);
  assert.equal(onWakingCalls, 1);

  const aborted = new AbortController();
  let abortActionCalls = 0;
  let abortWakeCalls = 0;
  await assert.rejects(
    runAuthWithColdStartWakeup({
      idempotent: true,
      signal: aborted.signal,
      waitForAwakeFn: async () => {
        abortWakeCalls += 1;
        aborted.abort();
        return true;
      },
      action: async () => {
        abortActionCalls += 1;
        throw new ApiError("Bad Gateway", 502);
      },
    }),
    (err: unknown) => err instanceof ApiError && err.status === 502
  );
  assert.equal(abortActionCalls, 1);
  assert.equal(abortWakeCalls, 1);
});

test("9. runAuthWithColdStartWakeup never auto-retries non-idempotent register or 401/409 errors", async () => {
  let regCalls = 0;
  let regWakeCalls = 0;
  await assert.rejects(
    runAuthWithColdStartWakeup({
      idempotent: false,
      waitForAwakeFn: async () => {
        regWakeCalls += 1;
        return true;
      },
      action: async () => {
        regCalls += 1;
        throw new ApiError("Bad Gateway", 502);
      },
    }),
    (err: unknown) => err instanceof ApiError && err.status === 502
  );
  assert.equal(regCalls, 1);
  assert.equal(regWakeCalls, 0);

  let authCalls = 0;
  let authWakeCalls = 0;
  await assert.rejects(
    runAuthWithColdStartWakeup({
      idempotent: true,
      waitForAwakeFn: async () => {
        authWakeCalls += 1;
        return true;
      },
      action: async () => {
        authCalls += 1;
        throw new ApiError("Conflict", 409);
      },
    }),
    (err: unknown) => err instanceof ApiError && err.status === 409
  );
  assert.equal(authCalls, 1);
  assert.equal(authWakeCalls, 0);
});
