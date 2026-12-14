"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  ClipboardList,
  Droplets,
  LayoutDashboard,
  LogOut,
  Map,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { notificationsApi } from "@/lib/api";
import { getSocket } from "@/lib/socket";
import { Button } from "@/components/ui/button";

const NAV_ITEMS = [
  { href: "/officer/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/officer/complaints", label: "Complaints", icon: ClipboardList },
  { href: "/officer/map", label: "Map View", icon: Map },
  { href: "/officer/notifications", label: "Notifications", icon: Bell },
];

export function OfficerLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { logout } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    let active = true;

    const syncUnread = () => {
      notificationsApi
        .list(1, 1)
        .then((res) => {
          if (active) setUnreadCount(res.data.unreadCount);
        })
        .catch(() => {});
    };

    syncUnread();

    const socket = getSocket();
    const handleNewAssignment = () => {
      setUnreadCount((c) => c + 1);
    };
    socket.on("connect", syncUnread);
    socket.on("complaint.assigned", handleNewAssignment);

    return () => {
      active = false;
      socket.off("connect", syncUnread);
      socket.off("complaint.assigned", handleNewAssignment);
    };
  }, []);

  async function handleLogout() {
    await logout();
    router.push("/login");
  }

  return (
    <div className="min-h-screen bg-[#F4F5EF] text-[#123D32] lg:flex">
      <aside className="border-b border-[#D5E0D9] bg-white lg:w-64 lg:shrink-0 lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between px-5 py-4 lg:border-b lg:border-[#D5E0D9]">
          <Link
            href="/officer/dashboard"
            className="flex items-center gap-2 font-bold text-lg text-[#123D32]"
          >
            <Droplets className="h-5 w-5 text-[#237C70]" />
            <span>JheelRakshak</span>
          </Link>
          <span className="rounded-full bg-[#DCEBE3] px-2 py-0.5 text-[10px] font-semibold uppercase text-[#123D32]">
            Officer
          </span>
        </div>

        <nav className="flex gap-1 overflow-x-auto px-3 py-2 lg:flex-col lg:p-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href ||
              (item.href !== "/officer/dashboard" &&
                pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center justify-between gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? "bg-[#123D32] text-white"
                    : "text-[#123D32] hover:bg-[#DCEBE3]/60"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4" />
                  {item.label}
                </span>
                {item.href === "/officer/notifications" && unreadCount > 0 && (
                  <span className="rounded-full bg-[#237C70] px-2 py-0.5 text-xs font-semibold text-white">
                    {unreadCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="hidden p-4 lg:block">
          <Button
            variant="outline"
            size="sm"
            className="w-full"
            onClick={handleLogout}
          >
            <LogOut className="h-4 w-4" />
            Logout
          </Button>
        </div>
      </aside>

      <div className="flex-1">
        <header className="flex items-center justify-between border-b border-[#D5E0D9] bg-white px-4 py-3 lg:px-8">
          <p className="text-xs font-medium uppercase tracking-wider text-[#4A635C]">
            Municipal Operations Portal
          </p>
          <div className="flex items-center gap-3">
            <Link
              href="/officer/notifications"
              className="relative rounded-lg p-2 hover:bg-[#DCEBE3]/50"
            >
              <Bell className="h-4 w-4 text-[#123D32]" />
              {unreadCount > 0 && (
                <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-[#237C70]" />
              )}
            </Link>
            <Button
              variant="ghost"
              size="sm"
              className="lg:hidden"
              onClick={handleLogout}
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </header>
        <main className="mx-auto max-w-6xl p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
