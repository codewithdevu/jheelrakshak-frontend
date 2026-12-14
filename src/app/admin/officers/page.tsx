"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, RefreshCw, UserPlus } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { AdminOfficer, ApiError, adminApi } from "@/lib/api";

export default function AdminOfficersPage() {
  const { refreshAuth } = useAuth();
  const [officers, setOfficers] = useState<AdminOfficer[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadOfficers = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await adminApi.listOfficers();
      setOfficers(res.data.officers);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        void refreshAuth();
        return;
      }
      setLoadError(
        err instanceof Error ? err.message : "Failed to load officers"
      );
    } finally {
      setLoading(false);
    }
  }, [refreshAuth]);

  useEffect(() => {
    let active = true;
    adminApi
      .listOfficers()
      .then((res) => {
        if (!active) return;
        setOfficers(res.data.officers);
        setLoadError(null);
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401) {
          void refreshAuth();
          return;
        }
        setLoadError(
          err instanceof Error ? err.message : "Failed to load officers"
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshAuth]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setCreating(true);
    try {
      const res = await adminApi.createOfficer({ name, email, password });
      setOfficers((prev) => [res.data.officer, ...prev]);
      setName("");
      setEmail("");
      setPassword("");
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Failed to create officer"
      );
    } finally {
      setCreating(false);
    }
  }

  async function toggleActive(officer: AdminOfficer) {
    setLoadError(null);
    try {
      const res = await adminApi.updateOfficer(officer._id, {
        isActive: !officer.isActive,
      });
      setOfficers((prev) =>
        prev.map((o) => (o._id === officer._id ? res.data.officer : o))
      );
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : "Failed to update officer"
      );
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Officer Management</h1>
        <p className="text-sm text-[#4A635C]">
          Create ward officer accounts and manage active status.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <UserPlus className="h-4 w-4 text-[#237C70]" />
            Create Officer Account
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-4">
            <Input
              placeholder="Full Name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <Input
              type="email"
              placeholder="Email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Input
              type="password"
              placeholder="Password (min 8)"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <Button type="submit" disabled={creating}>
              {creating ? "Creating..." : "Create Officer"}
            </Button>
          </form>
          {formError && (
            <p className="mt-2 text-xs text-[#B91C1C]">{formError}</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Registered Officers</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-[#4A635C]">Loading officers...</p>
          ) : loadError ? (
            <div className="flex flex-col items-start justify-between gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-[#B91C1C] sm:flex-row sm:items-center">
              <span className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {loadError}
              </span>
              <Button variant="outline" size="sm" onClick={loadOfficers}>
                <RefreshCw className="h-4 w-4" />
                Retry
              </Button>
            </div>
          ) : officers.length === 0 ? (
            <p className="text-sm text-[#4A635C]">No officers registered.</p>
          ) : (
            <div className="divide-y divide-[#D5E0D9]">
              {officers.map((o) => (
                <div
                  key={o._id}
                  className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="font-medium">{o.name}</p>
                    <p className="text-xs text-[#4A635C]">
                      {o.email} • Ward: {o.assignedWard?.name || "Unassigned"}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => toggleActive(o)}
                  >
                    {o.isActive ? "Deactivate" : "Activate"}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
