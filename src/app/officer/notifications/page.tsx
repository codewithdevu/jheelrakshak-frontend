"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCheck, RefreshCw } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ApiError, notificationsApi } from "@/lib/api";
import { AppNotification } from "@/types/notification";

export default function OfficerNotificationsPage() {
  const { refreshAuth } = useAuth();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await notificationsApi.list(1, 30);
      setNotifications(res.data.notifications);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        void refreshAuth();
        return;
      }
      setError(
        err instanceof Error ? err.message : "Failed to load notifications"
      );
    } finally {
      setLoading(false);
    }
  }, [refreshAuth]);

  useEffect(() => {
    let active = true;
    notificationsApi
      .list(1, 30)
      .then((res) => {
        if (!active) return;
        setNotifications(res.data.notifications);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401) {
          void refreshAuth();
          return;
        }
        setError(
          err instanceof Error ? err.message : "Failed to load notifications"
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshAuth]);

  async function handleMarkRead(id: string) {
    try {
      await notificationsApi.markRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update notification"
      );
    }
  }

  async function handleMarkAllRead() {
    try {
      await notificationsApi.markAllRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update notifications"
      );
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Notifications</h1>
          <p className="text-sm text-[#4A635C]">
            Real-time ward assignments and system alerts.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={handleMarkAllRead}>
          <CheckCheck className="h-4 w-4" />
          Mark All Read
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Inbox</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-[#4A635C]">Loading notifications...</p>
          ) : error ? (
            <div className="flex flex-col items-start justify-between gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-[#B91C1C] sm:flex-row sm:items-center">
              <span className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {error}
              </span>
              <Button variant="outline" size="sm" onClick={loadNotifications}>
                <RefreshCw className="h-4 w-4" />
                Retry
              </Button>
            </div>
          ) : notifications.length === 0 ? (
            <p className="text-sm text-[#4A635C]">No notifications found.</p>
          ) : (
            <div className="divide-y divide-[#D5E0D9]">
              {notifications.map((n) => (
                <div
                  key={n._id}
                  className={`flex flex-col justify-between gap-2 py-4 sm:flex-row sm:items-center ${
                    n.isRead ? "opacity-70" : "font-medium"
                  }`}
                >
                  <div>
                    <p className="text-sm">{n.title}</p>
                    <p className="text-xs text-[#4A635C]">{n.message}</p>
                    <p className="pt-1 text-[11px] text-[#4A635C]">
                      {new Date(n.createdAt).toLocaleString()}
                    </p>
                  </div>
                  {!n.isRead && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleMarkRead(n._id)}
                    >
                      Mark Read
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
