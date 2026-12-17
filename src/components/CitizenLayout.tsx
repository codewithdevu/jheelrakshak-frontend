"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  ClipboardList,
  Droplets,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  PlusCircle,
  User,
  X,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { useNotifications } from "@/components/NotificationProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  type CitizenNavRoute,
  isCitizenDrawerOpenForPath,
  isCitizenNavItemActive,
  readCitizenSidebarCollapsed,
  resolveClosedDrawerPathname,
  subscribeCitizenSidebar,
  writeCitizenSidebarCollapsed,
} from "@/lib/citizenNav";

export function CitizenLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const { t } = useLanguage();
  const { unreadCount } = useNotifications();
  const sidebarCollapsed = useSyncExternalStore(
    subscribeCitizenSidebar,
    () => readCitizenSidebarCollapsed(),
    () => false
  );
  const [openDrawerPathname, setOpenDrawerPathname] = useState<string | null>(
    null
  );
  const mobileMenuOpen = isCitizenDrawerOpenForPath(
    openDrawerPathname,
    pathname
  );
  const drawerRef = useRef<HTMLDialogElement | null>(null);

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
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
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

  function toggleSidebar() {
    writeCitizenSidebarCollapsed(!sidebarCollapsed);
  }

  function closeMobileDrawer() {
    setOpenDrawerPathname((prev) => resolveClosedDrawerPathname(prev));
  }

  function handleDialogClose() {
    const isStillOpen = Boolean(drawerRef.current?.open);
    setOpenDrawerPathname((prev) =>
      resolveClosedDrawerPathname(prev, isStillOpen)
    );
  }

  function toggleMobileDrawer() {
    setOpenDrawerPathname((prev) => (prev === pathname ? null : pathname));
  }

  async function handleLogout() {
    closeMobileDrawer();
    await logout();
    router.push("/login");
  }

  const navLinks: Array<{
    href: CitizenNavRoute;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
  }> = [
    {
      href: "/citizen/dashboard",
      label: t.nav.dashboard,
      icon: LayoutDashboard,
    },
    {
      href: "/citizen/complaints",
      label: t.nav.myComplaints,
      icon: ClipboardList,
    },
    {
      href: "/citizen/notifications",
      label: t.nav.notifications,
      icon: Bell,
      badge: unreadCount,
    },
    {
      href: "/map",
      label: t.nav.publicMap,
      icon: MapPin,
    },
  ];

  const reportActive = isCitizenNavItemActive("/citizen/report", pathname);

  const notificationsAriaLabel =
    unreadCount > 0
      ? `${t.nav.notifications} (${unreadCount})`
      : t.nav.notifications;

  return (
    <div className="min-h-screen overflow-x-clip bg-[#F6F4EE] text-[#0F382F]">
      {/* Compact top header */}
      <header className="sticky top-0 z-30 border-b border-[#DCD8CD] bg-[#FFFDF8]/95 backdrop-blur-sm">
        <div className="flex h-[60px] items-center justify-between gap-2 px-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
            <Link
              href="/citizen/dashboard"
              className="flex min-w-0 items-center gap-2 font-display text-[15px] font-semibold tracking-tight text-[#0F382F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E6F64] sm:text-lg"
            >
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#DCD8CD] bg-[#F6F4EE] text-[#1E6F64]">
                <Droplets className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="truncate whitespace-nowrap">{t.meta.brand}</span>
            </Link>
            <Badge
              variant="gold"
              className="shrink-0 whitespace-nowrap px-2 py-0.5 text-[10px] sm:px-2.5 sm:text-xs"
            >
              {t.nav.citizenRole}
            </Badge>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            <Link
              href="/citizen/notifications"
              aria-label={notificationsAriaLabel}
              title={notificationsAriaLabel}
              className="relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#DCD8CD] bg-white text-[#0F382F] transition-colors hover:bg-[#EEEAE0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E6F64]"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 rounded-full bg-[#B85338] px-1.5 py-0.5 text-[9px] font-bold leading-none text-white tabular-nums">
                  {unreadCount}
                </span>
              )}
            </Link>

            <div className="hidden sm:block">
              <LanguageSwitcher compact />
            </div>

            {user?.name && (
              <div
                title={user.name}
                className="hidden items-center gap-1.5 rounded-full border border-[#DCD8CD] bg-[#F6F4EE] px-2.5 py-1 text-xs font-medium text-[#0F382F] md:inline-flex"
              >
                <User className="h-3.5 w-3.5 shrink-0 text-[#1E6F64]" aria-hidden="true" />
                <span className="max-w-[140px] truncate">{user.name}</span>
              </div>
            )}

            <button
              type="button"
              aria-expanded={mobileMenuOpen}
              aria-controls="citizen-mobile-drawer"
              aria-label={mobileMenuOpen ? t.nav.closeMenu : t.nav.openMenu}
              onClick={toggleMobileDrawer}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#DCD8CD] bg-white text-[#0F382F] transition-colors hover:bg-[#EEEAE0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E6F64] lg:hidden"
            >
              {mobileMenuOpen ? (
                <X className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Menu className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </header>

      <div className="lg:flex lg:min-h-[calc(100vh-61px)]">
        {/* Desktop collapsible left sidebar */}
        <aside
          aria-label={t.nav.citizenPortal}
          className={`hidden border-r border-[#DCD8CD] bg-[#FFFDF8] transition-[width] duration-200 ease-out motion-reduce:transition-none lg:sticky lg:top-[61px] lg:flex lg:h-[calc(100vh-61px)] lg:shrink-0 lg:flex-col lg:justify-between ${
            sidebarCollapsed ? "lg:w-[4.5rem]" : "lg:w-64"
          }`}
        >
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="flex items-center justify-between border-b border-[#DCD8CD]/80 px-3 py-2.5">
              {!sidebarCollapsed && (
                <span className="truncate pl-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#455F59]">
                  {t.nav.citizenPortal}
                </span>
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
                className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#DCD8CD] bg-[#F6F4EE] text-[#0F382F] transition-colors hover:bg-[#EEEAE0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E6F64] ${
                  sidebarCollapsed ? "mx-auto" : ""
                }`}
              >
                {sidebarCollapsed ? (
                  <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>

            <div className="p-3 pb-2">
              <Link
                href="/citizen/report"
                aria-current={reportActive ? "page" : undefined}
                aria-label={sidebarCollapsed ? t.nav.reportIssue : undefined}
                title={sidebarCollapsed ? t.nav.reportIssue : undefined}
                className={`flex items-center justify-center gap-2 rounded-xl bg-[#B85338] font-semibold text-white shadow-xs transition-colors hover:bg-[#9E452E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E6F64] focus-visible:ring-offset-2 ${
                  sidebarCollapsed ? "mx-auto h-11 w-11 p-0" : "w-full px-3.5 py-2.5 text-sm"
                } ${
                  reportActive
                    ? "bg-[#9E452E] ring-2 ring-[#B38734] ring-offset-2 ring-offset-[#FFFDF8]"
                    : ""
                }`}
              >
                <PlusCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                {!sidebarCollapsed && (
                  <span className="truncate">{t.nav.reportIssue}</span>
                )}
              </Link>
            </div>

            <nav
              aria-label={t.nav.citizenPortal}
              className="flex-1 space-y-1.5 overflow-y-auto px-3 py-2"
            >
              {navLinks.map((item) => {
                const Icon = item.icon;
                const active = isCitizenNavItemActive(item.href, pathname);
                const hasBadge = typeof item.badge === "number" && item.badge > 0;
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
                    title={sidebarCollapsed ? itemAriaLabel || item.label : undefined}
                    className={`relative flex items-center rounded-xl text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E6F64] ${
                      sidebarCollapsed
                        ? "mx-auto h-11 w-11 justify-center p-0"
                        : "justify-between gap-2 px-3 py-2.5"
                    } ${
                      active
                        ? "bg-[#0F382F] text-white shadow-xs"
                        : "text-[#455F59] hover:bg-[#EEEAE0] hover:text-[#0F382F]"
                    } ${
                      active && sidebarCollapsed ? "ring-2 ring-[#B38734]" : ""
                    }`}
                  >
                    {active && !sidebarCollapsed && (
                      <span
                        aria-hidden="true"
                        className="absolute bottom-2 left-0 top-2 w-1 rounded-r-full bg-[#B38734]"
                      />
                    )}
                    <span
                      className={`flex min-w-0 items-center ${
                        sidebarCollapsed ? "" : "gap-2.5 pl-1"
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      {!sidebarCollapsed && (
                        <span className="truncate">{item.label}</span>
                      )}
                    </span>
                    {hasBadge && !sidebarCollapsed && (
                      <span className="rounded-full bg-[#B85338] px-2 py-0.5 text-[11px] font-semibold leading-none text-white tabular-nums">
                        {item.badge}
                      </span>
                    )}
                    {hasBadge && sidebarCollapsed && (
                      <span className="absolute -right-1 -top-1 rounded-full bg-[#B85338] px-1.5 py-0.5 text-[9px] font-bold leading-none text-white tabular-nums">
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="mt-auto border-t border-[#DCD8CD] p-3">
            <Button
              variant="outline"
              size="sm"
              onClick={handleLogout}
              aria-label={t.common.logout}
              title={
                user?.name
                  ? `${t.common.logout} (${user.name})`
                  : t.common.logout
              }
              className={
                sidebarCollapsed
                  ? "mx-auto h-11 w-11 p-0"
                  : "h-10 w-full justify-center"
              }
            >
              <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
              {!sidebarCollapsed && <span>{t.common.logout}</span>}
            </Button>
          </div>
        </aside>

        {/* Mobile slide-in drawer with backdrop overlay */}
        <dialog
          ref={drawerRef}
          id="citizen-mobile-drawer"
          aria-label={t.nav.citizenPortal}
          onCancel={(event) => {
            if (event.cancelable) {
              event.preventDefault();
            }
            closeMobileDrawer();
          }}
          onClose={handleDialogClose}
          onClick={(event) => {
            if (event.target === drawerRef.current) {
              closeMobileDrawer();
            }
          }}
          className="jr-drawer lg:hidden"
        >
          <div className="jr-drawer-sheet flex h-dvh w-[min(20rem,85vw)] max-w-full flex-col justify-between overflow-x-hidden overflow-y-auto border-r border-[#DCD8CD] bg-[#FFFDF8] text-[#0F382F] shadow-xl">
            <div className="flex flex-col">
              <div className="flex items-center justify-between gap-2 border-b border-[#DCD8CD] px-4 py-3.5">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#DCD8CD] bg-[#F6F4EE] text-[#1E6F64]">
                    <Droplets className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-display text-base font-semibold leading-tight text-[#0F382F]">
                      {t.meta.brand}
                    </p>
                    <p className="truncate text-[11px] font-medium text-[#455F59]">
                      {t.nav.citizenPortal}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  autoFocus
                  onClick={closeMobileDrawer}
                  aria-label={t.nav.closeMenu}
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#DCD8CD] bg-white text-[#0F382F] transition-colors hover:bg-[#EEEAE0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E6F64]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {user?.name && (
                <div className="flex items-center justify-between gap-2 border-b border-[#DCD8CD]/70 bg-[#F6F4EE]/70 px-4 py-2.5">
                  <span className="flex min-w-0 items-center gap-2 text-xs font-semibold text-[#0F382F]">
                    <User className="h-3.5 w-3.5 shrink-0 text-[#1E6F64]" aria-hidden="true" />
                    <span className="truncate">{user.name}</span>
                  </span>
                  <Badge variant="gold" className="shrink-0">
                    {t.nav.citizenRole}
                  </Badge>
                </div>
              )}

              <div className="px-4 pt-4">
                <Link
                  href="/citizen/report"
                  aria-current={reportActive ? "page" : undefined}
                  onClick={closeMobileDrawer}
                  className={`flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#B85338] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#9E452E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E6F64] ${
                    reportActive ? "bg-[#9E452E] ring-2 ring-[#B38734]" : ""
                  }`}
                >
                  <PlusCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t.nav.reportIssue}</span>
                </Link>
              </div>

              <nav
                aria-label={t.nav.citizenPortal}
                className="space-y-1.5 px-4 py-4"
              >
                {navLinks.map((item) => {
                  const Icon = item.icon;
                  const active = isCitizenNavItemActive(item.href, pathname);
                  const hasBadge =
                    typeof item.badge === "number" && item.badge > 0;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      onClick={closeMobileDrawer}
                      className={`relative flex min-h-11 items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E6F64] ${
                        active
                          ? "bg-[#0F382F] text-white"
                          : "text-[#455F59] hover:bg-[#EEEAE0] hover:text-[#0F382F]"
                      }`}
                    >
                      {active && (
                        <span
                          aria-hidden="true"
                          className="absolute bottom-2 left-0 top-2 w-1 rounded-r-full bg-[#B38734]"
                        />
                      )}
                      <span className="flex min-w-0 items-center gap-2.5 pl-1">
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {hasBadge && (
                        <span className="rounded-full bg-[#B85338] px-2 py-0.5 text-[11px] font-semibold leading-none text-white tabular-nums">
                          {item.badge}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </nav>
            </div>

            <div className="space-y-3 border-t border-[#DCD8CD] bg-[#FFFDF8] p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#455F59]">
                  {t.meta.languageLabel}
                </span>
                <LanguageSwitcher compact />
              </div>
              <Button
                variant="outline"
                size="default"
                className="min-h-11 w-full justify-center"
                onClick={handleLogout}
              >
                <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t.common.logout}</span>
              </Button>
            </div>
          </div>
        </dialog>

        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
