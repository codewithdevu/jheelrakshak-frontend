"use client";

import { Suspense, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AlertCircle, Loader2, RefreshCw } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { Button } from "@/components/ui/button";
import { resolveAuthAccess, shouldVerifyAuthSession } from "@/lib/authGuard";
import { UserRole } from "@/types/auth";

function ProtectedRouteLoading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F4F5EF] text-[#123D32]">
      <div className="flex items-center gap-2 text-sm font-medium text-[#4A635C]">
        <Loader2 className="h-4 w-4 animate-spin text-[#237C70]" />
        <span>Verifying session...</span>
      </div>
    </div>
  );
}

function ProtectedRouteInner({
  allowedRoles,
  children,
}: {
  allowedRoles: UserRole[];
  children: React.ReactNode;
}) {
  const { user, isLoading, hasServerChecked, error, refreshAuth } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const needsProtectedVerify =
    !user &&
    !error &&
    shouldVerifyAuthSession({
      pathname,
      hasSessionHint: false,
      hasServerChecked,
    });

  const decision = resolveAuthAccess({
    user,
    isLoading: isLoading || needsProtectedVerify,
    error,
    allowedRoles,
  });

  useEffect(() => {
    if (!isLoading && needsProtectedVerify) {
      void refreshAuth();
      return;
    }
    if (decision.status === "redirect_login" && pathname !== "/login") {
      router.replace("/login");
    } else if (
      decision.status === "redirect_role" &&
      pathname !== decision.destination
    ) {
      router.replace(decision.destination);
    }
  }, [decision, isLoading, needsProtectedVerify, pathname, refreshAuth, router]);

  if (decision.status === "loading") {
    return <ProtectedRouteLoading />;
  }

  if (decision.status === "error") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F5EF] px-4 text-[#123D32]">
        <div className="max-w-md space-y-4 rounded-xl border border-[#D5E0D9] bg-white p-6 text-center shadow-sm">
          <AlertCircle className="mx-auto h-8 w-8 text-[#B91C1C]" />
          <div className="space-y-1">
            <h2 className="text-lg font-semibold">Unable to verify session</h2>
            <p className="text-sm text-[#4A635C]">{decision.message}</p>
          </div>
          <Button variant="outline" size="sm" onClick={() => refreshAuth()}>
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
        </div>
      </div>
    );
  }

  if (decision.status !== "allow") {
    return null;
  }

  return <>{children}</>;
}

export function ProtectedRoute({
  allowedRoles,
  children,
}: {
  allowedRoles: UserRole[];
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<ProtectedRouteLoading />}>
      <ProtectedRouteInner allowedRoles={allowedRoles}>
        {children}
      </ProtectedRouteInner>
    </Suspense>
  );
}
