"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  ClipboardCheck,
  Droplets,
  LogOut,
  MapPin,
  Users,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { Button } from "@/components/ui/button";

const NAV_ITEMS = [
  { href: "/admin/dashboard", label: "Analytics", icon: BarChart3 },
  { href: "/admin/manual-review", label: "Manual Review", icon: ClipboardCheck },
  { href: "/admin/wards", label: "Wards", icon: MapPin },
  { href: "/admin/officers", label: "Officers", icon: Users },
];

export function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { logout } = useAuth();

  async function handleLogout() {
    await logout();
    router.push("/login");
  }

  return (
    <div className="min-h-screen bg-[#F4F5EF] text-[#123D32] lg:flex">
      <aside className="border-b border-[#D5E0D9] bg-white lg:w-64 lg:shrink-0 lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between px-5 py-4 lg:border-b lg:border-[#D5E0D9]">
          <Link
            href="/admin/dashboard"
            className="flex items-center gap-2 font-bold text-lg text-[#123D32]"
          >
            <Droplets className="h-5 w-5 text-[#237C70]" />
            <span>JheelRakshak</span>
          </Link>
          <span className="rounded-full bg-[#123D32] px-2 py-0.5 text-[10px] font-semibold uppercase text-white">
            Admin
          </span>
        </div>

        <nav className="flex gap-1 overflow-x-auto px-3 py-2 lg:flex-col lg:p-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? "bg-[#123D32] text-white"
                    : "text-[#123D32] hover:bg-[#DCEBE3]/60"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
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
            Smart City Command &amp; Analytics
          </p>
          <Button
            variant="ghost"
            size="sm"
            className="lg:hidden"
            onClick={handleLogout}
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </header>
        <main className="mx-auto max-w-6xl p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
