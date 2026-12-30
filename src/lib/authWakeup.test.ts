import assert from "node:assert/strict";
import test from "node:test";
import {
  ApiError,
  isTransientNetworkError,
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
