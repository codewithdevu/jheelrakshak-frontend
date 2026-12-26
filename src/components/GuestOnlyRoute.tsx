"use client";

import { Suspense, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AlertCircle, Loader2, RefreshCw } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { Button } from "@/components/ui/button";
import { resolveGuestOnlyAccess } from "@/lib/authGuard";
import { localizeApiError } from "@/lib/i18n/dynamicHelpers";

function GuestOnlyLoading() {
  const { locale, t } = useLanguage();
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F6F4EE] text-[#0F382F]">
      <div className="flex items-center gap-2 text-sm font-medium text-[#4B615A]">
        <Loader2 className="h-4 w-4 animate-spin text-[#1E6F64]" aria-hidden="true" />
        <span>{t.auth.checkingSession}</span>
      </div>
    </div>
  );
}

function GuestOnlyRouteInner({ children }: { children: React.ReactNode }) {
  const { locale, t } = useLanguage();
  const { user, isLoading, error, refreshAuth } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const decision = resolveGuestOnlyAccess({ user, isLoading, error });

  useEffect(() => {
    if (
      decision.status === "redirect_role" &&
      pathname !== decision.destination
    ) {
      router.replace(decision.destination);
    }
  }, [decision, pathname, router]);

  if (decision.status === "loading") {
    return <GuestOnlyLoading />;
  }

  if (decision.status === "error") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F4EE] px-4 text-[#0F382F]">
        <div className="max-w-md space-y-4 rounded-xl border border-[#DCD8CD] bg-white p-6 text-center shadow-xs">
          <AlertCircle className="mx-auto h-8 w-8 text-[#B42318]" aria-hidden="true" />
          <div className="space-y-1">
            <h2 className="text-lg font-semibold">
              {t.auth.unableToVerifySession}
            </h2>
            <p className="text-sm text-[#4B615A]">
              {localizeApiError(locale, decision.message, t.errors.sessionVerifyFailed)}
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => refreshAuth()}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            {t.common.retry}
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

export function GuestOnlyRoute({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<GuestOnlyLoading />}>
      <GuestOnlyRouteInner>{children}</GuestOnlyRouteInner>
    </Suspense>
  );
}
