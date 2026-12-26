"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { authApi, registerAuthFailureHandler } from "@/lib/api";
import {
  createSessionRefresher,
  performLogout,
  readSessionHint,
  shouldVerifyAuthSession,
} from "@/lib/authGuard";
import {
  createBroadcastChannel,
  notifyCrossTabAuthEvent,
  shouldClearSessionFromStorageEvent,
} from "@/lib/crossTabAuth";
import { disconnectSocket } from "@/lib/socket";
import { clearAuthTokens, getRefreshToken } from "@/lib/tokenStorage";
import { AuthUser } from "@/types/auth";

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  hasServerChecked: boolean;
  authGeneration: number;
  error: string | null;
  setUser: (user: AuthUser | null) => void;
  refreshAuth: () => Promise<void>;
  clearLocalSession: () => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUserState] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasServerChecked, setHasServerChecked] = useState(false);
  const [authGeneration, setAuthGeneration] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const [refresher] = useState(() =>
    createSessionRefresher(
      () => authApi.me(),
      () => clearAuthTokens()
    )
  );

  // Clears React + socket state only (no API or storage writes) to avoid recursive storage loops
  const resetReactAuthState = useCallback(() => {
    disconnectSocket();
    setHasServerChecked(true);
    setUserState(null);
    setError(null);
    setIsLoading(false);
    setAuthGeneration((prev) => prev + 1);
  }, []);

  const clearLocalSession = useCallback(() => {
    clearAuthTokens();
    notifyCrossTabAuthEvent({ type: "logged_out" });
    resetReactAuthState();
  }, [resetReactAuthState]);

  useEffect(() => {
    registerAuthFailureHandler(clearLocalSession);

    const handleStorage = (event: StorageEvent) => {
      if (shouldClearSessionFromStorageEvent(event.key)) {
        resetReactAuthState();
      }
    };
    window.addEventListener("storage", handleStorage);

    const channel = createBroadcastChannel();
    const handleBroadcast = (event: { data?: unknown }) => {
      const type = (event?.data as { type?: string } | undefined)?.type;
      if (type === "logged_out") {
        resetReactAuthState();
      }
    };
    channel?.addEventListener?.("message", handleBroadcast);

    return () => {
      registerAuthFailureHandler(null);
      window.removeEventListener("storage", handleStorage);
      channel?.removeEventListener?.("message", handleBroadcast);
      channel?.close?.();
    };
  }, [clearLocalSession, resetReactAuthState]);

  const setUser = useCallback((nextUser: AuthUser | null) => {
    if (nextUser) {
      setHasServerChecked(true);
    } else {
      clearAuthTokens();
      setAuthGeneration((prev) => prev + 1);
    }
    setUserState(nextUser);
    setError(null);
  }, []);

  const refreshAuth = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    const result = await refresher();
    if (!result.user && !result.error) {
      clearAuthTokens();
    }
    setHasServerChecked(true);
    if (!result.user) {
      setAuthGeneration((prev) => prev + 1);
    }
    setUserState(result.user);
    setError(result.error);
    setIsLoading(false);
  }, [refresher]);

  useEffect(() => {
    const needServerCheck = shouldVerifyAuthSession({
      pathname: null,
      hasSessionHint: readSessionHint(),
      hasServerChecked: false,
    });

    let active = true;
    const restore = async () => {
      if (!needServerCheck) {
        await Promise.resolve();
        if (!active) return;
        setHasServerChecked(true);
        setIsLoading(false);
        return;
      }

      const result = await refresher();
      if (!active) return;
      if (!result.user && !result.error) {
        clearAuthTokens();
      }
      setHasServerChecked(true);
      setUserState(result.user);
      setError(result.error);
      setIsLoading(false);
    };

    void restore();
    return () => {
      active = false;
    };
  }, [refresher]);

  const logout = useCallback(async () => {
    const refreshToken = getRefreshToken();
    await performLogout({
      apiLogout: () => authApi.logout(refreshToken),
      disconnectSocket,
      clearAuthState: clearLocalSession,
    });
  }, [clearLocalSession]);

  const contextValue = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      isAuthenticated: Boolean(user),
      hasServerChecked,
      authGeneration,
      error,
      setUser,
      refreshAuth,
      clearLocalSession,
      logout,
    }),
    [
      user,
      isLoading,
      hasServerChecked,
      authGeneration,
      error,
      setUser,
      refreshAuth,
      clearLocalSession,
      logout,
    ]
  );

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
