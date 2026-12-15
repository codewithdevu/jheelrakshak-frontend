"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { authApi } from "@/lib/api";
import {
  createSessionRefresher,
  performLogout,
  readSessionHint,
  shouldVerifyAuthSession,
  writeSessionHint,
} from "@/lib/authGuard";
import { disconnectSocket } from "@/lib/socket";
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
    createSessionRefresher(() => authApi.me())
  );

  const setUser = useCallback((nextUser: AuthUser | null) => {
    writeSessionHint(Boolean(nextUser));
    if (nextUser) {
      setHasServerChecked(true);
    } else {
      setAuthGeneration((prev) => prev + 1);
    }
    setUserState(nextUser);
    setError(null);
  }, []);

  const refreshAuth = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    const result = await refresher();
    if (result.user) {
      writeSessionHint(true);
    } else if (!result.error) {
      writeSessionHint(false);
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
        setIsLoading(false);
        return;
      }

      const result = await refresher();
      if (!active) return;
      if (result.user) {
        writeSessionHint(true);
      } else if (!result.error) {
        writeSessionHint(false);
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
    await performLogout({
      apiLogout: () => authApi.logout(),
      disconnectSocket,
      clearAuthState: () => {
        writeSessionHint(false);
        setHasServerChecked(true);
        setUserState(null);
        setError(null);
        setIsLoading(false);
        setAuthGeneration((prev) => prev + 1);
      },
    });
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: Boolean(user),
        hasServerChecked,
        authGeneration,
        error,
        setUser,
        refreshAuth,
        logout,
      }}
    >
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
