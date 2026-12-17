"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  ClipboardCheck,
  Droplets,
  LogOut,
  MapPin,
  Menu,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const { t } = useLanguage();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = [
    { href: "/admin/dashboard", label: t.nav.analytics, icon: BarChart3 },
    { href: "/admin/manual-review", label: t.nav.manualReview, icon: ClipboardCheck },
    { href: "/admin/wards", label: t.nav.wards, icon: MapPin },
    { href: "/admin/officers", label: t.nav.officers, icon: Users },
  ];

  async function handleLogout() {
    setMobileMenuOpen(false);
    await logout();
    router.push("/login");
  }

  return (
    <div className="min-h-screen bg-[#F6F4EE] text-[#0F382F] lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden border-r border-[#DCD8CD] bg-[#FFFDF8] lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between">
        <div>
          <div className="border-b border-[#DCD8CD] border-t-2 border-t-[#B85338] px-5 py-4">
            <Link
              href="/admin/dashboard"
              className="flex items-center gap-2.5 font-display text-lg font-semibold tracking-tight text-[#0F382F]"
            >
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#DCD8CD] bg-[#F6F4EE] text-[#B85338]">
                <Droplets className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="truncate">{t.meta.brand}</span>
            </Link>
            <div className="mt-2.5 flex items-center justify-between gap-2">
              <Badge variant="terracotta">{t.nav.adminRole}</Badge>
              {user?.name && (
                <span className="truncate text-xs text-[#455F59]">
                  {user.name}
                </span>
              )}
            </div>
          </div>

          <nav aria-label="Admin portal" className="space-y-1 p-4">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                    active
                      ? "bg-[#0F382F] text-white"
                      : "text-[#455F59] hover:bg-[#EEEAE0] hover:text-[#0F382F]"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-[#DCD8CD] p-4">
          <Button
            variant="outline"
            size="sm"
            className="w-full"
            onClick={handleLogout}
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>{t.common.logout}</span>
          </Button>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 border-b border-[#DCD8CD] bg-[#FFFDF8]/95 backdrop-blur-sm">
          <div className="flex items-center justify-between gap-2 px-3 py-3 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-2.5">
              <Link
                href="/admin/dashboard"
                className="flex shrink-0 items-center gap-2 font-display text-base font-semibold text-[#0F382F] lg:hidden"
              >
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#DCD8CD] bg-[#F6F4EE] text-[#B85338]">
                  <Droplets className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="whitespace-nowrap">{t.meta.brand}</span>
              </Link>
              <Badge variant="terracotta" className="hidden sm:inline-flex lg:hidden">
                {t.nav.adminRole}
              </Badge>
              <p className="hidden text-xs font-semibold uppercase tracking-[0.12em] text-[#455F59] lg:block">
                {t.nav.adminSubtitle}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <LanguageSwitcher compact />

              <button
                type="button"
                aria-expanded={mobileMenuOpen}
                aria-controls="admin-mobile-nav"
                aria-label={mobileMenuOpen ? t.common.close : "Menu"}
                onClick={() => setMobileMenuOpen((open) => !open)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#DCD8CD] bg-white text-[#0F382F] transition-colors hover:bg-[#EEEAE0] lg:hidden"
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
              id="admin-mobile-nav"
              aria-label="Admin mobile navigation"
              className="jr-fade-in border-t border-[#DCD8CD] bg-white px-4 py-3 lg:hidden"
            >
              <div className="mx-auto flex max-w-6xl flex-col gap-1.5">
                {user?.name && (
                  <p className="border-b border-[#DCD8CD]/70 pb-2 text-xs text-[#455F59]">
                    <span className="font-semibold text-[#0F382F]">{user.name}</span>
                    {" • "}
                    <span>{t.nav.adminRole}</span>
                  </p>
                )}
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium ${
                        active
                          ? "bg-[#0F382F] text-white"
                          : "text-[#455F59] hover:bg-[#EEEAE0] hover:text-[#0F382F]"
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-1 w-full"
                  onClick={handleLogout}
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span>{t.common.logout}</span>
                </Button>
              </div>
            </nav>
          )}
        </header>

        <main className="mx-auto max-w-6xl p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
