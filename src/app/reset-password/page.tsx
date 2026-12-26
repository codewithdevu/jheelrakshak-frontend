"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowLeft, CheckCircle2, Loader2 } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { AuthShell } from "@/components/AuthShell";
import { useLanguage } from "@/components/LanguageProvider";
import { localizeApiError } from "@/lib/i18n/dynamicHelpers";
import { PasswordInput } from "@/components/PasswordInput";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ApiError, authApi } from "@/lib/api";
import { readAndClearResetTokenFromWindow } from "@/lib/resetPasswordToken";

export default function ResetPasswordPage() {
  const { clearLocalSession } = useAuth();
  const { locale, t } = useLanguage();

  // Kept strictly in component memory after extraction; fragment is cleared immediately.
  const tokenRef = useRef<string | null>(null);
  const hasExtractedRef = useRef(false);
  const [token, setToken] = useState<string | null>(null);
  const [tokenChecked, setTokenChecked] = useState(false);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tokenInvalid, setTokenInvalid] = useState(false);
  const [succeeded, setSucceeded] = useState(false);

  useEffect(() => {
    if (!hasExtractedRef.current) {
      hasExtractedRef.current = true;
      tokenRef.current = readAndClearResetTokenFromWindow();
    }

    let active = true;
    void Promise.resolve().then(() => {
      if (!active) return;
      setToken(tokenRef.current);
      setTokenChecked(true);
    });

    const handleHashChange = () => {
      if (!window.location.hash) return;
      const nextToken = readAndClearResetTokenFromWindow();
      tokenRef.current = nextToken;
      if (!active) return;
      setToken(nextToken);
      setTokenInvalid(false);
      setError(null);
      setSucceeded(false);
      setTokenChecked(true);
    };

    window.addEventListener("hashchange", handleHashChange);
    return () => {
      active = false;
      window.removeEventListener("hashchange", handleHashChange);
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!token) {
      setTokenInvalid(true);
      return;
    }
    if (newPassword.length < 8) {
      setError(t.auth.shortPasswordError);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(t.auth.resetPasswordsMismatchError);
      return;
    }

    setLoading(true);
    try {
      await authApi.resetPassword({ token, password: newPassword });
      tokenRef.current = null;
      setToken(null);
      setNewPassword("");
      setConfirmPassword("");
      // Reuse AuthProvider's existing session cleanup (clears tokens, disconnects Socket.IO, notifies other tabs).
      clearLocalSession();
      setSucceeded(true);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === "INVALID_RESET_TOKEN" || err.status === 400) {
          tokenRef.current = null;
          setToken(null);
          setTokenInvalid(true);
          setError(t.auth.resetInvalidTokenError);
        } else if (err.status === 429) {
          setError(t.auth.resetRateLimitError);
        } else {
          setError(localizeApiError(locale, err, t.auth.resetFailedFallback));
        }
      } else {
        setError(t.auth.resetFailedFallback);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell>
      <Card variant="elevated" className="jr-fade-in w-full">
        <CardHeader className="space-y-1.5 border-b border-[#DCD8CD]/70 pb-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#B85338]">
            {t.meta.brand}
          </p>
          <CardTitle className="font-display text-2xl">
            {succeeded
              ? t.auth.resetSuccessTitle
              : tokenChecked && (!token || tokenInvalid)
                ? t.auth.resetMissingTokenTitle
                : t.auth.resetTitle}
          </CardTitle>
          {!succeeded && tokenChecked && token && !tokenInvalid && (
            <p className="text-sm text-[#4B615A]">{t.auth.resetSubtitle}</p>
          )}
        </CardHeader>

        <CardContent className="pt-5">
          {!tokenChecked ? (
            <div className="flex items-center justify-center gap-2 py-8 text-sm text-[#4B615A]">
              <Loader2
                className="h-4 w-4 animate-spin text-[#1E6F64]"
                aria-hidden="true"
              />
              <span>{t.auth.checkingSession}</span>
            </div>
          ) : succeeded ? (
            <div className="space-y-4">
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-lg border border-[#1E6F64]/25 bg-[#EAF3EE] p-3.5 text-sm text-[#0F382F]"
              >
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#1E6F64]"
                  aria-hidden="true"
                />
                <p>{t.auth.resetSuccessDesc}</p>
              </div>
              <Link
                href="/login"
                className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-[#B85338] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#9D442D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B85338]/40 focus-visible:ring-offset-2"
              >
                {t.auth.resetGoToLogin}
              </Link>
            </div>
          ) : !token || tokenInvalid ? (
            <div className="space-y-4">
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-[#B42318]"
              >
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <p>{error || t.auth.resetMissingTokenDesc}</p>
              </div>
              <Link
                href="/forgot-password"
                className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-[#1E6F64] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#0F382F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E6F64]/40 focus-visible:ring-offset-2"
              >
                {t.auth.resetRequestNewLink}
              </Link>
              <p className="text-center text-sm text-[#4B615A]">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1.5 font-semibold text-[#1E6F64] hover:text-[#B85338] hover:underline"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  {t.auth.forgotBackToLogin}
                </Link>
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <input
                type="text"
                name="username"
                autoComplete="username"
                defaultValue=""
                readOnly
                tabIndex={-1}
                aria-hidden="true"
                className="sr-only"
              />
              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-[#B42318]"
                >
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{error}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <label
                  className="text-sm font-medium text-[#0F382F]"
                  htmlFor="reset-password"
                >
                  {t.auth.resetNewPasswordLabel}
                </label>
                <PasswordInput
                  id="reset-password"
                  name="newPassword"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  maxLength={128}
                  disabled={loading}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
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
                />
              </div>

              <div className="space-y-1.5">
                <label
                  className="text-sm font-medium text-[#0F382F]"
                  htmlFor="reset-password-confirm"
                >
                  {t.auth.resetConfirmPasswordLabel}
                </label>
                <PasswordInput
                  id="reset-password-confirm"
                  name="confirmPassword"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  maxLength={128}
                  disabled={loading}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  onInvalid={(e) => {
                    const el = e.currentTarget;
                    if (el.validity.valueMissing) {
                      el.setCustomValidity(t.auth.requiredFieldError);
                    }
                  }}
                  onInput={(e) => e.currentTarget.setCustomValidity("")}
                  placeholder={t.auth.resetConfirmPlaceholder}
                  showLabel={t.auth.showPassword}
                  hideLabel={t.auth.hidePassword}
                />
              </div>

              <Button
                type="submit"
                variant="terracotta"
                size="lg"
                className="w-full"
                disabled={loading}
              >
                {loading ? (
                  <>
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                    {t.auth.resetSubmittingButton}
                  </>
                ) : (
                  t.auth.resetSubmitButton
                )}
              </Button>

              <p className="border-t border-[#DCD8CD]/70 pt-4 text-center text-sm text-[#4B615A]">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1.5 font-semibold text-[#1E6F64] hover:text-[#B85338] hover:underline"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  {t.auth.forgotBackToLogin}
                </Link>
              </p>
            </form>
          )}
        </CardContent>
      </Card>
    </AuthShell>
  );
}
