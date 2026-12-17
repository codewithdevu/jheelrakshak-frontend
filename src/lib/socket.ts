"use client";

import { io, Socket } from "socket.io-client";
import { refreshAccessTokenOnce } from "./api";
import { notifyCrossTabAuthEvent } from "./crossTabAuth";
import {
  buildSocketAuthPayload,
  handleSocketAuthFailure,
} from "./socketAuth";
import { clearAuthTokens, getAccessToken } from "./tokenStorage";

const SOCKET_URL =
  process.env.NEXT_PUBLIC_SOCKET_URL || "http://localhost:5000";

let socket: Socket | null = null;
let authRefreshPending = false;

export function getSocket(): Socket {
  if (!socket) {
    socket = io(SOCKET_URL, {
      auth: (cb) => {
        cb(buildSocketAuthPayload());
      },
      autoConnect: Boolean(getAccessToken()),
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1500,
    });

    socket.on("connect_error", (err) => {
      if (authRefreshPending) return;
      authRefreshPending = true;
      void handleSocketAuthFailure({
        message: err?.message || "",
        refreshTokenFn: () => refreshAccessTokenOnce(),
        reconnectFn: () => {
          if (socket && getAccessToken()) {
            socket.connect();
          }
        },
        disconnectFn: disconnectSocket,
        onUnrecoverableAuth: () => {
          notifyCrossTabAuthEvent({ type: "logged_out" });
        },
      }).finally(() => {
        authRefreshPending = false;
      });
    });

    socket.on("auth.deactivated", () => {
      clearAuthTokens();
      notifyCrossTabAuthEvent({ type: "logged_out" });
      disconnectSocket();
    });
  } else if (!socket.connected && getAccessToken()) {
    socket.connect();
  }
  return socket;
}

export function reconnectSocketWithFreshToken(): void {
  if (!socket || !getAccessToken()) return;
  if (socket.connected) {
    socket.disconnect();
  }
  socket.connect();
}

export function disconnectSocket(): void {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}
