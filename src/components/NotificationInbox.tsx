"use client";

import Link from "next/link";
import {
  AlertCircle,
  Bell,
  CheckCheck,
  ExternalLink,
  RefreshCw,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useNotifications } from "@/components/NotificationProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";

export function NotificationInbox({
  subtitle,
  detailBasePath,
}: {
  subtitle: string;
  detailBasePath: string;
}) {
  const { locale, t } = useLanguage();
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

  const dateLocale = locale === "hi" ? "hi-IN" : "en-IN";

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[#DCD8CD] pb-5 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-serif text-2xl font-bold tracking-tight text-[#0F382F] sm:text-3xl">
              {t.notifications.title}
            </h1>
            {!loading && unreadCount > 0 && (
              <span className="rounded-full bg-[#1E6F64] px-2.5 py-0.5 text-xs font-semibold text-white">
                {unreadCount} {t.notifications.unreadSuffix}
              </span>
            )}
          </div>
          <p className="text-sm text-[#455F59]">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void refreshNotifications()}
            disabled={loading}
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            {t.common.refresh}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void markAllRead()}
            disabled={loading || markingAll || unreadCount === 0}
          >
            <CheckCheck className="h-4 w-4" />
            {markingAll ? t.notifications.markingAll : t.notifications.markAllRead}
          </Button>
        </div>
      </div>

      {actionError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-[#B85338]/35 bg-[#B85338]/10 p-3.5 text-sm text-[#8F351F]"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      <Card className="border-[#DCD8CD] bg-[#FFFDF8]">
        <CardHeader className="border-b border-[#DCD8CD]/70 pb-4">
          <CardTitle className="text-base text-[#0F382F]">
            {t.notifications.inboxTitle}
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          {loading ? (
            <div className="space-y-3" aria-label={t.notifications.loading}>
              <Skeleton className="h-20 w-full rounded-xl" />
              <Skeleton className="h-20 w-full rounded-xl" />
              <Skeleton className="h-20 w-full rounded-xl" />
            </div>
          ) : error ? (
            <div
              role="alert"
              className="flex flex-col items-start justify-between gap-3 rounded-xl border border-[#B85338]/35 bg-[#B85338]/10 p-4 text-sm text-[#8F351F] sm:flex-row sm:items-center"
            >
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
                {t.common.retry}
              </Button>
            </div>
          ) : notifications.length === 0 ? (
            <EmptyState
              icon={<Bell className="h-6 w-6" />}
              title={t.notifications.empty}
              description={subtitle}
            />
          ) : (
            <div className="divide-y divide-[#DCD8CD]">
              {notifications.map((n) => (
                <div
                  key={n._id}
                  className={`flex flex-col justify-between gap-3 py-4 transition-colors sm:flex-row sm:items-center ${
                    n.isRead
                      ? "opacity-75"
                      : "border-l-2 border-[#1E6F64] pl-3.5"
                  }`}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      {!n.isRead && (
                        <span
                          aria-label={t.notifications.unreadSuffix}
                          className="h-2 w-2 shrink-0 rounded-full bg-[#1E6F64]"
                        />
                      )}
                      <p
                        className={`text-sm text-[#0F382F] ${
                          n.isRead ? "font-medium" : "font-semibold"
                        }`}
                      >
                        {n.title}
                      </p>
                    </div>
                    <p className="text-xs leading-relaxed text-[#455F59]">
                      {n.message}
                    </p>
                    <p className="text-[11px] text-[#6A7E78]">
                      {new Date(n.createdAt).toLocaleString(dateLocale)}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {n.complaintId && (
                      <Link href={`${detailBasePath}/${n.complaintId}`}>
                        <Button variant="outline" size="sm">
                          <ExternalLink className="h-3.5 w-3.5" />
                          {t.notifications.viewAction}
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
                        {actionLoadingId === n._id
                          ? t.notifications.updating
                          : t.notifications.markRead}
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
