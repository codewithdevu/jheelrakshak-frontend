"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  ChevronsUpDown,
  ClipboardList,
  Droplets,
  LayoutDashboard,
  LogOut,
  Map,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { useNotifications } from "@/components/NotificationProvider";

const OFFICER_SIDEBAR_STORAGE_KEY = "jr_officer_sidebar_collapsed";
const officerSidebarListeners = new Set<() => void>();

function readOfficerSidebarCollapsed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(OFFICER_SIDEBAR_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function subscribeOfficerSidebar(listener: () => void): () => void {
  officerSidebarListeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === OFFICER_SIDEBAR_STORAGE_KEY || event.key === null) {
      listener();
    }
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
  }
  return () => {
    officerSidebarListeners.delete(listener);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
    }
  };
}

function writeOfficerSidebarCollapsed(collapsed: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      OFFICER_SIDEBAR_STORAGE_KEY,
      collapsed ? "1" : "0"
    );
    officerSidebarListeners.forEach((listener) => listener());
  } catch {
    // Ignore storage errors in restricted environments
  }
}

function getUserInitials(name?: string | null, fallback = "OF"): string {
  if (!name) return fallback;
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return fallback;
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function OfficerLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const { t } = useLanguage();
  const { unreadCount } = useNotifications();
  const sidebarCollapsed = useSyncExternalStore(
    subscribeOfficerSidebar,
    () => readOfficerSidebarCollapsed(),
    () => false
  );
  const [openDrawerPathname, setOpenDrawerPathname] = useState<string | null>(
    null
  );
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const drawerRef = useRef<HTMLDialogElement | null>(null);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);

  const mobileMenuOpen = Boolean(
    openDrawerPathname && pathname && openDrawerPathname === pathname
  );

  useEffect(() => {
    const dialog = drawerRef.current;
    if (!dialog) return;

    if (mobileMenuOpen) {
      if (!dialog.open && typeof dialog.showModal === "function") {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [mobileMenuOpen]);

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return;
    }
    const mq = window.matchMedia("(min-width: 1024px)");
    const onChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        setOpenDrawerPathname(null);
      }
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (!profileMenuOpen) return;
    function onPointerDown(event: MouseEvent) {
      if (
        profileMenuRef.current &&
        !profileMenuRef.current.contains(event.target as Node)
      ) {
        setProfileMenuOpen(false);
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setProfileMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [profileMenuOpen]);

  const navItems = [
    { href: "/officer/dashboard", label: t.nav.dashboard, icon: LayoutDashboard },
    { href: "/officer/complaints", label: t.nav.complaints, icon: ClipboardList },
    { href: "/officer/map", label: t.nav.mapView, icon: Map },
    {
      href: "/officer/notifications",
      label: t.nav.notifications,
      icon: Bell,
      badge: unreadCount,
    },
  ];

  function toggleSidebar() {
    setProfileMenuOpen(false);
    writeOfficerSidebarCollapsed(!sidebarCollapsed);
  }

  function closeMobileDrawer() {
    setOpenDrawerPathname(null);
  }

  function toggleMobileDrawer() {
    setOpenDrawerPathname((prev) => (prev === pathname ? null : pathname));
  }

  async function handleLogout() {
    setProfileMenuOpen(false);
    closeMobileDrawer();
    await logout();
    router.push("/login");
  }

  const isNavActive = (href: string) =>
    pathname === href ||
    (href !== "/officer/dashboard" && Boolean(pathname?.startsWith(href)));

  const userInitials = getUserInitials(user?.name, t.nav.officerInitials);
  const officerName = user?.name?.trim() || t.nav.officerRole;
  const isDashboard = pathname === "/officer/dashboard";
  const headerGreeting = isDashboard
    ? t.citizen.welcomeGreeting.replace("{name}", officerName)
    : null;

  return (
    <div className="min-h-screen overflow-x-clip bg-[#F7F8F3] text-[#123C3A] bg-[radial-gradient(circle_at_10%_10%,rgba(141,221,208,0.18),transparent_40%),radial-gradient(circle_at_88%_14%,rgba(24,124,104,0.08),transparent_38%),radial-gradient(circle_at_70%_92%,rgba(141,221,208,0.14),transparent_44%)] lg:flex">
      {/* Full-height frosted Lakeglass sidebar (sticky top-0, w-[250px]) */}
      <aside
        aria-label={t.nav.officerPortalAria}
        className={`hidden border-r border-[#123C3A]/8 bg-white/75 backdrop-blur-md transition-[width] duration-200 ease-out motion-reduce:transition-none lg:sticky lg:top-0 lg:flex lg:h-screen lg:shrink-0 lg:flex-col lg:justify-between ${
          sidebarCollapsed ? "lg:w-[72px]" : "lg:w-[250px]"
        }`}
      >
        <div className="flex min-h-0 flex-1 flex-col">
          {/* Sidebar top row aligned horizontally with top header bar (h-[64px]) */}
          <div
            className={`flex h-[64px] shrink-0 items-center ${
              sidebarCollapsed
                ? "justify-center px-2"
                : "justify-between gap-1.5 px-3"
            }`}
          >
            {!sidebarCollapsed && (
              <Link
                href="/officer/dashboard"
                className="flex min-w-0 items-center gap-2 font-sans text-[15px] font-semibold tracking-tight text-[#123C3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]"
              >
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#8DDDD0]/25 text-[#123C3A]">
                  <Droplets
                    className="h-[18px] w-[18px] shrink-0"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </span>
                <span className="whitespace-nowrap">{t.meta.brand}</span>
              </Link>
            )}

            <button
              type="button"
              onClick={toggleSidebar}
              aria-expanded={!sidebarCollapsed}
              aria-label={
                sidebarCollapsed ? t.nav.expandSidebar : t.nav.collapseSidebar
              }
              title={
                sidebarCollapsed ? t.nav.expandSidebar : t.nav.collapseSidebar
              }
              className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-[#52636A] transition-colors hover:bg-[#123C3A]/5 hover:text-[#123C3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen
                  className="h-[18px] w-[18px] shrink-0"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              ) : (
                <PanelLeftClose
                  className="h-[18px] w-[18px] shrink-0"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              )}
            </button>
          </div>

          <nav
            aria-label={t.nav.officerPortalAria}
            className="flex-1 overflow-y-auto px-3 py-4"
          >
            <div className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = isNavActive(item.href);
                const hasBadge =
                  typeof item.badge === "number" && item.badge > 0;
                const itemAriaLabel = sidebarCollapsed
                  ? hasBadge
                    ? `${item.label} (${item.badge})`
                    : item.label
                  : undefined;

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    aria-label={itemAriaLabel}
                    title={
                      sidebarCollapsed ? itemAriaLabel || item.label : undefined
                    }
                    className={`relative flex items-center rounded-full text-sm transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68] ${
                      sidebarCollapsed
                        ? "mx-auto h-10 w-10 justify-center p-0"
                        : "h-10 justify-between gap-2 px-3.5"
                    } ${
                      active
                        ? "bg-[#123C3A] font-medium text-white shadow-[0_8px_18px_-10px_rgba(18,60,58,0.55)]"
                        : "font-normal text-[#52636A] hover:bg-white/60 hover:text-[#123C3A]"
                    }`}
                  >
                    <span
                      className={`flex min-w-0 items-center ${
                        sidebarCollapsed ? "" : "gap-2.5"
                      }`}
                    >
                      <Icon
                        className="h-[18px] w-[18px] shrink-0"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      {!sidebarCollapsed && (
                        <span className="truncate">{item.label}</span>
                      )}
                    </span>
                    {hasBadge && !sidebarCollapsed && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold leading-none tabular-nums ${
                          active
                            ? "bg-white/20 text-white"
                            : "bg-[#187C68] text-white"
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                    {hasBadge && sidebarCollapsed && (
                      <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#187C68] px-1 text-[9px] font-semibold leading-none text-white tabular-nums ring-2 ring-white">
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </nav>
        </div>

        {/* Bottom pinned Officer profile chip + upward Language/Logout menu */}
        <div
          ref={profileMenuRef}
          className="relative mt-auto border-t border-[#123C3A]/8 p-3"
        >
          {profileMenuOpen && (
            <div
              role="menu"
              className={`absolute bottom-[calc(100%+8px)] z-40 rounded-2xl border border-[#123C3A]/10 bg-white/95 p-3 shadow-[0_18px_40px_-16px_rgba(18,60,58,0.28)] backdrop-blur-md ${
                sidebarCollapsed ? "left-3 w-56" : "left-3 right-3"
              }`}
            >
              <div className="mb-2.5 flex items-center justify-between gap-2 border-b border-[#123C3A]/8 pb-2.5">
                <span className="text-xs font-medium text-[#52636A]">
                  {t.meta.languageLabel}
                </span>
                <LanguageSwitcher
                  compact
                  pill
                  className="border-[#123C3A]/10 bg-[#F7F8F3] shadow-none"
                />
              </div>
              <button
                type="button"
                role="menuitem"
                onClick={handleLogout}
                className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[#52636A] transition-colors hover:bg-[#F7F8F3] hover:text-[#123C3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]"
              >
                <LogOut
                  className="h-[18px] w-[18px] shrink-0"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>{t.common.logout}</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setProfileMenuOpen((prev) => !prev)}
            aria-expanded={profileMenuOpen}
            aria-haspopup="menu"
            title={officerName}
            className={`flex w-full cursor-pointer items-center rounded-2xl transition-colors hover:bg-white/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68] ${
              sidebarCollapsed ? "justify-center p-1" : "gap-2.5 p-2 text-left"
            }`}
          >
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#8DDDD0]/30 text-xs font-semibold text-[#123C3A] ring-1 ring-white">
              {userInitials}
            </span>
            {!sidebarCollapsed && (
              <>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-[#123C3A]">
                    {officerName}
                  </p>
                  {user?.email && (
                    <p className="truncate text-[11px] text-[#52636A]">
                      {user.email}
                    </p>
                  )}
                </div>
                <ChevronsUpDown
                  className="h-[18px] w-[18px] shrink-0 text-[#52636A]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </>
            )}
          </button>
        </div>
      </aside>

      {/* Right column: seamless minimal top header + main canvas */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 h-[64px] shrink-0 border-b border-[#123C3A]/8 bg-[#F7F8F3]/85 backdrop-blur-md lg:static lg:bg-transparent lg:backdrop-blur-none">
          <div className="flex h-full items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-2">
              <div className="flex min-w-0 items-center gap-2 lg:hidden">
                <Link
                  href="/officer/dashboard"
                  className="flex min-w-0 items-center gap-2 font-sans text-[15px] font-semibold tracking-tight text-[#123C3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]"
                >
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#8DDDD0]/25 text-[#123C3A]">
                    <Droplets
                      className="h-[18px] w-[18px] shrink-0"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </span>
                  <span className="truncate whitespace-nowrap">
                    {t.meta.brand}
                  </span>
                </Link>
              </div>

              {headerGreeting && (
                <p className="hidden truncate font-sans text-lg font-semibold tracking-tight text-[#123C3A] lg:block xl:text-xl">
                  {headerGreeting}
                </p>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <span className="inline-flex h-7 shrink-0 items-center whitespace-nowrap rounded-full border border-[#187C68]/20 bg-[#8DDDD0]/20 px-2.5 text-[11px] font-semibold text-[#123C3A]">
                {t.nav.officerRole}
              </span>

              <button
                type="button"
                aria-expanded={mobileMenuOpen}
                aria-controls="officer-mobile-drawer"
                aria-label={mobileMenuOpen ? t.nav.closeMenu : t.nav.openMenu}
                onClick={toggleMobileDrawer}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-[#123C3A] transition-colors hover:bg-[#123C3A]/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68] lg:hidden"
              >
                {mobileMenuOpen ? (
                  <X
                    className="h-[18px] w-[18px] shrink-0"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                ) : (
                  <Menu
                    className="h-[18px] w-[18px] shrink-0"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                )}
              </button>
            </div>
          </div>
        </header>

        <main
          className={`min-w-0 flex-1 ${
            isNavActive("/officer/map")
              ? "w-full px-3 pb-3 pt-2.5 sm:px-5 sm:pb-4 sm:pt-3"
              : "mx-auto w-full max-w-[1280px] px-4 pb-6 pt-4 sm:px-6 sm:pb-8 lg:px-8"
          }`}
        >
          {children}
        </main>
      </div>

      {/* Mobile slide-in frosted drawer */}
      <dialog
        ref={drawerRef}
        id="officer-mobile-drawer"
        aria-label={t.nav.officerMobileNavAria}
        onCancel={(event) => {
          if (event.cancelable) {
            event.preventDefault();
          }
          closeMobileDrawer();
        }}
        onClose={() => {
          if (!drawerRef.current?.open) {
            setOpenDrawerPathname(null);
          }
        }}
        onClick={(event) => {
          if (event.target === drawerRef.current) {
            closeMobileDrawer();
          }
        }}
        className="jr-drawer lg:hidden"
      >
        <div className="jr-drawer-sheet flex h-dvh w-[min(20rem,85vw)] max-w-full flex-col justify-between overflow-x-hidden overflow-y-auto border-r border-[#123C3A]/10 bg-[#F7F8F3] text-[#123C3A] shadow-xl">
          <div className="flex flex-col">
            <div className="flex h-[64px] items-center justify-between gap-2 border-b border-[#123C3A]/8 bg-white/80 px-4">
              <div className="flex min-w-0 items-center gap-2">
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#8DDDD0]/25 text-[#123C3A]">
                  <Droplets
                    className="h-[18px] w-[18px] shrink-0"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </span>
                <span className="truncate font-sans text-[15px] font-semibold leading-tight text-[#123C3A]">
                  {t.meta.brand}
                </span>
                <span className="inline-flex h-5 shrink-0 items-center whitespace-nowrap rounded-full border border-[#187C68]/20 bg-[#8DDDD0]/20 px-2 text-[10px] font-semibold text-[#123C3A]">
                  {t.nav.officerRole}
                </span>
              </div>
              <button
                type="button"
                autoFocus
                onClick={closeMobileDrawer}
                aria-label={t.nav.closeMenu}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-[#52636A] transition-colors hover:bg-[#123C3A]/5 hover:text-[#123C3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]"
              >
                <X
                  className="h-[18px] w-[18px] shrink-0"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </button>
            </div>

            <nav aria-label={t.nav.officerMobileNavAria} className="px-4 py-4">
              <div className="space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = isNavActive(item.href);
                  const hasBadge =
                    typeof item.badge === "number" && item.badge > 0;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      onClick={closeMobileDrawer}
                      className={`flex items-center justify-between gap-2 rounded-full px-3.5 py-2.5 text-sm transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68] ${
                        active
                          ? "bg-[#123C3A] font-medium text-white shadow-[0_8px_18px_-10px_rgba(18,60,58,0.55)]"
                          : "text-[#52636A] hover:bg-white/60 hover:text-[#123C3A]"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <Icon
                          className="h-[18px] w-[18px] shrink-0"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {hasBadge && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold leading-none tabular-nums ${
                            active
                              ? "bg-white/20 text-white"
                              : "bg-[#187C68] text-white"
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </nav>
          </div>

          <div className="space-y-3 border-t border-[#123C3A]/8 bg-white/80 p-4">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#8DDDD0]/30 text-xs font-semibold text-[#123C3A]">
                {userInitials}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-[#123C3A]">
                  {officerName}
                </p>
                {user?.email && (
                  <p className="truncate text-[11px] text-[#52636A]">
                    {user.email}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#52636A]">
                {t.meta.languageLabel}
              </span>
              <LanguageSwitcher
                compact
                pill
                className="border-[#123C3A]/10 bg-[#F7F8F3] shadow-none"
              />
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[#52636A] transition-colors hover:bg-[#F7F8F3] hover:text-[#123C3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#187C68]"
            >
              <LogOut
                className="h-[18px] w-[18px] shrink-0"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>{t.common.logout}</span>
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
