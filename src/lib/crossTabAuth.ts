import {
  ACCESS_TOKEN_STORAGE_KEY,
  getAccessToken,
  hasStoredAuthTokens,
  REFRESH_TOKEN_STORAGE_KEY,
  type TokenStorage,
} from "./tokenStorage.ts";

export const REFRESH_LOCK_NAME = "jr_refresh_lock";
export const FALLBACK_MUTEX_STORAGE_KEY = "jr_refresh_mutex";
export const AUTH_BROADCAST_CHANNEL_NAME = "jr_auth_sync";
export const DEFAULT_MUTEX_TTL_MS = 10_000;
export const DEFAULT_MUTEX_WAIT_MS = 11_000;
export const DEFAULT_MUTEX_POLL_MS = 40;
export const DEFAULT_MUTEX_VERIFY_DELAY_MS = 10;
export const DEFAULT_CONCURRENT_ROTATION_WAIT_MS = 1_500;

export interface WebLocksLike {
  request<T>(name: string, callback: () => Promise<T>): Promise<T>;
}

export interface BroadcastChannelLike {
  postMessage(message: unknown): void;
  addEventListener?: (
    type: "message",
    listener: (event: { data?: unknown }) => void
  ) => void;
  removeEventListener?: (
    type: "message",
    listener: (event: { data?: unknown }) => void
  ) => void;
  close?: () => void;
}

export type CrossTabAuthSignal =
  | { type: "tokens_updated" }
  | { type: "logged_out" }
  | { type: "lock_released" };

interface FallbackMutexRecord {
  ownerId: string;
  expiresAt: number;
}

function defaultNow(): number {
  return Date.now();
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function generateOwnerId(): string {
  if (
    typeof globalThis.crypto !== "undefined" &&
    typeof globalThis.crypto.randomUUID === "function"
  ) {
    return globalThis.crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function resolveWebLocks(
  locks?: WebLocksLike | null
): WebLocksLike | null {
  if (locks !== undefined) {
    return locks;
  }
  if (
    typeof navigator !== "undefined" &&
    navigator.locks &&
    typeof navigator.locks.request === "function"
  ) {
    return navigator.locks;
  }
  return null;
}

export function createBroadcastChannel(
  factory?: (() => BroadcastChannelLike | null) | null
): BroadcastChannelLike | null {
  if (factory !== undefined) {
    return factory ? factory() : null;
  }
  if (typeof globalThis.BroadcastChannel === "function") {
    try {
      return new globalThis.BroadcastChannel(AUTH_BROADCAST_CHANNEL_NAME);
    } catch {
      return null;
    }
  }
  return null;
}

export function notifyCrossTabAuthEvent(
  signal: CrossTabAuthSignal,
  channelFactory?: (() => BroadcastChannelLike | null) | null
): void {
  const channel = createBroadcastChannel(channelFactory);
  if (!channel) return;
  try {
    channel.postMessage(signal);
  } catch {
    // Ignore channel errors in closed contexts
  } finally {
    try {
      channel.close?.();
    } catch {
      // Ignore close errors
    }
  }
}

function readMutexRecord(storage: TokenStorage): FallbackMutexRecord | null {
  try {
    const raw = storage.getItem(FALLBACK_MUTEX_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<FallbackMutexRecord>;
    if (
      typeof parsed.ownerId === "string" &&
      parsed.ownerId.length > 0 &&
      typeof parsed.expiresAt === "number" &&
      Number.isFinite(parsed.expiresAt)
    ) {
      return { ownerId: parsed.ownerId, expiresAt: parsed.expiresAt };
    }
    return null;
  } catch {
    return null;
  }
}

export class CrossTabLockBusyError extends Error {
  constructor() {
    super("Cross-tab refresh mutex is still held by another tab");
    this.name = "CrossTabLockBusyError";
  }
}

export interface CrossTabLockOptions {
  locks?: WebLocksLike | null;
  storage?: TokenStorage | null;
  mutexTtlMs?: number;
  mutexWaitTimeoutMs?: number;
  mutexPollMs?: number;
  verifyDelayMs?: number;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
  broadcastChannelFactory?: (() => BroadcastChannelLike | null) | null;
}

/**
 * Coordinates cross-tab refresh via Web Locks when supported, falling back to a
 * bounded localStorage mutex with TTL recovery and BroadcastChannel wakeups.
 *
 * Limitation: localStorage lacks hardware compare-and-set atomicity across OS processes;
 * the write-verify delay narrows collisions, and backend REFRESH_ALREADY_ROTATED grace
 * protects any residual micro-race without triggering false family revocation.
 */
export async function withCrossTabRefreshLock<T>(
  task: () => Promise<T>,
  options: CrossTabLockOptions = {}
): Promise<T> {
  const webLocks = resolveWebLocks(options.locks);
  if (webLocks) {
    return webLocks.request(REFRESH_LOCK_NAME, task);
  }

  const storage =
    options.storage !== undefined
      ? options.storage
      : typeof window !== "undefined"
        ? window.localStorage
        : null;

  if (!storage) {
    return task();
  }

  const now = options.now ?? defaultNow;
  const sleep = options.sleep ?? defaultSleep;
  const ttlMs = options.mutexTtlMs ?? DEFAULT_MUTEX_TTL_MS;
  const waitTimeoutMs = options.mutexWaitTimeoutMs ?? DEFAULT_MUTEX_WAIT_MS;
  const pollMs = options.mutexPollMs ?? DEFAULT_MUTEX_POLL_MS;
  const verifyDelayMs = options.verifyDelayMs ?? DEFAULT_MUTEX_VERIFY_DELAY_MS;
  const ownerId = generateOwnerId();

  const deadline = now() + waitTimeoutMs;
  let acquired = false;

  while (now() < deadline) {
    const current = readMutexRecord(storage);
    const currentTime = now();

    if (!current || current.expiresAt <= currentTime) {
      const record: FallbackMutexRecord = {
        ownerId,
        expiresAt: currentTime + ttlMs,
      };
      try {
        storage.setItem(FALLBACK_MUTEX_STORAGE_KEY, JSON.stringify(record));
      } catch {
        return task();
      }
      if (verifyDelayMs > 0) {
        await sleep(verifyDelayMs);
      }
      const verified = readMutexRecord(storage);
      if (verified?.ownerId === ownerId) {
        acquired = true;
        break;
      }
    }

    await waitForSignalOrTimeout(
      pollMs,
      sleep,
      options.broadcastChannelFactory
    );
  }

  // Never fall through and execute task() while another tab still owns an unexpired mutex
  if (!acquired) {
    const blockingLock = readMutexRecord(storage);
    if (blockingLock && blockingLock.expiresAt > now()) {
      throw new CrossTabLockBusyError();
    }
  }

  try {
    return await task();
  } finally {
    if (acquired) {
      const current = readMutexRecord(storage);
      if (current?.ownerId === ownerId) {
        try {
          storage.removeItem(FALLBACK_MUTEX_STORAGE_KEY);
        } catch {
          // Ignore storage cleanup errors
        }
      }
      notifyCrossTabAuthEvent(
        { type: "lock_released" },
        options.broadcastChannelFactory
      );
    }
  }
}

async function waitForSignalOrTimeout(
  ms: number,
  sleep: (duration: number) => Promise<void>,
  channelFactory?: (() => BroadcastChannelLike | null) | null
): Promise<void> {
  const channel = createBroadcastChannel(channelFactory);
  if (!channel || !channel.addEventListener || !channel.removeEventListener) {
    await sleep(ms);
    return;
  }

  let onMessage: ((ev: { data?: unknown }) => void) | null = null;
  try {
    const signalPromise = new Promise<void>((resolve) => {
      onMessage = (ev: { data?: unknown }) => {
        const type = (ev?.data as { type?: string } | undefined)?.type;
        if (
          type === "lock_released" ||
          type === "tokens_updated" ||
          type === "logged_out"
        ) {
          resolve();
        }
      };
      channel.addEventListener?.("message", onMessage);
    });
    await Promise.race([sleep(ms), signalPromise]);
  } finally {
    try {
      if (onMessage) {
        channel.removeEventListener?.("message", onMessage);
      }
      channel.close?.();
    } catch {
      // Ignore cleanup errors
    }
  }
}

export async function waitForConcurrentTokenRotation(params: {
  failedAccessToken?: string | null;
  storage?: TokenStorage | null;
  waitMs?: number;
  pollMs?: number;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
  broadcastChannelFactory?: (() => BroadcastChannelLike | null) | null;
}): Promise<string | null> {
  const now = params.now ?? defaultNow;
  const sleep = params.sleep ?? defaultSleep;
  const waitMs = params.waitMs ?? DEFAULT_CONCURRENT_ROTATION_WAIT_MS;
  const pollMs = params.pollMs ?? DEFAULT_MUTEX_POLL_MS;
  const deadline = now() + waitMs;

  while (now() <= deadline) {
    const candidate = getAccessToken(params.storage);
    if (candidate && candidate !== params.failedAccessToken) {
      return candidate;
    }
    if (!hasStoredAuthTokens(params.storage)) {
      return null;
    }
    if (now() >= deadline) {
      break;
    }
    await waitForSignalOrTimeout(
      Math.min(pollMs, Math.max(1, deadline - now())),
      sleep,
      params.broadcastChannelFactory
    );
  }

  const finalCandidate = getAccessToken(params.storage);
  if (finalCandidate && finalCandidate !== params.failedAccessToken) {
    return finalCandidate;
  }
  return null;
}

export function shouldClearSessionFromStorageEvent(
  eventKey: string | null,
  storage?: TokenStorage | null
): boolean {
  const relevantKey =
    eventKey === null ||
    eventKey === ACCESS_TOKEN_STORAGE_KEY ||
    eventKey === REFRESH_TOKEN_STORAGE_KEY;
  if (!relevantKey) {
    return false;
  }
  return !hasStoredAuthTokens(storage);
}
