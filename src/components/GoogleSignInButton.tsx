"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

const GIS_SCRIPT_SRC = "https://accounts.google.com/gsi/client";
const GIS_SCRIPT_ID = "jr-google-identity-script";

interface GoogleCredentialResponse {
  credential?: string;
}

interface GoogleAccountsId {
  initialize: (config: {
    client_id: string;
    callback: (response: GoogleCredentialResponse) => void;
    auto_select?: boolean;
    cancel_on_tap_outside?: boolean;
  }) => void;
  renderButton: (
    parent: HTMLElement,
    options: {
      type?: "standard" | "icon";
      theme?: "outline" | "filled_blue" | "filled_black";
      size?: "large" | "medium" | "small";
      text?: "signin_with" | "signup_with" | "continue_with" | "signin";
      shape?: "rectangular" | "pill" | "circle" | "square";
      logo_alignment?: "left" | "center";
      width?: number;
      locale?: string;
    }
  ) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: GoogleAccountsId;
      };
    };
  }
}

let gisLoadPromise: Promise<void> | null = null;

function loadGoogleIdentityScript(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Browser environment required"));
  }
  if (window.google?.accounts?.id) {
    return Promise.resolve();
  }
  if (gisLoadPromise) {
    return gisLoadPromise;
  }

  gisLoadPromise = new Promise<void>((resolve, reject) => {
    const existing = document.getElementById(
      GIS_SCRIPT_ID
    ) as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener(
        "error",
        () => {
          gisLoadPromise = null;
          reject(new Error("Failed to load Google Sign-In script"));
        },
        { once: true }
      );
      return;
    }

    const script = document.createElement("script");
    script.id = GIS_SCRIPT_ID;
    script.src = GIS_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.addEventListener("load", () => resolve(), { once: true });
    script.addEventListener(
      "error",
      () => {
        gisLoadPromise = null;
        reject(new Error("Failed to load Google Sign-In script"));
      },
      { once: true }
    );
    document.head.appendChild(script);
  });

  return gisLoadPromise;
}

export interface GoogleSignInButtonProps {
  onCredential: (credential: string) => void;
  onError?: (message: string) => void;
  disabled?: boolean;
}

export function GoogleSignInButton({
  onCredential,
  onError,
  disabled = false,
}: GoogleSignInButtonProps) {
  const { locale, t } = useLanguage();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const onCredentialRef = useRef(onCredential);
  const onErrorRef = useRef(onError);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  const clientId = (process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "").trim();

  useEffect(() => {
    onCredentialRef.current = onCredential;
    onErrorRef.current = onError;
  }, [onCredential, onError]);

  useEffect(() => {
    if (!clientId) return;

    let cancelled = false;

    const init = async () => {
      try {
        await loadGoogleIdentityScript();
        if (cancelled) return;

        const googleId = window.google?.accounts?.id;
        const container = containerRef.current;
        if (!googleId || !container) {
          setStatus("error");
          onErrorRef.current?.(t.auth.googleLoadError);
          return;
        }

        googleId.initialize({
          client_id: clientId,
          auto_select: false,
          cancel_on_tap_outside: true,
          callback: (response) => {
            if (response?.credential) {
              onCredentialRef.current(response.credential);
            } else {
              onErrorRef.current?.(t.auth.googleFailedFallback);
            }
          },
        });

        container.innerHTML = "";
        const availableWidth = Math.floor(container.getBoundingClientRect().width);
        const buttonWidth =
          availableWidth > 0 ? Math.min(400, Math.max(220, availableWidth)) : 320;

        googleId.renderButton(container, {
          type: "standard",
          theme: "outline",
          size: "large",
          text: "continue_with",
          shape: "pill",
          logo_alignment: "center",
          width: buttonWidth,
          locale: locale === "hi" ? "hi" : "en",
        });

        setStatus("ready");
      } catch {
        if (cancelled) return;
        setStatus("error");
        onErrorRef.current?.(t.auth.googleLoadError);
      }
    };

    void init();
    return () => {
      cancelled = true;
    };
  }, [clientId, locale, t.auth.googleFailedFallback, t.auth.googleLoadError]);

  if (!clientId) {
    return (
      <div
        role="note"
        className="rounded-full border border-dashed border-[#CFD8D6] bg-[#F7F8F3]/70 px-4 py-2.5 text-center text-xs text-[#52636A]"
      >
        {t.auth.googleNotConfigured}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div
        className={`relative flex min-h-[44px] w-full items-center justify-center ${
          disabled ? "pointer-events-none opacity-60" : ""
        }`}
        aria-busy={status === "loading" || disabled}
      >
        <div
          ref={containerRef}
          className="flex w-full justify-center overflow-hidden"
        />
        {status === "loading" && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center gap-2 rounded-full border border-[#CFD8D6] bg-white text-xs font-medium text-[#52636A]">
            <Loader2
              className="h-3.5 w-3.5 animate-spin text-[#187C68]"
              aria-hidden="true"
            />
            <span>{t.auth.googleLoading}</span>
          </div>
        )}
      </div>
      {status === "error" && (
        <p className="text-center text-xs text-[#B42318]">
          {t.auth.googleLoadError}
        </p>
      )}
    </div>
  );
}
