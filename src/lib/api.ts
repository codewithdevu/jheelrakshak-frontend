import { AuthResponse, AuthUser } from "@/types/auth";
import { Complaint, ComplaintSummary } from "@/types/complaint";
import { AppNotification, OfficerSummary } from "@/types/notification";

export class ApiError extends Error {
  public readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
    this.name = "ApiError";
  }
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

async function request<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    credentials: "include",
    headers: {
      ...(options.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...(options.headers || {}),
    },
  });

  const text = await res.text();
  let data: { message?: string } = {};
  if (text) {
    try {
      data = JSON.parse(text) as { message?: string };
    } catch {
      throw new ApiError(
        res.ok ? "Invalid server response" : `Request failed (${res.status})`,
        res.status
      );
    }
  }
  if (!res.ok) {
    throw new ApiError(data.message || `Request failed (${res.status})`, res.status);
  }
  return data as T;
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

  logout: () =>
    request<{ success: boolean; message: string }>("/auth/logout", {
      method: "POST",
    }),

  me: () =>
    request<{ success: boolean; data: { user: AuthUser } }>("/auth/me"),
};

export const complaintsApi = {
  create: (formData: FormData, onProgress?: (percent: number) => void) =>
    new Promise<{
      success: boolean;
      message: string;
      data: { complaint: Complaint };
    }>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", `${API_URL}/complaints`);
      xhr.withCredentials = true;

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && onProgress) {
          onProgress(Math.round((event.loaded / event.total) * 100));
        }
      };

      xhr.onload = () => {
        try {
          const data = xhr.responseText ? JSON.parse(xhr.responseText) : {};
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve(data);
          } else {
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
      xhr.send(formData);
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
    new Promise<{
      success: boolean;
      message: string;
      data: { complaint: Complaint };
    }>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", `${API_URL}/complaints/${id}/resolve`);
      xhr.withCredentials = true;

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && onProgress) {
          onProgress(Math.round((event.loaded / event.total) * 100));
        }
      };

      xhr.onload = () => {
        try {
          const data = xhr.responseText ? JSON.parse(xhr.responseText) : {};
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve(data);
          } else {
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
      xhr.send(formData);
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
    createdAt: string;
  }>;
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

  listWards: () =>
    request<{ success: boolean; data: { wards: AdminWard[] } }>("/admin/wards"),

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
    request<{ success: boolean; data: { complaints: Complaint[] } }>(
      "/complaints/manual-review"
    ),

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
