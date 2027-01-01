"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowLeft, Droplets, Loader2 } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import { useLanguage } from "@/components/LanguageProvider";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { PasswordInput } from "@/components/PasswordInput";
import { SiteImage } from "@/components/SiteImage";
import { Input } from "@/components/ui/input";
import {
  ApiError,
  authApi,
  isTransientNetworkError,
  runAuthWithColdStartWakeup,
  waitForBackendAwake,
  warmUpBackend,
} from "@/lib/api";
import { getRoleDashboardPath } from "@/lib/authGuard";
import { localizeApiError } from "@/lib/i18n/dynamicHelpers";
import { SITE_IMAGES } from "@/lib/siteImages";
import { setAuthTokens } from "@/lib/tokenStorage";

export type AuthFlipMode = "login" | "register";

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

export function AuthFlipCard({ initialMode }: { initialMode: AuthFlipMode }) {
  const router = useRouter();
  const { setUser } = useAuth();
  const { locale, t } = useLanguage();

  const [mode, setMode] = useState<AuthFlipMode>(initialMode);
  const [flipPhase, setFlipPhase] = useState<
    "idle" | "out" | "prepare-in" | "in"
  >("idle");
  const [flipDir, setFlipDir] = useState<"forward" | "back">("forward");
  const [lockedHeight, setLockedHeight] = useState<number | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);

  // Login state
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginLoading, setLoginLoading] = useState(false);

  // Register state
  const [registerName, setRegisterName] = useState("");
  const [registerEmail, setRegisterEmail] = useState("");
  const [registerPassword, setRegisterPassword] = useState("");
  const [registerError, setRegisterError] = useState<string | null>(null);
  const [registerLoading, setRegisterLoading] = useState(false);

  // Shared Google OAuth loading state
  const [googleLoading, setGoogleLoading] = useState(false);
  const [wakingServer, setWakingServer] = useState(false);

  const flipTimerRef = useRef<number | null>(null);
  const midFlipTimerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const wakeTimerRef = useRef<number | null>(null);
  const wakeAbortRef = useRef<AbortController | null>(null);
  const backendAwakeRef = useRef<boolean>(false);

  const isFlipped = mode === "register";
  const isLoginBusy = loginLoading || googleLoading;
  const isRegisterBusy = registerLoading || googleLoading;

  useEffect(() => {
    const controller = new AbortController();
    wakeAbortRef.current = controller;
    void warmUpBackend({ signal: controller.signal }).then((ok) => {
      if (!controller.signal.aborted && ok) {
        backendAwakeRef.current = true;
      }
    });
    return () => {
      controller.abort();
      if (wakeAbortRef.current === controller) {
        wakeAbortRef.current = null;
      }
      if (flipTimerRef.current !== null) {
        window.clearTimeout(flipTimerRef.current);
      }
      if (midFlipTimerRef.current !== null) {
        window.clearTimeout(midFlipTimerRef.current);
      }
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
      if (wakeTimerRef.current !== null) {
        window.clearTimeout(wakeTimerRef.current);
      }
    };
  }, []);

  const triggerFlipTo = useCallback((nextMode: AuthFlipMode) => {
    const nextDir: "forward" | "back" =
      nextMode === "register" ? "forward" : "back";
    if (flipTimerRef.current !== null) {
      window.clearTimeout(flipTimerRef.current);
    }
    if (midFlipTimerRef.current !== null) {
      window.clearTimeout(midFlipTimerRef.current);
    }
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
    }

    const prefersReduced =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const isDesktop =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(min-width: 1024px)").matches;

    if (
      typeof document !== "undefined" &&
      document.activeElement instanceof HTMLElement
    ) {
      document.activeElement.blur();
    }

    if (prefersReduced || isDesktop) {
      setMode(nextMode);
      setFlipPhase("idle");
      setLockedHeight(null);
      return;
    }

    // Lock current card height during the flip so the outer frame never resizes mid-turn.
    if (cardRef.current) {
      setLockedHeight(Math.ceil(cardRef.current.getBoundingClientRect().height));
    }

    // Single-card 3D flip (only ONE face in the DOM at a time, slow & deliberate ~860ms total):
    // 1) "out": rotate 0deg -> ±90deg (420ms, ease-in) until edge-on.
    // 2) At 440ms (20ms safety buffer edge-on): swap React mode & snap to ∓90deg ("prepare-in").
    // 3) Next 2 rAFs ("in"): rotate ∓90deg -> 0deg (420ms, ease-out).
    // 4) At +450ms ("idle"): release transform & locked height for razor-sharp text at rest.
    setFlipDir(nextDir);
    setFlipPhase("out");

    midFlipTimerRef.current = window.setTimeout(() => {
      setMode(nextMode);
      setFlipPhase("prepare-in");
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = window.requestAnimationFrame(() => {
          setFlipPhase("in");
          flipTimerRef.current = window.setTimeout(() => {
            setFlipPhase("idle");
            setLockedHeight(null);
          }, 450);
        });
      });
    }, 440);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onPopState = () => {
      const path = window.location.pathname;
      if (path === "/register") {
        triggerFlipTo("register");
      } else if (path === "/login") {
        triggerFlipTo("login");
      }
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [triggerFlipTo]);

  const switchMode = useCallback(
    (nextMode: AuthFlipMode) => {
      if (nextMode === mode) return;
      triggerFlipTo(nextMode);
      if (typeof window !== "undefined") {
        const targetPath = nextMode === "register" ? "/register" : "/login";
        if (window.location.pathname !== targetPath) {
          window.history.replaceState(null, "", targetPath);
        }
      }
    },
    [mode, triggerFlipTo]
  );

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
            return localizeApiError(locale, err, t.auth.googleFailedFallback);
        }
      }
      return localizeApiError(locale, err, t.auth.googleFailedFallback);
    },
    [locale, t]
  );

  const handleGoogleCredential = useCallback(
    async (credential: string) => {
      setLoginError(null);
      setRegisterError(null);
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
        const msg = mapGoogleError(err);
        if (mode === "register") {
          setRegisterError(msg);
        } else {
          setLoginError(msg);
        }
      } finally {
        setGoogleLoading(false);
      }
    },
    [mapGoogleError, mode, router, setUser]
  );

  function startWakeNoticeTimer() {
    if (wakeTimerRef.current !== null) {
      window.clearTimeout(wakeTimerRef.current);
    }
    wakeTimerRef.current = window.setTimeout(() => {
      setWakingServer(true);
    }, 3000);
  }

  function clearWakeNoticeTimer() {
    if (wakeTimerRef.current !== null) {
      window.clearTimeout(wakeTimerRef.current);
      wakeTimerRef.current = null;
    }
    setWakingServer(false);
  }

  async function handleLoginSubmit(e: React.FormEvent) {
    e.preventDefault();
    const signal = wakeAbortRef.current?.signal;
    setLoginError(null);
    setLoginLoading(true);
    startWakeNoticeTimer();
    try {
      const res = await runAuthWithColdStartWakeup({
        idempotent: true,
        signal,
        onWaking: () => {
          if (!signal?.aborted) setWakingServer(true);
        },
        action: () =>
          authApi.login({
            email: loginEmail,
            password: loginPassword,
          }),
      });
      if (signal?.aborted) return;
      backendAwakeRef.current = true;
      setLoginEmail("");
      setLoginPassword("");
      setAuthTokens({
        accessToken: res.data.accessToken,
        refreshToken: res.data.refreshToken,
      });
      setUser(res.data.user);
      router.replace(getRoleDashboardPath(res.data.user.role));
    } catch (err) {
      if (signal?.aborted) return;
      setLoginError(localizeApiError(locale, err, t.auth.loginFailedFallback));
    } finally {
      if (!signal?.aborted) {
        clearWakeNoticeTimer();
        setLoginLoading(false);
      }
    }
  }

  async function handleRegisterSubmit(e: React.FormEvent) {
    e.preventDefault();
    const signal = wakeAbortRef.current?.signal;
    setRegisterError(null);
    setRegisterLoading(true);
    startWakeNoticeTimer();
    try {
      if (!backendAwakeRef.current) {
        const awake = await waitForBackendAwake({ signal });
        if (signal?.aborted) return;
        if (!awake) {
          setRegisterError(t.auth.registerWakeRetryError);
          return;
        }
        backendAwakeRef.current = true;
      }

      // Non-idempotent: never auto-retry POST /auth/register after dispatch
      // to prevent duplicate registrations or confusing 409 conflicts.
      const res = await runAuthWithColdStartWakeup({
        idempotent: false,
        signal,
        action: () =>
          authApi.register({
            name: registerName,
            email: registerEmail,
            password: registerPassword,
          }),
      });
      if (signal?.aborted) return;
      setRegisterName("");
      setRegisterEmail("");
      setRegisterPassword("");
      setAuthTokens({
        accessToken: res.data.accessToken,
        refreshToken: res.data.refreshToken,
      });
      setUser(res.data.user);
      router.replace(getRoleDashboardPath(res.data.user.role));
    } catch (err) {
      if (signal?.aborted) return;
      if (isTransientNetworkError(err)) {
        backendAwakeRef.current = false;
        setRegisterError(t.auth.registerWakeRetryError);
      } else {
        setRegisterError(
          localizeApiError(locale, err, t.auth.registerFailedFallback)
        );
      }
    } finally {
      if (!signal?.aborted) {
        clearWakeNoticeTimer();
        setRegisterLoading(false);
      }
    }
  }

  const strength =
    registerPassword.length > 0 ? getPasswordStrength(registerPassword) : null;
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

  const renderTopBar = () => (
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <Link
          href="/"
          aria-label={t.auth.backToHome}
          title={t.auth.backToHome}
          className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#123C3A] transition-colors hover:bg-[#F7F8F3] hover:text-[#187C68] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]/35"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        </Link>
        <div className="inline-flex select-none items-center gap-2 text-sm font-semibold tracking-tight text-[#123C3A] lg:hidden">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#123C3A] text-[#8DDDD0]">
            <Droplets className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <span>{t.meta.brand}</span>
        </div>
      </div>
      <LanguageSwitcher
        compact
        pill
        className="border-[#DCE4E2] bg-[#F7F8F3]/80 shadow-none"
      />
    </div>
  );

  return (
    <div className="relative isolate flex min-h-dvh w-full items-center justify-center bg-[#F7F8F3] p-4 sm:p-6 lg:bg-[#123C3A] lg:p-10">
      {/* Desktop ambient Lakeglass backdrop (CSS gradient only — avoids duplicate image request) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 hidden overflow-hidden lg:block"
      >
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(24,124,104,0.34),transparent_48%),radial-gradient(circle_at_85%_80%,rgba(141,221,208,0.18),transparent_44%),linear-gradient(135deg,rgba(10,33,32,0.88)_0%,rgba(18,60,58,0.72)_50%,rgba(10,32,32,0.88)_100%)]" />
      </div>

      {/* Mobile/tablet animated Lakeglass ambient orbs */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[linear-gradient(160deg,#EDF5F2_0%,#F7F8F3_52%,#E5F3EE_100%)] lg:hidden"
      >
        <div className="jr-auth-orb-a absolute -right-16 -top-12 h-64 w-64 rounded-full bg-[radial-gradient(circle,rgba(141,221,208,0.58)_0%,rgba(141,221,208,0)_72%)]" />
        <div className="jr-auth-orb-b absolute -bottom-16 -left-16 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(24,124,104,0.28)_0%,rgba(24,124,104,0)_72%)]" />
        <div className="absolute left-1/2 top-1/3 h-48 w-48 -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(141,221,208,0.24)_0%,rgba(141,221,208,0)_72%)]" />
      </div>

      {/* Single solid 3D flip card — ONLY ONE face is mounted at a time (zero overlap/bleed ever) */}
      <div
        className="jr-flip-scene relative z-10 w-full max-w-[460px] lg:max-w-[1040px]"
        data-flip-phase={flipPhase}
        data-flip-dir={flipDir}
      >
        <div
          ref={cardRef}
          className="jr-flip-card w-full"
          style={
            lockedHeight !== null
              ? { minHeight: `${lockedHeight}px` }
              : undefined
          }
        >
          {!isFlipped ? (
            /* LOGIN FACE */
            <div
              key="login-face"
              className="jr-flip-glass flex min-h-[640px] w-full flex-col lg:grid lg:grid-cols-[minmax(0,0.96fr)_minmax(0,1.04fr)] lg:p-2.5"
            >
            {/* Desktop left lake image */}
            <aside className="relative isolate hidden min-h-[620px] w-full flex-col items-center justify-end overflow-hidden rounded-[30px] bg-[#123C3A] p-9 text-center lg:flex">
              <SiteImage
                asset={SITE_IMAGES.cityPalaceLogin}
                alt={t.auth.loginImageAlt}
                fill
                sizes="(min-width: 1024px) 490px, 0px"
                className="object-cover object-center"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-[linear-gradient(180deg,rgba(10,34,33,0.06)_0%,rgba(10,34,33,0)_52%,rgba(10,34,33,0.68)_100%)]"
              />
              <div className="relative z-10 inline-flex select-none flex-col items-center gap-2 text-white">
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/50 bg-[#123C3A]/35 text-white shadow-[0_8px_24px_rgba(6,24,23,0.28)] backdrop-blur-md">
                  <Droplets className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="text-sm font-semibold tracking-[0.04em] text-white [text-shadow:0_2px_12px_rgba(6,24,23,0.65)]">
                  {t.meta.brand}
                </span>
              </div>
            </aside>

            {/* Right form panel (sole panel on mobile/tablet) */}
            <div className="flex h-full flex-1 flex-col p-6 sm:p-8 lg:px-14 lg:py-9">
              {renderTopBar()}

              <main className="mx-auto flex h-full w-full max-w-[400px] flex-1 flex-col justify-between pt-5 lg:pt-6">
                <div>
                <header className="space-y-2 pb-6">
                  <h1 className="jr-auth-heading text-[32px] font-medium leading-[1.15] tracking-[-0.025em] text-[#123C3A] sm:text-[36px]">
                    {t.auth.signInTitle}
                  </h1>
                  <p className="text-[13px] leading-relaxed text-[#52636A]">
                    {t.auth.noAccountPrompt}{" "}
                    <button
                      type="button"
                      onClick={() => switchMode("register")}
                      className="cursor-pointer font-semibold text-[#123C3A] underline decoration-[#123C3A]/45 underline-offset-4 transition-colors hover:text-[#187C68] hover:decoration-[#187C68] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]/35"
                    >
                      {t.nav.register}
                    </button>
                  </p>
                </header>

                {wakingServer && loginLoading && !loginError && (
                  <div
                    role="status"
                    className="jr-auth-alert mb-5 flex items-start gap-2.5 rounded-2xl border border-[#187C68]/25 bg-[#8DDDD0]/20 p-3.5 text-sm text-[#123C3A]"
                  >
                    <Loader2
                      className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-[#187C68]"
                      aria-hidden="true"
                    />
                    <span>{t.auth.wakingServerNotice}</span>
                  </div>
                )}

                {loginError && (
                  <div
                    role="alert"
                    className="jr-auth-alert mb-5 flex items-start gap-2.5 rounded-2xl border border-red-200/90 bg-red-50/90 p-3.5 text-sm text-[#B42318]"
                  >
                    <AlertCircle
                      className="mt-0.5 h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{loginError}</span>
                  </div>
                )}

                <form onSubmit={handleLoginSubmit} className="space-y-4">
                  <div className="space-y-1.5">
                    <label
                      className="text-[13px] font-medium text-[#123C3A]"
                      htmlFor="login-email"
                    >
                      {t.auth.emailLabel}
                    </label>
                    <Input
                      id="login-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      disabled={isLoginBusy}
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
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
                        htmlFor="login-password"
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
                      id="login-password"
                      name="password"
                      autoComplete="current-password"
                      required
                      disabled={isLoginBusy}
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      onInvalid={(e) => {
                        if (e.currentTarget.validity.valueMissing) {
                          e.currentTarget.setCustomValidity(
                            t.auth.requiredFieldError
                          );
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
                    disabled={isLoginBusy}
                    className="mt-2 inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#123C3A] px-6 text-sm font-medium text-white shadow-[0_12px_26px_-12px_rgba(18,60,58,0.58)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#187C68] hover:shadow-[0_14px_28px_-12px_rgba(24,124,104,0.5)] active:translate-y-0 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-60 motion-reduce:transform-none"
                  >
                    {loginLoading && (
                      <Loader2
                        className="h-4 w-4 animate-spin"
                        aria-hidden="true"
                      />
                    )}
                    <span>
                      {loginLoading
                        ? t.auth.signingInButton
                        : t.auth.signInButton}
                    </span>
                  </button>
                </form>
                </div>

                <div className="pt-5">
                <div className="mb-5 flex items-center gap-3" aria-hidden="true">
                  <div className="h-px flex-1 bg-[#DCE4E2]" />
                  <span className="text-xs font-medium text-[#52636A]/75">
                    {t.auth.orShort}
                  </span>
                  <div className="h-px flex-1 bg-[#DCE4E2]" />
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
                    disabled={isLoginBusy}
                    onCredential={(credential) => {
                      void handleGoogleCredential(credential);
                    }}
                    onError={(message) => setLoginError(message)}
                  />
                )}

                <p className="mt-4 text-center text-[12px] leading-relaxed text-[#52636A]/85">
                  {t.auth.signInSubtitle}
                </p>
                </div>
              </main>
            </div>
          </div>

          ) : (
            /* REGISTER FACE */
            <div
              key="register-face"
              className="jr-flip-glass flex min-h-[640px] w-full flex-col lg:grid lg:grid-cols-[minmax(0,0.96fr)_minmax(0,1.04fr)] lg:p-2.5"
            >
            {/* Desktop left lake image */}
            <aside className="relative isolate hidden min-h-[620px] w-full flex-col items-center justify-end overflow-hidden rounded-[30px] bg-[#123C3A] p-9 text-center lg:flex">
              <SiteImage
                asset={SITE_IMAGES.jagMandirRegister}
                alt={t.auth.registerImageAlt}
                fill
                sizes="(min-width: 1024px) 490px, 0px"
                className="object-cover object-center"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-[linear-gradient(180deg,rgba(10,34,33,0.06)_0%,rgba(10,34,33,0)_52%,rgba(10,34,33,0.68)_100%)]"
              />
              <div className="relative z-10 inline-flex select-none flex-col items-center gap-2 text-white">
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/50 bg-[#123C3A]/35 text-white shadow-[0_8px_24px_rgba(6,24,23,0.28)] backdrop-blur-md">
                  <Droplets className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="text-sm font-semibold tracking-[0.04em] text-white [text-shadow:0_2px_12px_rgba(6,24,23,0.65)]">
                  {t.meta.brand}
                </span>
              </div>
            </aside>

            {/* Right form panel (sole panel on mobile/tablet) */}
            <div className="flex h-full flex-1 flex-col p-6 sm:p-8 lg:px-14 lg:py-9">
              {renderTopBar()}

              <main className="mx-auto flex h-full w-full max-w-[400px] flex-1 flex-col justify-between pt-5 lg:pt-6">
                <div>
                <header className="space-y-2 pb-6">
                  <h1 className="jr-auth-heading text-[32px] font-medium leading-[1.15] tracking-[-0.025em] text-[#123C3A] sm:text-[36px]">
                    {t.auth.createAccountTitle}
                  </h1>
                  <p className="text-[13px] leading-relaxed text-[#52636A]">
                    {t.auth.hasAccountPrompt}{" "}
                    <button
                      type="button"
                      onClick={() => switchMode("login")}
                      className="cursor-pointer font-semibold text-[#123C3A] underline decoration-[#123C3A]/45 underline-offset-4 transition-colors hover:text-[#187C68] hover:decoration-[#187C68] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]/35"
                    >
                      {t.auth.signInButton}
                    </button>
                  </p>
                </header>

                {wakingServer && registerLoading && !registerError && (
                  <div
                    role="status"
                    className="jr-auth-alert mb-5 flex items-start gap-2.5 rounded-2xl border border-[#187C68]/25 bg-[#8DDDD0]/20 p-3.5 text-sm text-[#123C3A]"
                  >
                    <Loader2
                      className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-[#187C68]"
                      aria-hidden="true"
                    />
                    <span>{t.auth.wakingServerNotice}</span>
                  </div>
                )}

                {registerError && (
                  <div
                    role="alert"
                    className="jr-auth-alert mb-5 flex items-start gap-2.5 rounded-2xl border border-red-200/90 bg-red-50/90 p-3.5 text-sm text-[#B42318]"
                  >
                    <AlertCircle
                      className="mt-0.5 h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{registerError}</span>
                  </div>
                )}

                <form onSubmit={handleRegisterSubmit} className="space-y-4">
                  <div className="space-y-1.5">
                    <label
                      className="text-[13px] font-medium text-[#123C3A]"
                      htmlFor="register-name"
                    >
                      {t.auth.fullNameLabel}
                    </label>
                    <Input
                      id="register-name"
                      name="name"
                      type="text"
                      autoComplete="name"
                      required
                      minLength={2}
                      disabled={isRegisterBusy}
                      value={registerName}
                      onChange={(e) => setRegisterName(e.target.value)}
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
                      htmlFor="register-email"
                    >
                      {t.auth.emailLabel}
                    </label>
                    <Input
                      id="register-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      disabled={isRegisterBusy}
                      value={registerEmail}
                      onChange={(e) => setRegisterEmail(e.target.value)}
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
                      htmlFor="register-password"
                    >
                      {t.auth.passwordLabel}
                    </label>
                    <PasswordInput
                      id="register-password"
                      name="password"
                      autoComplete="new-password"
                      required
                      minLength={8}
                      disabled={isRegisterBusy}
                      value={registerPassword}
                      onChange={(e) => setRegisterPassword(e.target.value)}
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
                    disabled={isRegisterBusy}
                    className="mt-2 inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#123C3A] px-6 text-sm font-medium text-white shadow-[0_12px_26px_-12px_rgba(18,60,58,0.58)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#187C68] hover:shadow-[0_14px_28px_-12px_rgba(24,124,104,0.5)] active:translate-y-0 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-60 motion-reduce:transform-none"
                  >
                    {registerLoading && (
                      <Loader2
                        className="h-4 w-4 animate-spin"
                        aria-hidden="true"
                      />
                    )}
                    <span>
                      {registerLoading
                        ? t.auth.creatingAccountButton
                        : t.auth.createAccountButton}
                    </span>
                  </button>
                </form>
                </div>

                <div className="pt-5">
                <div className="mb-5 flex items-center gap-3" aria-hidden="true">
                  <div className="h-px flex-1 bg-[#DCE4E2]" />
                  <span className="text-xs font-medium text-[#52636A]/75">
                    {t.auth.orShort}
                  </span>
                  <div className="h-px flex-1 bg-[#DCE4E2]" />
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
                    disabled={isRegisterBusy}
                    onCredential={(credential) => {
                      void handleGoogleCredential(credential);
                    }}
                    onError={(message) => setRegisterError(message)}
                  />
                )}
                </div>
              </main>
            </div>
          </div>
          )}
        </div>
      </div>
    </div>
  );
}
