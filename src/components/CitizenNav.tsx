"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, Droplets, LogOut, PlusCircle, LayoutDashboard } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useNotifications } from "@/components/NotificationProvider";
import { Button } from "@/components/ui/button";

export function CitizenNav() {
  const pathname = usePathname();
  const router = useRouter();
  const { logout } = useAuth();
  const { unreadCount } = useNotifications();

  async function handleLogout() {
    await logout();
    router.push("/login");
  }

  return (
    <header className="border-b border-[#D5E0D9] bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        <Link
          href="/citizen/dashboard"
          className="flex items-center gap-2 font-bold text-lg text-[#123D32]"
        >
          <Droplets className="h-5 w-5 text-[#237C70]" />
          <span>JheelRakshak</span>
        </Link>

        <nav className="flex items-center gap-2 sm:gap-3">
          <Link href="/citizen/dashboard">
            <Button
              variant={pathname === "/citizen/dashboard" ? "default" : "ghost"}
              size="sm"
            >
              <LayoutDashboard className="h-4 w-4" />
              <span className="hidden sm:inline">Dashboard</span>
            </Button>
          </Link>
          <Link href="/citizen/notifications">
            <Button
              variant={
                pathname === "/citizen/notifications" ? "default" : "ghost"
              }
              size="sm"
              className="relative"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              <span className="hidden sm:inline">Notifications</span>
              {unreadCount > 0 && (
                <span className="rounded-full bg-[#237C70] px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white">
                  {unreadCount}
                </span>
              )}
            </Button>
          </Link>
          <Link href="/citizen/report">
            <Button
              variant={pathname === "/citizen/report" ? "secondary" : "outline"}
              size="sm"
            >
              <PlusCircle className="h-4 w-4" />
              <span>Report Issue</span>
            </Button>
          </Link>
          <Button variant="ghost" size="sm" onClick={handleLogout}>
            <LogOut className="h-4 w-4" />
            <span className="hidden sm:inline">Logout</span>
          </Button>
        </nav>
      </div>
    </header>
  );
}
