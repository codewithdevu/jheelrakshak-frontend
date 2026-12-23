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

function getPasswordStrength(value: string): 1 | 2 | 3 {
  let score = 0;
  if (value.length >= 8) score += 1;
  if (/[a-z]/.test(value) && /[A-Z]/.test(value)) score += 1;
  if (/\d/.test(value)) score += 1;
  if (/[^A-Za-z0-9]/.test(value)) score += 1;
  if (value.length >= 12) score += 1;

  if (value.length < 8 || score <= 1) return 1;
  if (score <= 3) return 2;
  return 3;
}

function RegisterForm() {
  const router = useRouter();
  const { setUser } = useAuth();
  const { t } = useLanguage();
  const [name, setName] = useState("");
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
      const res = await authApi.register({ name, email, password });
      setName("");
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
          : t.auth.registerFailedFallback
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
  const strength = password.length > 0 ? getPasswordStrength(password) : null;
  const strengthMeta =
    strength === 3
      ? {
          label: t.auth.passwordStrong,
          barColor: "bg-[#187C68]",
          textColor: "text-[#187C68]",
        }
      : strength === 2
        ? {
            label: t.auth.passwordFair,
            barColor: "bg-[#C28228]",
            textColor: "text-[#9A6316]",
          }
        : {
            label: t.auth.passwordWeak,
            barColor: "bg-[#C25A3C]",
            textColor: "text-[#A6452B]",
          };

  return (
    <AuthShell
      imageSrc="/images/jag-mandir-sunset.jpg"
      imageAlt={t.auth.registerImageAlt}
    >
      <section className="w-full">
        <header className="space-y-2 pb-6">
          <h1 className="jr-auth-heading text-[32px] font-medium leading-[1.15] tracking-[-0.025em] text-[#123C3A] sm:text-[36px]">
            {t.auth.createAccountTitle}
          </h1>
          <p className="text-[13px] leading-relaxed text-[#52636A]">
            {t.auth.hasAccountPrompt}{" "}
            <Link
              href="/login"
              className="font-semibold text-[#123C3A] underline decoration-[#123C3A]/45 underline-offset-4 transition-colors hover:text-[#187C68] hover:decoration-[#187C68] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]/35"
            >
              {t.auth.signInButton}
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
                htmlFor="name"
              >
                {t.auth.fullNameLabel}
              </label>
              <Input
                id="name"
                name="name"
                type="text"
                autoComplete="name"
                required
                minLength={2}
                disabled={isBusy}
                value={name}
                onChange={(e) => setName(e.target.value)}
                onInvalid={(e) => {
                  const el = e.currentTarget;
                  if (el.validity.valueMissing) {
                    el.setCustomValidity(t.auth.requiredFieldError);
                  }
                }}
                onInput={(e) => e.currentTarget.setCustomValidity("")}
                placeholder={t.auth.fullNamePlaceholder}
                className={AUTH_INPUT_CLASS}
              />
            </div>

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
              <label
                className="text-[13px] font-medium text-[#123C3A]"
                htmlFor="password"
              >
                {t.auth.passwordLabel}
              </label>
              <PasswordInput
                id="password"
                name="password"
                autoComplete="new-password"
                required
                minLength={8}
                disabled={isBusy}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onInvalid={(e) => {
                  const el = e.currentTarget;
                  if (el.validity.valueMissing) {
                    el.setCustomValidity(t.auth.requiredFieldError);
                  } else if (el.validity.tooShort) {
                    el.setCustomValidity(t.auth.shortPasswordError);
                  }
                }}
                onInput={(e) => e.currentTarget.setCustomValidity("")}
                placeholder={t.auth.passwordRegisterPlaceholder}
                showLabel={t.auth.showPassword}
                hideLabel={t.auth.hidePassword}
                className={`${AUTH_INPUT_CLASS} pr-12`}
                toggleClassName="right-1.5 w-10 rounded-full text-[#52636A] hover:text-[#123C3A]"
              />

              {strength !== null && (
                <div
                  className="jr-auth-alert space-y-1.5 px-2 pt-1"
                  aria-live="polite"
                >
                  <div className="flex gap-1.5" aria-hidden="true">
                    {[1, 2, 3].map((step) => (
                      <span
                        key={step}
                        className={`h-1 flex-1 rounded-full transition-colors duration-200 ${
                          step <= strength
                            ? strengthMeta.barColor
                            : "bg-[#123C3A]/10"
                        }`}
                      />
                    ))}
                  </div>
                  <p className="flex items-center justify-between text-[11px] font-medium text-[#52636A]">
                    <span>{t.auth.passwordStrengthLabel}</span>
                    <span className={strengthMeta.textColor}>
                      {strengthMeta.label}
                    </span>
                  </p>
                </div>
              )}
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
                {loading
                  ? t.auth.creatingAccountButton
                  : t.auth.createAccountButton}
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
        </div>
      </section>
    </AuthShell>
  );
}

export default function RegisterPage() {
  const { authGeneration } = useAuth();
  return (
    <GuestOnlyRoute>
      <RegisterForm key={authGeneration} />
    </GuestOnlyRoute>
  );
}
