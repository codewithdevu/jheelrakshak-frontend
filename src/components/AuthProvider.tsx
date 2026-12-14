"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { authApi } from "@/lib/api";
import { createSessionRefresher, performLogout } from "@/lib/authGuard";
import { disconnectSocket } from "@/lib/socket";
import { AuthUser } from "@/types/auth";

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  error: string | null;
  setUser: (user: AuthUser | null) => void;
  refreshAuth: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [refresher] = useState(() =>
    createSessionRefresher(() => authApi.me())
  );

  const refreshAuth = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    const result = await refresher();
    setUser(result.user);
    setError(result.error);
    setIsLoading(false);
  }, [refresher]);

  useEffect(() => {
    let active = true;
    refresher().then((result) => {
      if (!active) return;
      setUser(result.user);
      setError(result.error);
      setIsLoading(false);
    });
    return () => {
      active = false;
    };
  }, [refresher]);

  const logout = useCallback(async () => {
    await performLogout({
      apiLogout: () => authApi.logout(),
      disconnectSocket,
      clearAuthState: () => {
        setUser(null);
        setError(null);
      },
    });
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: Boolean(user),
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
