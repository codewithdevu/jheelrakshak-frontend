"use client";

import Link from "next/link";
import {
  AlertCircle,
  Bell,
  CheckCheck,
  RefreshCw,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useNotifications } from "@/components/NotificationProvider";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import {
  localizeApiError,
  localizeNotificationText,
} from "@/lib/i18n/dynamicHelpers";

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
      {/* Clean Lakeglass Page Header */}
      <header className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-end sm:gap-4">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="jr-sans text-2xl font-semibold tracking-tight text-[#123C3A] sm:text-3xl">
              {t.notifications.title}
            </h1>
            {!loading && unreadCount > 0 && (
              <span className="inline-flex h-6 shrink-0 items-center whitespace-nowrap rounded-full bg-[#187C68] px-2.5 text-[11px] font-semibold text-white tabular-nums">
                {unreadCount} {t.notifications.unreadSuffix}
              </span>
            )}
          </div>
          <p className="break-words text-sm text-[#52636A]">{subtitle}</p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {!loading && unreadCount > 0 && (
            <button
              type="button"
              onClick={() => void markAllRead()}
              disabled={markingAll}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3 text-xs font-medium text-[#187C68] transition-colors hover:bg-[#8DDDD0]/20 hover:text-[#123C3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68] disabled:pointer-events-none disabled:opacity-50"
            >
              <CheckCheck
                className="h-[18px] w-[18px] shrink-0"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>
                {markingAll
                  ? t.notifications.markingAll
                  : t.notifications.markAllRead}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void refreshNotifications()}
            disabled={loading}
            aria-label={t.common.refresh}
            title={t.common.refresh}
            className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#123C3A]/12 bg-white/80 text-[#123C3A] backdrop-blur-md transition-colors hover:bg-[#8DDDD0]/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68] disabled:pointer-events-none disabled:opacity-60"
          >
            <RefreshCw
              className={`h-[18px] w-[18px] shrink-0 ${loading ? "animate-spin" : ""}`}
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </button>
        </div>
      </header>

      {actionError && (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-2xl border border-red-200/90 bg-red-50/85 p-4 text-sm text-[#991B1B]"
        >
          <AlertCircle
            className="h-[18px] w-[18px] shrink-0"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <span>{localizeApiError(locale, actionError, t.notifications.updateOneError)}</span>
        </div>
      )}

      <section className="rounded-2xl border border-[#123C3A]/10 bg-white/85 px-4 py-2 backdrop-blur-md shadow-[0_6px_22px_-14px_rgba(18,60,58,0.12)] sm:px-6 sm:py-3">
        {loading ? (
          <div className="space-y-3" aria-label={t.notifications.loading}>
            <Skeleton className="h-20 w-full rounded-xl" />
            <Skeleton className="h-20 w-full rounded-xl" />
            <Skeleton className="h-20 w-full rounded-xl" />
          </div>
        ) : error ? (
          <div
            role="alert"
            className="flex flex-col items-start justify-between gap-3 rounded-xl border border-red-200/90 bg-red-50/85 p-4 text-sm text-[#991B1B] sm:flex-row sm:items-center"
          >
            <span className="flex items-center gap-2">
              <AlertCircle
                className="h-[18px] w-[18px] shrink-0"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>{localizeApiError(locale, error, t.notifications.loadError)}</span>
            </span>
            <button
              type="button"
              onClick={() => void refreshNotifications()}
              className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-red-200 bg-white px-4 text-xs font-medium text-[#991B1B] transition-colors hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]"
            >
              <RefreshCw
                className="h-[18px] w-[18px] shrink-0"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>{t.common.retry}</span>
            </button>
          </div>
        ) : notifications.length === 0 ? (
          <EmptyState
            icon={
              <Bell
                className="h-[18px] w-[18px] shrink-0"
                strokeWidth={1.75}
              />
            }
            title={t.notifications.empty}
            description={subtitle}
          />
        ) : (
          <div className="divide-y divide-[#123C3A]/8">
            {notifications.map((n) => {
              const localized = localizeNotificationText(locale, n);
              return (
              <div
                key={n._id}
                className={`flex flex-col justify-between gap-3 py-4 transition-colors first:pt-1 last:pb-1 sm:flex-row sm:items-center ${
                  n.isRead
                    ? "opacity-75"
                    : "rounded-r-xl border-l-2 border-[#187C68] bg-[#8DDDD0]/10 pl-3.5 pr-3"
                }`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    {!n.isRead && (
                      <span
                        aria-label={t.notifications.unreadSuffix}
                        className="h-2 w-2 shrink-0 rounded-full bg-[#187C68]"
                      />
                    )}
                    <p
                      className={`break-words text-sm text-[#123C3A] ${
                        n.isRead ? "font-medium" : "font-semibold"
                      }`}
                    >
                      {localized.title}
                    </p>
                  </div>
                  <p className="break-words text-xs leading-relaxed text-[#52636A]">
                    {localized.message}
                  </p>
                  <p className="text-[11px] text-[#52636A]/80 tabular-nums">
                    {new Date(n.createdAt).toLocaleString(dateLocale)}
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-3">
                  {n.complaintId && (
                    <Link
                      href={`${detailBasePath}/${n.complaintId}`}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#187C68] transition-colors hover:text-[#123C3A]"
                    >
                      <span>{t.notifications.viewAction}</span>
                      <span aria-hidden="true">→</span>
                    </Link>
                  )}
                  {!n.isRead && (
                    <button
                      type="button"
                      disabled={actionLoadingId === n._id || markingAll}
                      onClick={() => void markRead(n._id)}
                      className="cursor-pointer text-xs font-medium text-[#52636A] transition-colors hover:text-[#123C3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68] disabled:pointer-events-none disabled:opacity-50"
                    >
                      {actionLoadingId === n._id
                        ? t.notifications.updating
                        : t.notifications.markRead}
                    </button>
                  )}
                </div>
              </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
