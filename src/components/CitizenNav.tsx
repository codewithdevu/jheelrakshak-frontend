"use client";

import { useState } from "react";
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
  PlusCircle,
  X,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { useNotifications } from "@/components/NotificationProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export function CitizenNav() {
  const pathname = usePathname();
  const router = useRouter();
  const { t } = useLanguage();
  const { user, logout } = useAuth();
  const { unreadCount } = useNotifications();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  async function handleLogout() {
    setMobileMenuOpen(false);
    await logout();
    router.push("/login");
  }

  const navLinks = [
    {
      href: "/citizen/dashboard",
      label: t.nav.dashboard,
      icon: LayoutDashboard,
      active: pathname === "/citizen/dashboard",
    },
    {
      href: "/citizen/complaints",
      label: t.nav.myComplaints,
      icon: ClipboardList,
      active: pathname.startsWith("/citizen/complaints"),
    },
    {
      href: "/citizen/notifications",
      label: t.nav.notifications,
      icon: Bell,
      active: pathname === "/citizen/notifications",
      badge: unreadCount,
    },
    {
      href: "/map",
      label: t.nav.publicMap,
      icon: MapPin,
      active: pathname === "/map",
    },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-[#DCD8CD] bg-[#F6F4EE]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-3 sm:px-6">
        <div className="flex min-w-0 shrink-0 items-center gap-2">
          <Link
            href="/citizen/dashboard"
            className="flex shrink-0 items-center gap-2 font-display text-lg font-semibold tracking-tight text-[#0F382F]"
          >
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#DCD8CD] bg-white text-[#1E6F64]">
              <Droplets className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="whitespace-nowrap">{t.meta.brand}</span>
          </Link>
          <Badge variant="gold" className="hidden whitespace-nowrap xl:inline-flex">
            {t.nav.citizenRole}
          </Badge>
        </div>

        {/* Desktop navigation */}
        <nav aria-label="Citizen portal" className="hidden items-center gap-1 xl:flex">
          {navLinks.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-2 text-xs font-medium transition-colors xl:px-3 xl:text-sm ${
                  item.active
                    ? "bg-[#0F382F] text-white"
                    : "text-[#4B615A] hover:bg-[#EEEAE0] hover:text-[#0F382F]"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
                {typeof item.badge === "number" && item.badge > 0 && (
                  <span className="rounded-full bg-[#B85338] px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white tabular-nums">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}

          <Link href="/citizen/report" className="ml-1 shrink-0">
            <Button
              variant={pathname === "/citizen/report" ? "secondary" : "terracotta"}
              size="sm"
              className="whitespace-nowrap"
            >
              <PlusCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.nav.reportIssue}</span>
            </Button>
          </Link>

          <div className="mx-1 shrink-0 border-l border-[#DCD8CD] pl-2">
            <LanguageSwitcher compact />
          </div>

          <Button
            variant="ghost"
            size="sm"
            className="shrink-0 whitespace-nowrap"
            onClick={handleLogout}
            aria-label={t.common.logout}
            title={user?.name ? `${t.common.logout} (${user.name})` : t.common.logout}
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t.common.logout}</span>
          </Button>
        </nav>

        {/* Compact mobile & tablet bar safe down to 320px */}
        <div className="flex shrink-0 items-center gap-1.5 xl:hidden">
          <Link
            href="/citizen/notifications"
            aria-label={t.nav.notifications}
            className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#DCD8CD] bg-white text-[#0F382F] transition-colors hover:bg-[#EEEAE0]"
          >
            <Bell className="h-4 w-4" aria-hidden="true" />
            {unreadCount > 0 && (
              <span className="absolute -right-1 -top-1 rounded-full bg-[#B85338] px-1.5 py-0.5 text-[9px] font-bold leading-none text-white tabular-nums">
                {unreadCount}
              </span>
            )}
          </Link>
          <LanguageSwitcher compact />
          <button
            type="button"
            aria-expanded={mobileMenuOpen}
            aria-controls="citizen-mobile-nav"
            aria-label={mobileMenuOpen ? t.common.close : "Menu"}
            onClick={() => setMobileMenuOpen((open) => !open)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#DCD8CD] bg-white text-[#0F382F] transition-colors hover:bg-[#EEEAE0]"
          >
            {mobileMenuOpen ? (
              <X className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Menu className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav
          id="citizen-mobile-nav"
          aria-label="Citizen mobile navigation"
          className="jr-fade-in border-t border-[#DCD8CD] bg-white px-4 py-3 xl:hidden"
        >
          <div className="mx-auto flex max-w-6xl flex-col gap-1.5">
            {user?.name && (
              <p className="border-b border-[#DCD8CD]/70 pb-2 text-xs text-[#4B615A]">
                <span className="font-semibold text-[#0F382F]">{user.name}</span>
                {user.email ? ` • ${user.email}` : ""}
              </p>
            )}
            {navLinks.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium ${
                    item.active
                      ? "bg-[#0F382F] text-white"
                      : "text-[#0F382F] hover:bg-[#F6F4EE]"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </span>
                  {typeof item.badge === "number" && item.badge > 0 && (
                    <span className="rounded-full bg-[#B85338] px-2 py-0.5 text-[11px] font-semibold text-white tabular-nums">
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
            <Link
              href="/citizen/report"
              onClick={() => setMobileMenuOpen(false)}
              className="pt-1"
            >
              <Button variant="terracotta" size="default" className="w-full">
                <PlusCircle className="h-4 w-4" aria-hidden="true" />
                {t.nav.reportIssue}
              </Button>
            </Link>
            <Button
              variant="outline"
              size="default"
              className="mt-1 w-full justify-center"
              onClick={handleLogout}
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              {t.common.logout}
            </Button>
          </div>
        </nav>
      )}
    </header>
  );
}
