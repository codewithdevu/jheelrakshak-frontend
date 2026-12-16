"use client";

import Link from "next/link";
import { AlertCircle, CheckCheck, ExternalLink, RefreshCw } from "lucide-react";
import { useNotifications } from "@/components/NotificationProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function NotificationInbox({
  subtitle,
  detailBasePath,
}: {
  subtitle: string;
  detailBasePath: string;
}) {
  const {
    notifications,
    unreadCount,
    loading,
    error,
    actionError,
    actionLoadingId,
    markingAll,
    refreshNotifications,
    markRead,
    markAllRead,
  } = useNotifications();

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight">Notifications</h1>
            {!loading && unreadCount > 0 && (
              <span className="rounded-full bg-[#237C70] px-2.5 py-0.5 text-xs font-semibold text-white">
                {unreadCount} Unread
              </span>
            )}
          </div>
          <p className="text-sm text-[#4A635C]">{subtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void refreshNotifications()}
            disabled={loading}
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void markAllRead()}
            disabled={loading || markingAll || unreadCount === 0}
          >
            <CheckCheck className="h-4 w-4" />
            {markingAll ? "Marking..." : "Mark All Read"}
          </Button>
        </div>
      </div>

      {actionError && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-[#B91C1C]">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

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
              <Button
                variant="outline"
                size="sm"
                onClick={() => void refreshNotifications()}
              >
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
                  className={`flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center ${
                    n.isRead ? "opacity-75" : "font-medium"
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      {!n.isRead && (
                        <span
                          aria-label="Unread notification"
                          className="h-2 w-2 shrink-0 rounded-full bg-[#237C70]"
                        />
                      )}
                      <p className="text-sm">{n.title}</p>
                    </div>
                    <p className="text-xs font-normal text-[#4A635C]">
                      {n.message}
                    </p>
                    <p className="text-[11px] font-normal text-[#4A635C]">
                      {new Date(n.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {n.complaintId && (
                      <Link href={`${detailBasePath}/${n.complaintId}`}>
                        <Button variant="outline" size="sm">
                          <ExternalLink className="h-3.5 w-3.5" />
                          View
                        </Button>
                      </Link>
                    )}
                    {!n.isRead && (
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={actionLoadingId === n._id || markingAll}
                        onClick={() => void markRead(n._id)}
                      >
                        {actionLoadingId === n._id ? "Updating..." : "Mark Read"}
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
