"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useAuth } from "@/components/AuthProvider";
import { notificationsApi } from "@/lib/api";
import {
  createNotificationController,
  createInitialNotificationState,
  NotificationState,
} from "@/lib/notificationState";
import { getSocket } from "@/lib/socket";

interface NotificationContextValue extends NotificationState {
  refreshNotifications: () => Promise<void>;
  markRead: (id: string) => Promise<void>;
  markAllRead: () => Promise<void>;
}

const NotificationContext = createContext<NotificationContextValue | undefined>(
  undefined
);

export function NotificationProvider({
  socketEvents,
  children,
}: {
  socketEvents: string[];
  children: React.ReactNode;
}) {
  const { refreshAuth } = useAuth();
  const [controller] = useState(() =>
    createNotificationController(notificationsApi, () => {
      void refreshAuth();
    })
  );
  const [state, setState] = useState<NotificationState>(() =>
    createInitialNotificationState()
  );

  const eventKey = socketEvents.join(",");

  useEffect(() => {
    const unsubscribe = controller.subscribe(setState);
    void controller.load();

    const socket = getSocket();
    let hasConnectedOnce = socket.connected;
    const syncOnEvent = () => {
      void controller.load({ force: true });
    };
    const syncOnReconnect = () => {
      if (!hasConnectedOnce) {
        hasConnectedOnce = true;
        return;
      }
      void controller.load({ force: true });
    };

    const events = eventKey ? eventKey.split(",") : [];
    socket.on("connect", syncOnReconnect);
    for (const ev of events) {
      socket.on(ev, syncOnEvent);
    }

    return () => {
      unsubscribe();
      socket.off("connect", syncOnReconnect);
      for (const ev of events) {
        socket.off(ev, syncOnEvent);
      }
    };
  }, [controller, eventKey]);

  const refreshNotifications = useCallback(
    () => controller.load({ force: true }),
    [controller]
  );
  const markRead = useCallback(
    (id: string) => controller.markRead(id),
    [controller]
  );
  const markAllRead = useCallback(
    () => controller.markAllRead(),
    [controller]
  );

  const value = useMemo<NotificationContextValue>(
    () => ({
      ...state,
      refreshNotifications,
      markRead,
      markAllRead,
    }),
    [state, refreshNotifications, markRead, markAllRead]
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications(): NotificationContextValue {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error(
      "useNotifications must be used within a NotificationProvider"
    );
  }
  return ctx;
}
