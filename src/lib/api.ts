import type { AuthResponse, AuthUser } from "../types/auth.ts";
import type { Complaint, ComplaintSummary } from "../types/complaint.ts";
import type { AppNotification, OfficerSummary } from "../types/notification.ts";
import {
  type BroadcastChannelLike,
  CrossTabLockBusyError,
  notifyCrossTabAuthEvent,
  waitForConcurrentTokenRotation,
  type WebLocksLike,
  withCrossTabRefreshLock,
} from "./crossTabAuth.ts";
import {
  clearAuthTokens,
  getAccessToken,
  getRefreshToken,
  setAuthTokens,
  type TokenStorage,
} from "./tokenStorage.ts";

export class ApiError extends Error {
  public readonly status: number;
  public readonly code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
    this.name = "ApiError";
  }
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

const AUTH_NO_REFRESH_PATHS = new Set([
  "/auth/login",
  "/auth/register",
  "/auth/google",
  "/auth/forgot-password",
  "/auth/reset-password",
  "/auth/refresh",
  "/auth/logout",
]);

const PUBLIC_NO_BEARER_PATHS = new Set([
  "/auth/login",
  "/auth/register",
  "/auth/google",
  "/auth/forgot-password",
  "/auth/reset-password",
  "/auth/refresh",
]);

export function shouldAttachBearer(endpoint: string): boolean {
  const path = endpoint.split("?")[0];
  if (path.startsWith("/public/")) return false;
  return !PUBLIC_NO_BEARER_PATHS.has(path);
}

export function shouldSkipAuthRefresh(endpoint: string): boolean {
  const path = endpoint.split("?")[0];
  if (path.startsWith("/public/")) return true;
  return AUTH_NO_REFRESH_PATHS.has(path);
}

export interface RevocationOutcome {
  serverRevoked: boolean;
  attempts: number;
  status?: number;
  error?: string;
}

export interface ApiClientDeps {
  apiUrl?: string;
  fetchFn?: typeof fetch;
  storage?: TokenStorage | null;
  locks?: WebLocksLike | null;
  mutexTtlMs?: number;
  mutexWaitTimeoutMs?: number;
  mutexPollMs?: number;
  verifyDelayMs?: number;
  concurrentWaitMs?: number;
  logoutRetryCount?: number;
  logoutRetryDelayMs?: number;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
  broadcastChannelFactory?: (() => BroadcastChannelLike | null) | null;
  onAuthFailure?: (detail?: { revocationOutcome?: RevocationOutcome }) => void;
  onRevocationFailure?: (outcome: RevocationOutcome) => void;
}

export interface RefreshOptions extends ApiClientDeps {
  failedAccessToken?: string | null;
}

export type RequestExecutionDeps = ApiClientDeps;

export interface XhrLike {
  open(method: string, url: string): void;
  setRequestHeader(name: string, value: string): void;
  send(body: Document | XMLHttpRequestBodyInit | null): void;
  upload: { onprogress: ((event: ProgressEvent) => void) | null };
  onload: ((ev?: ProgressEvent) => void) | null;
  onerror: ((ev?: ProgressEvent) => void) | null;
  status: number;
  responseText: string;
}

let globalAuthFailureHandler: (() => void) | null = null;

export function registerAuthFailureHandler(handler: (() => void) | null): void {
  globalAuthFailureHandler = handler;
}

export function createApiClient(baseDeps: ApiClientDeps = {}) {
  let refreshInFlight: Promise<string | null> | null = null;

  const notifyAuthFailure = (
    deps: ApiClientDeps = {},
    revocationOutcome?: RevocationOutcome
  ) => {
    const storage = deps.storage !== undefined ? deps.storage : baseDeps.storage;
    clearAuthTokens(storage);
    notifyCrossTabAuthEvent(
      { type: "logged_out" },
      deps.broadcastChannelFactory ?? baseDeps.broadcastChannelFactory
    );
    if (revocationOutcome && !revocationOutcome.serverRevoked) {
      try {
        (deps.onRevocationFailure ?? baseDeps.onRevocationFailure)?.(
          revocationOutcome
        );
      } catch {
        // Prevent callback exceptions from breaking cleanup
      }
    }
    try {
      (deps.onAuthFailure ?? baseDeps.onAuthFailure ?? globalAuthFailureHandler)?.(
        revocationOutcome ? { revocationOutcome } : undefined
      );
    } catch {
      // Prevent callback exceptions from breaking cleanup
    }
  };

  const revokePredecessorSessionOnLogout = async (params: {
    fetchImpl: typeof fetch;
    baseUrl: string;
    refreshToken: string;
    bearerToken?: string | null;
    retryCount: number;
    retryDelayMs: number;
    sleepFn: (ms: number) => Promise<void>;
  }): Promise<RevocationOutcome> => {
    const maxAttempts = Math.max(1, 1 + params.retryCount);
    let lastStatus: number | undefined;
    let lastError = "Failed to revoke compromised session on server";

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
        };
        if (params.bearerToken) {
          headers.Authorization = `Bearer ${params.bearerToken}`;
        }

        const res = await params.fetchImpl(`${params.baseUrl}/auth/logout`, {
          method: "POST",
          headers,
          body: JSON.stringify({ refreshToken: params.refreshToken }),
        });

        lastStatus = res.status;
        if (res.ok) {
          return { serverRevoked: true, attempts: attempt, status: res.status };
        }

        lastError = `Server revocation failed (${res.status})`;
        if (res.status < 500 || attempt === maxAttempts) {
          return {
            serverRevoked: false,
            attempts: attempt,
            status: res.status,
            error: lastError,
          };
        }
      } catch (err) {
        lastError =
          err instanceof Error && err.message
            ? err.message
            : "Network error during logout revocation";
        if (attempt === maxAttempts) {
          return {
            serverRevoked: false,
            attempts: attempt,
            ...(lastStatus !== undefined ? { status: lastStatus } : {}),
            error: lastError,
          };
        }
      }

      if (params.retryDelayMs > 0) {
        await params.sleepFn(params.retryDelayMs);
      }
    }

    return {
      serverRevoked: false,
      attempts: maxAttempts,
      ...(lastStatus !== undefined ? { status: lastStatus } : {}),
      error: lastError,
    };
  };

  /**
   * Coordinates refresh both in-tab (refreshInFlight) and across browser tabs
   * (Web Locks + localStorage fallback mutex + REFRESH_ALREADY_ROTATED grace).
   */
  const refreshAccessTokenOnce = (
    options: RefreshOptions = {}
  ): Promise<string | null> => {
    if (refreshInFlight) {
      return refreshInFlight;
    }

    const fetchImpl = options.fetchFn ?? baseDeps.fetchFn ?? fetch;
    const storage =
      options.storage !== undefined ? options.storage : baseDeps.storage;
    const baseUrl = options.apiUrl ?? baseDeps.apiUrl ?? API_URL;
    const channelFactory =
      options.broadcastChannelFactory ?? baseDeps.broadcastChannelFactory;
    const failedAccessToken =
      options.failedAccessToken !== undefined
        ? options.failedAccessToken
        : getAccessToken(storage);

    const runLockedRefresh = async (): Promise<string | null> => {
      const latestAccess = getAccessToken(storage);
      // Another tab already completed rotation while we waited for the lock
      if (latestAccess && failedAccessToken && latestAccess !== failedAccessToken) {
        return latestAccess;
      }

      const currentRefreshToken = getRefreshToken(storage);
      if (!currentRefreshToken) {
        notifyAuthFailure({ ...options, storage, broadcastChannelFactory: channelFactory });
        return null;
      }

      try {
        const res = await fetchImpl(`${baseUrl}/auth/refresh`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refreshToken: currentRefreshToken }),
        });

        const text = await res.text();
        let data: {
          code?: string;
          data?: { accessToken?: string; refreshToken?: string };
        } = {};
        if (text) {
          try {
            data = JSON.parse(text) as typeof data;
          } catch {
            data = {};
          }
        }

        if (res.status === 409 && data?.code === "REFRESH_ALREADY_ROTATED") {
          const updatedAccess = await waitForConcurrentTokenRotation({
            failedAccessToken,
            storage,
            waitMs: options.concurrentWaitMs ?? baseDeps.concurrentWaitMs,
            pollMs: options.mutexPollMs ?? baseDeps.mutexPollMs,
            now: options.now ?? baseDeps.now,
            sleep: options.sleep ?? baseDeps.sleep,
            broadcastChannelFactory: channelFactory,
          });
          if (updatedAccess) {
            return updatedAccess;
          }

          // No sibling tab rotated RT1: likely remote compromise -> revoke family before clearing
          const sleepFn =
            options.sleep ??
            baseDeps.sleep ??
            ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
          const revocationOutcome = await revokePredecessorSessionOnLogout({
            fetchImpl,
            baseUrl,
            refreshToken: currentRefreshToken,
            bearerToken: failedAccessToken,
            retryCount: options.logoutRetryCount ?? baseDeps.logoutRetryCount ?? 1,
            retryDelayMs:
              options.logoutRetryDelayMs ?? baseDeps.logoutRetryDelayMs ?? 50,
            sleepFn,
          });
          notifyAuthFailure(
            { ...options, storage, broadcastChannelFactory: channelFactory },
            revocationOutcome
          );
          return null;
        }

        const nextAccessToken = data?.data?.accessToken;
        const nextRefreshToken = data?.data?.refreshToken;

        if (!res.ok || !nextAccessToken || !nextRefreshToken) {
          if (res.status === 400 || res.status === 401 || res.status === 403 || res.ok) {
            notifyAuthFailure({ ...options, storage, broadcastChannelFactory: channelFactory });
          }
          return null;
        }

        setAuthTokens(
          { accessToken: nextAccessToken, refreshToken: nextRefreshToken },
          storage
        );
        notifyCrossTabAuthEvent({ type: "tokens_updated" }, channelFactory);
        return nextAccessToken;
      } catch {
        return null;
      }
    };

    refreshInFlight = withCrossTabRefreshLock(runLockedRefresh, {
      locks: options.locks !== undefined ? options.locks : baseDeps.locks,
      storage,
      mutexTtlMs: options.mutexTtlMs ?? baseDeps.mutexTtlMs,
      mutexWaitTimeoutMs:
        options.mutexWaitTimeoutMs ?? baseDeps.mutexWaitTimeoutMs,
      mutexPollMs: options.mutexPollMs ?? baseDeps.mutexPollMs,
      verifyDelayMs: options.verifyDelayMs ?? baseDeps.verifyDelayMs,
      now: options.now ?? baseDeps.now,
      sleep: options.sleep ?? baseDeps.sleep,
      broadcastChannelFactory: channelFactory,
    })
      .catch((err) => {
        if (err instanceof CrossTabLockBusyError) {
          const latestAccess = getAccessToken(storage);
          if (
            latestAccess &&
            failedAccessToken &&
            latestAccess !== failedAccessToken
          ) {
            return latestAccess;
          }
          return null;
        }
        return null;
      })
      .finally(() => {
        refreshInFlight = null;
      });

    return refreshInFlight;
  };

  const executeRequest = async <T>(
    endpoint: string,
    options: RequestInit = {},
    deps: RequestExecutionDeps = {},
    hasRetried = false
  ): Promise<T> => {
    const fetchImpl = deps.fetchFn ?? baseDeps.fetchFn ?? fetch;
    const baseUrl = deps.apiUrl ?? baseDeps.apiUrl ?? API_URL;
    const storage =
      deps.storage !== undefined ? deps.storage : baseDeps.storage;

    const headers: Record<string, string> = {
      ...(options.body instanceof FormData
        ? {}
        : { "Content-Type": "application/json" }),
      ...((options.headers as Record<string, string> | undefined) || {}),
    };

    let attachedToken: string | null = null;
    if (shouldAttachBearer(endpoint)) {
      const accessToken = getAccessToken(storage);
      if (accessToken && !headers.Authorization) {
        headers.Authorization = `Bearer ${accessToken}`;
        attachedToken = accessToken;
      }
    }

    const res = await fetchImpl(`${baseUrl}${endpoint}`, {
      ...options,
      headers,
    });

    if (
      res.status === 401 &&
      !hasRetried &&
      !shouldSkipAuthRefresh(endpoint) &&
      getRefreshToken(storage)
    ) {
      const newAccessToken = await refreshAccessTokenOnce({
        ...deps,
        fetchFn: fetchImpl,
        storage,
        apiUrl: baseUrl,
        failedAccessToken: attachedToken,
      });
      if (newAccessToken) {
        const retryHeaders = {
          ...((options.headers as Record<string, string> | undefined) || {}),
          Authorization: `Bearer ${newAccessToken}`,
        };
        return executeRequest<T>(
          endpoint,
          { ...options, headers: retryHeaders },
          deps,
          true
        );
      }
    }

    const text = await res.text();
    let data: { message?: string; code?: string } = {};
    if (text) {
      try {
        data = JSON.parse(text) as { message?: string; code?: string };
      } catch {
        throw new ApiError(
          res.ok ? "Invalid server response" : `Request failed (${res.status})`,
          res.status
        );
      }
    }

    if (!res.ok) {
      if (res.status === 401 && hasRetried && !shouldSkipAuthRefresh(endpoint)) {
        notifyAuthFailure({ ...deps, storage });
      }
      throw new ApiError(
        data.message || `Request failed (${res.status})`,
        res.status,
        typeof data.code === "string" ? data.code : undefined
      );
    }
    return data as T;
  };

  const uploadWithAuth = <T>(
    params: {
      endpoint: string;
      formData: FormData;
      onProgress?: (percent: number) => void;
    },
    deps: {
      createXhr?: () => XhrLike;
      storage?: TokenStorage | null;
      apiUrl?: string;
      refreshFn?: (failedToken: string | null) => Promise<string | null>;
    } = {},
    hasRetried = false
  ): Promise<T> => {
    const baseUrl = deps.apiUrl ?? baseDeps.apiUrl ?? API_URL;
    const storage =
      deps.storage !== undefined ? deps.storage : baseDeps.storage;
    const refreshFn =
      deps.refreshFn ??
      ((failedToken: string | null) =>
        refreshAccessTokenOnce({
          storage,
          apiUrl: baseUrl,
          failedAccessToken: failedToken,
        }));

    return new Promise<T>((resolve, reject) => {
      const xhr: XhrLike = deps.createXhr
        ? deps.createXhr()
        : (new XMLHttpRequest() as unknown as XhrLike);
      xhr.open("POST", `${baseUrl}${params.endpoint}`);

      const token = getAccessToken(storage);
      if (token) {
        xhr.setRequestHeader("Authorization", `Bearer ${token}`);
      }

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && params.onProgress) {
          params.onProgress(Math.round((event.loaded / event.total) * 100));
        }
      };

      xhr.onload = async () => {
        if (xhr.status === 401 && !hasRetried && getRefreshToken(storage)) {
          const nextToken = await refreshFn(token);
          if (nextToken) {
            uploadWithAuth<T>(params, deps, true).then(resolve, reject);
            return;
          }
        }

        try {
          const data = xhr.responseText ? JSON.parse(xhr.responseText) : {};
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve(data as T);
          } else {
            if (xhr.status === 401 && hasRetried) {
              notifyAuthFailure({ storage });
            }
            reject(
              new ApiError(
                data.message || `Request failed (${xhr.status})`,
                xhr.status
              )
            );
          }
        } catch {
          reject(new ApiError(`Request failed (${xhr.status})`, xhr.status));
        }
      };

      xhr.onerror = () => reject(new Error("Network error during upload"));
      xhr.send(params.formData);
    });
  };

  return {
    refreshAccessTokenOnce,
    executeRequest,
    uploadWithAuth,
  };
}

const defaultApiClient = createApiClient();

export const refreshAccessTokenOnce = defaultApiClient.refreshAccessTokenOnce;
export const executeRequest = defaultApiClient.executeRequest;
export const uploadWithAuth = defaultApiClient.uploadWithAuth;

async function request<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  return executeRequest<T>(endpoint, options);
}

export const authApi = {
  register: (payload: { name: string; email: string; password: string }) =>
    request<AuthResponse>("/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    request<AuthResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  googleLogin: (payload: { credential: string }) =>
    request<AuthResponse>("/auth/google", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  forgotPassword: (payload: { email: string }) =>
    request<{ success: boolean; message: string }>("/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  resetPassword: (payload: { token: string; password: string }) =>
    request<{ success: boolean; message: string }>("/auth/reset-password", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  refresh: (refreshToken: string) =>
    request<AuthResponse>("/auth/refresh", {
      method: "POST",
      body: JSON.stringify({ refreshToken }),
    }),

  logout: (refreshToken?: string | null) =>
    request<{ success: boolean; message: string }>("/auth/logout", {
      method: "POST",
      body: JSON.stringify(refreshToken ? { refreshToken } : {}),
    }),

  logoutAll: () =>
    request<{ success: boolean; message: string }>("/auth/logout-all", {
      method: "POST",
    }),

  me: () =>
    request<{ success: boolean; data: { user: AuthUser } }>("/auth/me"),
};

export const complaintsApi = {
  create: (formData: FormData, onProgress?: (percent: number) => void) =>
    uploadWithAuth<{
      success: boolean;
      message: string;
      data: { complaint: Complaint };
    }>({
      endpoint: "/complaints",
      formData,
      onProgress,
    }),

  getMy: () =>
    request<{
      success: boolean;
      data: { summary: ComplaintSummary; complaints: Complaint[] };
    }>("/complaints/my"),

  getById: (id: string) =>
    request<{
      success: boolean;
      data: { complaint: Complaint };
    }>(`/complaints/${id}`),

  getAssigned: (params?: {
    status?: string;
    priority?: string;
    search?: string;
  }) => {
    const qs = new URLSearchParams();
    if (params?.status) qs.set("status", params.status);
    if (params?.priority) qs.set("priority", params.priority);
    if (params?.search) qs.set("search", params.search);
    const query = qs.toString();
    return request<{
      success: boolean;
      data: { summary: OfficerSummary; complaints: Complaint[] };
    }>(`/complaints/assigned${query ? `?${query}` : ""}`);
  },

  updateStatus: (id: string, status: "in_progress", note?: string) =>
    request<{
      success: boolean;
      message: string;
      data: { complaint: Complaint };
    }>(`/complaints/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status, note }),
    }),

  resolve: (
    id: string,
    formData: FormData,
    onProgress?: (percent: number) => void
  ) =>
    uploadWithAuth<{
      success: boolean;
      message: string;
      data: { complaint: Complaint };
    }>({
      endpoint: `/complaints/${id}/resolve`,
      formData,
      onProgress,
    }),
};

export const notificationsApi = {
  list: (page = 1, limit = 20) =>
    request<{
      success: boolean;
      data: {
        notifications: AppNotification[];
        unreadCount: number;
        page: number;
        totalPages: number;
        total: number;
      };
    }>(`/notifications?page=${page}&limit=${limit}`),

  markRead: (id: string) =>
    request<{
      success: boolean;
      data: { notification: AppNotification };
    }>(`/notifications/${id}/read`, { method: "PATCH" }),

  markAllRead: () =>
    request<{ success: boolean; message: string }>("/notifications/read-all", {
      method: "PATCH",
    }),
};

export interface AdminAnalytics {
  summary: {
    total: number;
    pending: number;
    inProgress: number;
    resolved: number;
    manualReview: number;
    demoFallback?: number;
    queued?: number;
    processing?: number;
    failed?: number;
    highPriority: number;
    resolutionRate: number;
    avgResolutionHours: number;
  };
  priorityCounts: Array<{ _id: string; count: number }>;
  wardStats: Array<{
    _id: string | null;
    wardName: string;
    wardCode?: string | null;
    isDemo?: boolean;
    total: number;
    resolved: number;
    pending: number;
  }>;
  dailyTrend: Array<{ _id: string; count: number }>;
  officerPerformance: Array<{
    _id: string;
    name: string;
    email: string;
    assigned: number;
    resolved: number;
  }>;
  hotspots: Array<{
    _id: { lng: number; lat: number };
    count: number;
    categories: string[];
  }>;
  recentComplaints: Array<{
    _id: string;
    complaintId: string;
    category: string;
    status: string;
    priority: string;
    assignmentStatus: string;
    processingStatus?: string;
    requiresManualAssignment?: boolean;
    createdAt: string;
  }>;
}

export interface AdminComplaintsListResponse {
  complaints: Complaint[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  summary: {
    total: number;
    queued: number;
    processing: number;
    completed: number;
    failed: number;
    unassigned: number;
    manualReview: number;
    assigned: number;
  };
}

export interface AdminWardMeta {
  total: number;
  activeCount: number;
  inactiveCount: number;
  isEmpty: boolean;
  databaseChecked: boolean;
}

export interface AdminWard {
  _id: string;
  name: string;
  code: string;
  isActive: boolean;
  isDemo: boolean;
  assignedOfficer?: {
    _id: string;
    name: string;
    email: string;
    isActive?: boolean;
  } | null;
  boundary: { type: "Polygon" | "MultiPolygon"; coordinates: unknown };
}

export interface AdminOfficer {
  _id: string;
  name: string;
  email: string;
  isActive: boolean;
  assignedWard?: { _id: string; name: string; code: string } | null;
  createdAt: string;
}

export const adminApi = {
  getAnalytics: () =>
    request<{ success: boolean; data: AdminAnalytics }>("/admin/analytics"),

  listComplaints: (params?: {
    page?: number;
    limit?: number;
    status?: string;
    processingStatus?: string;
    assignmentStatus?: string;
    priority?: string;
    category?: string;
    search?: string;
  }) => {
    const qs = new URLSearchParams();
    if (params?.page) qs.set("page", String(params.page));
    if (params?.limit) qs.set("limit", String(params.limit));
    if (params?.status) qs.set("status", params.status);
    if (params?.processingStatus) {
      qs.set("processingStatus", params.processingStatus);
    }
    if (params?.assignmentStatus) {
      qs.set("assignmentStatus", params.assignmentStatus);
    }
    if (params?.priority) qs.set("priority", params.priority);
    if (params?.category) qs.set("category", params.category);
    if (params?.search) qs.set("search", params.search);
    const query = qs.toString();
    return request<{ success: boolean; data: AdminComplaintsListResponse }>(
      `/admin/complaints${query ? `?${query}` : ""}`
    );
  },

  listWards: () =>
    request<{
      success: boolean;
      data: { wards: AdminWard[]; meta?: AdminWardMeta };
    }>("/admin/wards"),

  createWard: (payload: {
    name: string;
    code: string;
    boundary: { type: "Polygon" | "MultiPolygon"; coordinates: unknown };
    assignedOfficer?: string | null;
    isActive?: boolean;
    isDemo?: boolean;
  }) =>
    request<{ success: boolean; data: { ward: AdminWard } }>("/admin/wards", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateWard: (
    id: string,
    payload: { isActive?: boolean; assignedOfficer?: string | null; name?: string }
  ) =>
    request<{ success: boolean; data: { ward: AdminWard } }>(
      `/admin/wards/${id}`,
      {
        method: "PATCH",
        body: JSON.stringify(payload),
      }
    ),

  listOfficers: () =>
    request<{ success: boolean; data: { officers: AdminOfficer[] } }>(
      "/admin/officers"
    ),

  createOfficer: (payload: {
    name: string;
    email: string;
    password: string;
    assignedWard?: string | null;
  }) =>
    request<{ success: boolean; data: { officer: AdminOfficer } }>(
      "/admin/officers",
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),

  updateOfficer: (
    id: string,
    payload: { isActive?: boolean; assignedWard?: string | null; name?: string }
  ) =>
    request<{ success: boolean; data: { officer: AdminOfficer } }>(
      `/admin/officers/${id}`,
      {
        method: "PATCH",
        body: JSON.stringify(payload),
      }
    ),

  getManualReviewComplaints: () =>
    request<{
      success: boolean;
      data: {
        complaints: Complaint[];
        meta?: {
          awaitingProcessingCount: number;
          failedProcessingCount: number;
        };
      };
    }>("/complaints/manual-review"),

  assignManualReviewComplaint: (
    id: string,
    payload: { wardId: string; officerId: string; note?: string }
  ) =>
    request<{
      success: boolean;
      message: string;
      data: { complaint: Complaint };
    }>(`/admin/complaints/${id}/assign`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
};

export interface PublicComplaint {
  _id: string;
  complaintId: string;
  category: string;
  status: "pending" | "in_progress" | "resolved";
  priority: string;
  location: { type: "Point"; coordinates: [number, number] };
  createdAt: string;
  resolvedAt?: string;
}

export function isTransientNetworkError(error: unknown): boolean {
  if (error instanceof ApiError) {
    return error.status === 502 || error.status === 503 || error.status === 504;
  }
  if (!(error instanceof Error)) return false;
  if (error.name === "AbortError") return true;
  const msg = error.message.toLowerCase();
  return (
    msg.includes("failed to fetch") ||
    msg.includes("networkerror") ||
    msg.includes("load failed")
  );
}

export const BACKEND_WAKE_MAX_WAIT_MS = 65_000;

function sleepWithSignal(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) return Promise.resolve();
  return new Promise<void>((resolve) => {
    const onAbort = () => {
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/**
 * Lightweight, unauthenticated health ping used to wake Render Free tier
 * instances before the user submits Login or Register. Never throws.
 */
export async function warmUpBackend(
  options: {
    apiUrl?: string;
    fetchFn?: typeof fetch;
    timeoutMs?: number;
    signal?: AbortSignal;
  } = {}
): Promise<boolean> {
  if (options.signal?.aborted) return false;
  const baseUrl = (options.apiUrl ?? API_URL).replace(/\/+$/, "");
  const fetchImpl = options.fetchFn ?? fetch;
  const timeoutMs = options.timeoutMs ?? 25_000;
  const controller =
    typeof AbortController !== "undefined" ? new AbortController() : null;
  const onCallerAbort = () => controller?.abort();
  if (controller && options.signal) {
    options.signal.addEventListener("abort", onCallerAbort, { once: true });
  }
  const timer = controller
    ? setTimeout(() => controller.abort(), timeoutMs)
    : null;
  try {
    const res = await fetchImpl(`${baseUrl}/health`, {
      method: "GET",
      cache: "no-store",
      ...(controller ? { signal: controller.signal } : {}),
    });
    return res.ok;
  } catch {
    return false;
  } finally {
    if (timer !== null) {
      clearTimeout(timer);
    }
    if (controller && options.signal) {
      options.signal.removeEventListener("abort", onCallerAbort);
    }
  }
}

/**
 * Repeatedly pings `/api/health` while a sleeping Render Free instance boots
 * (transient `502 x-render-routing: no-deploy` followed by slow startup).
 */
export async function waitForBackendAwake(
  options: {
    apiUrl?: string;
    fetchFn?: typeof fetch;
    maxWaitMs?: number;
    retryDelayMs?: number;
    perAttemptTimeoutMs?: number;
    signal?: AbortSignal;
    sleepFn?: (ms: number) => Promise<void>;
    nowFn?: () => number;
  } = {}
): Promise<boolean> {
  if (options.signal?.aborted) return false;
  const maxWaitMs = options.maxWaitMs ?? BACKEND_WAKE_MAX_WAIT_MS;
  const retryDelayMs = options.retryDelayMs ?? 2_500;
  const perAttemptTimeoutMs = options.perAttemptTimeoutMs ?? 25_000;
  const sleepFn =
    options.sleepFn ??
    ((ms: number) => sleepWithSignal(ms, options.signal));
  const nowFn = options.nowFn ?? (() => Date.now());
  const deadline = nowFn() + maxWaitMs;

  while (nowFn() < deadline) {
    if (options.signal?.aborted) {
      return false;
    }
    const remaining = Math.max(1_000, deadline - nowFn());
    const ok = await warmUpBackend({
      apiUrl: options.apiUrl,
      fetchFn: options.fetchFn,
      timeoutMs: Math.min(perAttemptTimeoutMs, remaining),
      signal: options.signal,
    });
    if (options.signal?.aborted) {
      return false;
    }
    if (ok) {
      return true;
    }
    if (nowFn() + retryDelayMs >= deadline) {
      break;
    }
    await sleepFn(retryDelayMs);
  }
  return false;
}

/**
 * Executes an auth request with cold-start wake-up handling.
 * Only idempotent requests (such as login) are auto-retried after a transient
 * network or gateway failure; non-idempotent requests (such as register) are
 * never blindly retried after dispatch to avoid duplicate registrations.
 */
export async function runAuthWithColdStartWakeup<T>(options: {
  action: () => Promise<T>;
  idempotent: boolean;
  signal?: AbortSignal;
  onWaking?: () => void;
  waitForAwakeFn?: (opts: { signal?: AbortSignal }) => Promise<boolean>;
  isTransientFn?: (error: unknown) => boolean;
}): Promise<T> {
  const isTransientFn = options.isTransientFn ?? isTransientNetworkError;
  const waitForAwakeFn = options.waitForAwakeFn ?? waitForBackendAwake;
  try {
    return await options.action();
  } catch (firstErr) {
    if (
      options.signal?.aborted ||
      !options.idempotent ||
      !isTransientFn(firstErr)
    ) {
      throw firstErr;
    }
    options.onWaking?.();
    const awake = await waitForAwakeFn({ signal: options.signal });
    if (options.signal?.aborted || !awake) {
      throw firstErr;
    }
    return await options.action();
  }
}

export const publicApi = {
  getStats: () =>
    request<{
      success: boolean;
      data: {
        stats: {
          total: number;
          pending: number;
          in_progress: number;
          resolved: number;
        };
      };
    }>("/public/stats"),

  getComplaints: (params?: { status?: string; category?: string }) => {
    const qs = new URLSearchParams();
    if (params?.status) qs.set("status", params.status);
    if (params?.category) qs.set("category", params.category);
    const query = qs.toString();
    return request<{
      success: boolean;
      data: { complaints: PublicComplaint[] };
    }>(`/public/complaints${query ? `?${query}` : ""}`);
  },
};
