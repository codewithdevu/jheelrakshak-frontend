"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowLeft, CheckCircle2, Loader2 } from "lucide-react";
import { AuthShell } from "@/components/AuthShell";
import { GuestOnlyRoute } from "@/components/GuestOnlyRoute";
import { useLanguage } from "@/components/LanguageProvider";
import { localizeApiError } from "@/lib/i18n/dynamicHelpers";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ApiError, authApi } from "@/lib/api";

function ForgotPasswordForm() {
  const { locale, t } = useLanguage();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);
    setLoading(true);
    try {
      const res = await authApi.forgotPassword({ email: email.trim() });
      setSuccessMessage(res.message || t.auth.forgotSuccessFallback);
      setEmail("");
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 429) {
          setError(t.auth.forgotRateLimitError);
        } else if (
          err.status === 503 ||
          err.status === 502 ||
          err.code === "EMAIL_SERVICE_UNAVAILABLE" ||
          err.code === "EMAIL_SEND_FAILED"
        ) {
          setError(t.auth.forgotServiceUnavailableError);
        } else {
          setError(
            localizeApiError(locale, err, t.auth.forgotServiceUnavailableError)
          );
        }
      } else {
        setError(t.auth.forgotServiceUnavailableError);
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
            {t.auth.forgotTitle}
          </CardTitle>
          <p className="text-sm text-[#4B615A]">{t.auth.forgotSubtitle}</p>
        </CardHeader>
        <CardContent className="pt-5">
          {successMessage ? (
            <div className="space-y-4">
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-lg border border-[#1E6F64]/25 bg-[#EAF3EE] p-3.5 text-sm text-[#0F382F]"
              >
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#1E6F64]"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <p className="font-medium">{t.auth.forgotSuccessFallback}</p>
                  <p className="text-xs text-[#4B615A]">
                    {t.auth.genericForgotNote}
                  </p>
                </div>
              </div>
              <Link
                href="/login"
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#DCD8CD] bg-white px-4 py-2.5 text-sm font-medium text-[#0F382F] transition-colors hover:bg-[#F6F4EE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E6F64]/40"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                {t.auth.forgotBackToLogin}
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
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
                  htmlFor="forgot-email"
                >
                  {t.auth.emailLabel}
                </label>
                <Input
                  id="forgot-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  disabled={loading}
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
                    {t.auth.forgotSubmittingButton}
                  </>
                ) : (
                  t.auth.forgotSubmitButton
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

export default function ForgotPasswordPage() {
  return (
    <GuestOnlyRoute>
      <ForgotPasswordForm />
    </GuestOnlyRoute>
  );
}
