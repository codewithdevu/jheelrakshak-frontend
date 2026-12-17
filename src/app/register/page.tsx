"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { AuthShell } from "@/components/AuthShell";
import { GuestOnlyRoute } from "@/components/GuestOnlyRoute";
import { useLanguage } from "@/components/LanguageProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { authApi } from "@/lib/api";
import { getRoleDashboardPath } from "@/lib/authGuard";
import { setAuthTokens } from "@/lib/tokenStorage";

function RegisterForm() {
  const router = useRouter();
  const { setUser } = useAuth();
  const { t } = useLanguage();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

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

  return (
    <AuthShell>
      <Card variant="elevated" className="jr-fade-in w-full">
        <CardHeader className="space-y-1.5 border-b border-[#DCD8CD]/70 pb-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#B85338]">
            {t.meta.brand}
          </p>
          <CardTitle className="font-display text-2xl">
            {t.auth.createAccountTitle}
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-5">
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-[#B42318]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}
            <div className="space-y-1.5">
              <label
                className="text-sm font-medium text-[#0F382F]"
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
              />
            </div>
            <div className="space-y-1.5">
              <label
                className="text-sm font-medium text-[#0F382F]"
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
            <div className="space-y-1.5">
              <label
                className="text-sm font-medium text-[#0F382F]"
                htmlFor="password"
              >
                {t.auth.passwordLabel}
              </label>
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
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
              />
            </div>
            <Button
              type="submit"
              variant="terracotta"
              size="lg"
              className="w-full"
              disabled={loading}
            >
              {loading
                ? t.auth.creatingAccountButton
                : t.auth.createAccountButton}
            </Button>
          </form>
          <p className="mt-5 border-t border-[#DCD8CD]/70 pt-4 text-center text-sm text-[#4B615A]">
            {t.auth.hasAccountPrompt}{" "}
            <Link
              href="/login"
              className="font-semibold text-[#1E6F64] hover:text-[#B85338] hover:underline"
            >
              {t.auth.signInButton}
            </Link>
          </p>
        </CardContent>
      </Card>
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
