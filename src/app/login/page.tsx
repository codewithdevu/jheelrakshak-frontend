"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Droplets } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { GuestOnlyRoute } from "@/components/GuestOnlyRoute";
import { authApi } from "@/lib/api";
import { getRoleDashboardPath } from "@/lib/authGuard";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export default function LoginPage() {
  const router = useRouter();
  const { setUser } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);
    try {
      const res = await authApi.login({ email, password });
      setUser(res.data.user);
      setSuccess(`Welcome back, ${res.data.user.name} (${res.data.user.role}).`);
      router.replace(getRoleDashboardPath(res.data.user.role));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <GuestOnlyRoute>
      <div className="flex min-h-screen items-center justify-center bg-[#F4F5EF] px-4">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-2 text-center">
          <Link href="/" className="mx-auto flex items-center gap-2 font-bold text-xl">
            <Droplets className="h-6 w-6 text-[#237C70]" />
            <span>JheelRakshak</span>
          </Link>
          <CardTitle>Sign in to your account</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="rounded-lg bg-red-50 p-3 text-sm text-[#B91C1C]">
                {error}
              </div>
            )}
            {success && (
              <div className="rounded-lg bg-[#DCEBE3] p-3 text-sm text-[#123D32]">
                {success}
              </div>
            )}
            <div className="space-y-1.5">
              <label className="text-sm font-medium" htmlFor="email">
                Email
              </label>
              <Input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="citizen@example.com"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium" htmlFor="password">
                Password
              </label>
              <Input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Signing in..." : "Sign In"}
            </Button>
          </form>
          <p className="mt-4 text-center text-sm text-[#4A635C]">
            Don&apos;t have an account?{" "}
            <Link href="/register" className="font-medium text-[#237C70] hover:underline">
              Register
            </Link>
          </p>
        </CardContent>
      </Card>
      </div>
    </GuestOnlyRoute>
  );
}
