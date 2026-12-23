"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Loader2 } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { AuthShell } from "@/components/AuthShell";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import { GuestOnlyRoute } from "@/components/GuestOnlyRoute";
import { useLanguage } from "@/components/LanguageProvider";
import { PasswordInput } from "@/components/PasswordInput";
import { Input } from "@/components/ui/input";
import { ApiError, authApi } from "@/lib/api";
import { getRoleDashboardPath } from "@/lib/authGuard";
import { setAuthTokens } from "@/lib/tokenStorage";

const AUTH_INPUT_CLASS =
  "h-12 w-full rounded-full border-[#CFD8D6] bg-white px-5 text-sm text-[#123C3A] placeholder:text-[#7A8B8E] transition-all duration-200 focus-visible:border-[#123C3A] focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-[#187C68]/18";

function LoginForm() {
  const router = useRouter();
  const { setUser } = useAuth();
  const { t } = useLanguage();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const mapGoogleError = useCallback(
    (err: unknown): string => {
      if (err instanceof ApiError) {
        switch (err.code) {
          case "GOOGLE_ROLE_NOT_ALLOWED":
            return t.auth.googleCitizenOnlyError;
          case "GOOGLE_AUTH_NOT_CONFIGURED":
            return t.auth.googleProviderUnavailableError;
          case "GOOGLE_IDENTITY_IN_USE":
          case "GOOGLE_ALREADY_LINKED":
            return t.auth.googleIdentityConflictError;
          default:
            return err.message || t.auth.googleFailedFallback;
        }
      }
      return err instanceof Error && err.message
        ? err.message
        : t.auth.googleFailedFallback;
    },
    [t]
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await authApi.login({ email, password });
      setEmail("");
      setPassword("");
      setAuthTokens({
        accessToken: res.data.accessToken,
        refreshToken: res.data.refreshToken,
      });
      setUser(res.data.user);
      router.replace(getRoleDashboardPath(res.data.user.role));
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : t.auth.loginFailedFallback
      );
    } finally {
      setLoading(false);
    }
  }

  const handleGoogleCredential = useCallback(
    async (credential: string) => {
      setError(null);
      setGoogleLoading(true);
      try {
        const res = await authApi.googleLogin({ credential });
        setAuthTokens({
          accessToken: res.data.accessToken,
          refreshToken: res.data.refreshToken,
        });
        setUser(res.data.user);
        router.replace(getRoleDashboardPath(res.data.user.role));
      } catch (err) {
        setError(mapGoogleError(err));
      } finally {
        setGoogleLoading(false);
      }
    },
    [mapGoogleError, router, setUser]
  );

  const isBusy = loading || googleLoading;

  return (
    <AuthShell
      imageSrc="/images/city-palace-lake-pichola.jpg"
      imageAlt={t.auth.loginImageAlt}
    >
      <section className="w-full">
        <header className="space-y-2 pb-7">
          <h1 className="jr-auth-heading text-[32px] font-medium leading-[1.15] tracking-[-0.025em] text-[#123C3A] sm:text-[36px]">
            {t.auth.signInTitle}
          </h1>
          <p className="text-[13px] leading-relaxed text-[#52636A]">
            {t.auth.noAccountPrompt}{" "}
            <Link
              href="/register"
              className="font-semibold text-[#123C3A] underline decoration-[#123C3A]/45 underline-offset-4 transition-colors hover:text-[#187C68] hover:decoration-[#187C68] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]/35"
            >
              {t.nav.register}
            </Link>
          </p>
        </header>

        <div>
          {error && (
            <div
              role="alert"
              className="jr-auth-alert mb-5 flex items-start gap-2.5 rounded-2xl border border-red-200/90 bg-red-50/90 p-3.5 text-sm text-[#B42318]"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="jr-auth-stagger space-y-4">
            <div className="space-y-1.5">
              <label
                className="text-[13px] font-medium text-[#123C3A]"
                htmlFor="email"
              >
                {t.auth.emailLabel}
              </label>
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                disabled={isBusy}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onInvalid={(e) => {
                  const el = e.currentTarget;
                  if (el.validity.valueMissing) {
                    el.setCustomValidity(t.auth.requiredFieldError);
                  } else if (el.validity.typeMismatch) {
                    el.setCustomValidity(t.auth.invalidEmailError);
                  }
                }}
                onInput={(e) => e.currentTarget.setCustomValidity("")}
                placeholder={t.auth.emailPlaceholder}
                className={AUTH_INPUT_CLASS}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  className="text-[13px] font-medium text-[#123C3A]"
                  htmlFor="password"
                >
                  {t.auth.passwordLabel}
                </label>
                <Link
                  href="/forgot-password"
                  className="text-xs font-medium text-[#187C68] transition-colors hover:text-[#123C3A] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]/35"
                >
                  {t.auth.forgotPasswordLink}
                </Link>
              </div>
              <PasswordInput
                id="password"
                name="password"
                autoComplete="current-password"
                required
                disabled={isBusy}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onInvalid={(e) => {
                  if (e.currentTarget.validity.valueMissing) {
                    e.currentTarget.setCustomValidity(t.auth.requiredFieldError);
                  }
                }}
                onInput={(e) => e.currentTarget.setCustomValidity("")}
                placeholder={t.auth.passwordLoginPlaceholder}
                showLabel={t.auth.showPassword}
                hideLabel={t.auth.hidePassword}
                className={`${AUTH_INPUT_CLASS} pr-12`}
                toggleClassName="right-1.5 w-10 rounded-full text-[#52636A] hover:text-[#123C3A]"
              />
            </div>

            <button
              type="submit"
              disabled={isBusy}
              className="mt-2 inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#123C3A] px-6 text-sm font-medium text-white shadow-[0_12px_26px_-12px_rgba(18,60,58,0.58)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#187C68] hover:shadow-[0_14px_28px_-12px_rgba(24,124,104,0.5)] active:translate-y-0 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-60 motion-reduce:transform-none"
            >
              {loading && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              <span>
                {loading ? t.auth.signingInButton : t.auth.signInButton}
              </span>
            </button>
          </form>

          <div className="my-5 flex items-center gap-3" aria-hidden="true">
            <div className="h-px flex-1 bg-[#E6EBE9]" />
            <span className="text-xs font-medium text-[#52636A]/75">
              {t.auth.orShort}
            </span>
            <div className="h-px flex-1 bg-[#E6EBE9]" />
          </div>

          {googleLoading ? (
            <div
              role="status"
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[#CFD8D6] bg-[#F7F8F3]/75 text-sm text-[#52636A]"
            >
              <Loader2
                className="h-4 w-4 animate-spin text-[#187C68]"
                aria-hidden="true"
              />
              <span>{t.auth.googleSigningIn}</span>
            </div>
          ) : (
            <GoogleSignInButton
              disabled={isBusy}
              onCredential={(credential) => {
                void handleGoogleCredential(credential);
              }}
              onError={(message) => setError(message)}
            />
          )}

          <p className="mt-6 text-center text-[12px] leading-relaxed text-[#52636A]/85">
            {t.auth.signInSubtitle}
          </p>
        </div>
      </section>
    </AuthShell>
  );
}

export default function LoginPage() {
  const { authGeneration } = useAuth();
  return (
    <GuestOnlyRoute>
      <LoginForm key={authGeneration} />
    </GuestOnlyRoute>
  );
}
