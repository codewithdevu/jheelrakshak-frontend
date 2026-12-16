import type { AppNotification } from "../types/notification.ts";

export interface NotificationState {
  notifications: AppNotification[];
  unreadCount: number;
  loading: boolean;
  error: string | null;
  actionError: string | null;
  actionLoadingId: string | null;
  markingAll: boolean;
  hasLoaded: boolean;
}

export function createInitialNotificationState(): NotificationState {
  return {
    notifications: [],
    unreadCount: 0,
    loading: true,
    error: null,
    actionError: null,
    actionLoadingId: null,
    markingAll: false,
    hasLoaded: false,
  };
}

export function applyNotificationsLoaded(
  state: NotificationState,
  payload: { notifications: AppNotification[]; unreadCount: number }
): NotificationState {
  return {
    ...state,
    notifications: payload.notifications,
    unreadCount: Math.max(0, payload.unreadCount),
    loading: false,
    error: null,
    hasLoaded: true,
  };
}

export function applyNotificationsLoadError(
  state: NotificationState,
  message: string
): NotificationState {
  return {
    ...state,
    loading: false,
    error: message,
  };
}

export function applyMarkReadSuccess(
  state: NotificationState,
  notificationId: string
): NotificationState {
  const existing = state.notifications.find((n) => n._id === notificationId);
  const wasUnread = Boolean(existing && !existing.isRead);

  return {
    ...state,
    notifications: state.notifications.map((n) =>
      n._id === notificationId ? { ...n, isRead: true } : n
    ),
    unreadCount: wasUnread
      ? Math.max(0, state.unreadCount - 1)
      : state.unreadCount,
    actionError: null,
    actionLoadingId: null,
  };
}

export function applyMarkAllReadSuccess(
  state: NotificationState
): NotificationState {
  return {
    ...state,
    notifications: state.notifications.map((n) => ({ ...n, isRead: true })),
    unreadCount: 0,
    actionError: null,
    markingAll: false,
  };
}

export function applyNotificationActionError(
  state: NotificationState,
  message: string
): NotificationState {
  return {
    ...state,
    actionError: message,
    actionLoadingId: null,
    markingAll: false,
  };
}

export interface NotificationApiAdapter {
  list: (
    page?: number,
    limit?: number
  ) => Promise<{
    data: { notifications: AppNotification[]; unreadCount: number };
  }>;
  markRead: (id: string) => Promise<unknown>;
  markAllRead: () => Promise<unknown>;
}

/**
 * Coordinates async notification loading, Mark Read, and Mark All Read transitions
 * over an immutable NotificationState snapshot with in-flight load deduplication.
 */
export function createNotificationController(
  api: NotificationApiAdapter,
  onUnauthorized?: () => void
) {
  let state = createInitialNotificationState();
  const listeners = new Set<(next: NotificationState) => void>();
  let inFlightLoad: Promise<void> | null = null;

  const emit = (next: NotificationState) => {
    state = next;
    for (const listener of listeners) {
      listener(state);
    }
  };

  const isAuthError = (err: unknown): boolean =>
    typeof err === "object" &&
    err !== null &&
    "status" in err &&
    (err as { status?: number }).status === 401;

  return {
    getState: () => state,

    subscribe: (listener: (next: NotificationState) => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    load: async (options: { force?: boolean } = {}) => {
      if (!options.force && state.hasLoaded && !state.error) {
        return;
      }
      if (inFlightLoad) {
        return inFlightLoad;
      }

      if (!state.hasLoaded || options.force) {
        emit({ ...state, loading: !state.hasLoaded, error: null });
      }

      inFlightLoad = (async () => {
        try {
          const res = await api.list(1, 30);
          emit(
            applyNotificationsLoaded(state, {
              notifications: res.data.notifications,
              unreadCount: res.data.unreadCount,
            })
          );
        } catch (err) {
          if (isAuthError(err)) {
            onUnauthorized?.();
            return;
          }
          emit(
            applyNotificationsLoadError(
              state,
              err instanceof Error
                ? err.message
                : "Failed to load notifications"
            )
          );
        } finally {
          inFlightLoad = null;
        }
      })();

      return inFlightLoad;
    },

    markRead: async (id: string) => {
      emit({ ...state, actionLoadingId: id, actionError: null });
      try {
        await api.markRead(id);
        emit(applyMarkReadSuccess(state, id));
      } catch (err) {
        if (isAuthError(err)) {
          onUnauthorized?.();
          return;
        }
        emit(
          applyNotificationActionError(
            state,
            err instanceof Error
              ? err.message
              : "Failed to update notification"
          )
        );
      }
    },

    markAllRead: async () => {
      emit({ ...state, markingAll: true, actionError: null });
      try {
        await api.markAllRead();
        emit(applyMarkAllReadSuccess(state));
      } catch (err) {
        if (isAuthError(err)) {
          onUnauthorized?.();
          return;
        }
        emit(
          applyNotificationActionError(
            state,
            err instanceof Error
              ? err.message
              : "Failed to update notifications"
          )
        );
      }
    },
  };
}
