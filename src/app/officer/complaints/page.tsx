"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ClipboardList,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError, complaintsApi } from "@/lib/api";
import {
  formatLocalizedReportCount,
  translateCategory,
  translatePriority,
  translateStatus,
} from "@/lib/i18n";
import type { Complaint } from "@/types/complaint";

const PRIORITY_VARIANT: Record<
  Complaint["priority"],
  "danger" | "warning" | "secondary"
> = {
  critical: "danger",
  high: "danger",
  medium: "warning",
  low: "secondary",
};

const STATUS_VARIANT: Record<
  Complaint["status"],
  "warning" | "secondary" | "success"
> = {
  pending: "warning",
  in_progress: "secondary",
  resolved: "success",
};

export default function OfficerComplaintsPage() {
  const { refreshAuth } = useAuth();
  const { locale, t } = useLanguage();
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [status, setStatus] = useState("");
  const [priority, setPriority] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const dateLocale = locale === "hi" ? "hi-IN" : "en-IN";
  const hasFilters = Boolean(status || priority || search.trim());

  const fetchComplaints = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await complaintsApi.getAssigned({
        status: status || undefined,
        priority: priority || undefined,
        search: search || undefined,
      });
      setComplaints(res.data.complaints);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        void refreshAuth();
        return;
      }
      setError(err instanceof Error ? err.message : t.common.unavailable);
    } finally {
      setLoading(false);
    }
  }, [status, priority, search, refreshAuth, t.common.unavailable]);

  useEffect(() => {
    let active = true;
    complaintsApi
      .getAssigned({
        status: status || undefined,
        priority: priority || undefined,
        search: search || undefined,
      })
      .then((res) => {
        if (!active) return;
        setComplaints(res.data.complaints);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401) {
          void refreshAuth();
          return;
        }
        setError(err instanceof Error ? err.message : t.common.unavailable);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [status, priority, search, refreshAuth, t.common.unavailable]);

  function clearFilters() {
    setStatus("");
    setPriority("");
    setSearch("");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 border-b border-[#DCD8CD] pb-5 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#1E6F64]">
            {t.nav.officerSubtitle}
          </p>
          <h1 className="font-serif text-2xl font-bold tracking-tight text-[#0F382F] sm:text-3xl">
            {t.officer.assignedComplaintsTitle}
          </h1>
          <p className="text-sm text-[#455F59]">
            {t.officer.assignedComplaintsSubtitle}
          </p>
        </div>

        {!loading && !error && (
          <span className="self-start rounded-full border border-[#DCD8CD] bg-[#EEEAE0] px-3 py-1 text-xs font-semibold text-[#0F382F] sm:self-auto">
            {formatLocalizedReportCount(locale, complaints.length)}
          </span>
        )}
      </div>

      <Card className="border-[#DCD8CD] bg-[#FFFDF8]">
        <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
          <CardTitle className="text-sm font-semibold uppercase tracking-wider text-[#455F59]">
            {t.officer.filtersTitle}
          </CardTitle>
          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              <X className="h-3.5 w-3.5" />
              {t.common.clearFilters}
            </Button>
          )}
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#455F59]" />
            <Input
              id="officer-search"
              name="search"
              aria-label={t.officer.searchLabel}
              placeholder={t.officer.searchPlaceholder}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <select
            id="officer-status-filter"
            name="status"
            aria-label={t.officer.statusFilterLabel}
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="h-10 rounded-xl border border-[#DCD8CD] bg-[#FFFDF8] px-3 text-sm text-[#0F382F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E6F64]"
          >
            <option value="">{t.officer.allStatuses}</option>
            <option value="pending">{translateStatus(locale, "pending")}</option>
            <option value="in_progress">
              {translateStatus(locale, "in_progress")}
            </option>
            <option value="resolved">{translateStatus(locale, "resolved")}</option>
          </select>
          <select
            id="officer-priority-filter"
            name="priority"
            aria-label={t.officer.priorityFilterLabel}
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
            className="h-10 rounded-xl border border-[#DCD8CD] bg-[#FFFDF8] px-3 text-sm text-[#0F382F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E6F64]"
          >
            <option value="">{t.officer.allPriorities}</option>
            <option value="critical">
              {translatePriority(locale, "critical")}
            </option>
            <option value="high">{translatePriority(locale, "high")}</option>
            <option value="medium">{translatePriority(locale, "medium")}</option>
            <option value="low">{translatePriority(locale, "low")}</option>
          </select>
        </CardContent>
      </Card>

      <Card className="overflow-hidden border-[#DCD8CD] bg-[#FFFDF8]">
        <CardContent className="p-0">
          {loading ? (
            <div className="space-y-3 p-6" aria-label={t.officer.loadingComplaints}>
              <Skeleton className="h-14 w-full rounded-xl" />
              <Skeleton className="h-14 w-full rounded-xl" />
              <Skeleton className="h-14 w-full rounded-xl" />
            </div>
          ) : error ? (
            <div
              role="alert"
              className="flex flex-col items-start justify-between gap-3 p-6 text-sm text-[#8F351F] sm:flex-row sm:items-center"
            >
              <span className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </span>
              <Button variant="outline" size="sm" onClick={fetchComplaints}>
                <RefreshCw className="h-4 w-4" />
                {t.common.retry}
              </Button>
            </div>
          ) : complaints.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<ClipboardList className="h-6 w-6" />}
                title={t.officer.noMatchingComplaints}
                description={t.officer.assignedComplaintsSubtitle}
                action={
                  hasFilters ? (
                    <Button variant="outline" size="sm" onClick={clearFilters}>
                      {t.common.clearFilters}
                    </Button>
                  ) : undefined
                }
              />
            </div>
          ) : (
            <>
              {/* Mobile cards */}
              <div className="divide-y divide-[#DCD8CD] md:hidden">
                {complaints.map((c) => (
                  <Link
                    key={c._id}
                    href={`/officer/complaints/${c._id}`}
                    className="block space-y-2 p-4 transition-colors hover:bg-[#EEEAE0]/60"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-[#1E6F64]">
                        {c.complaintId}
                      </span>
                      <span className="text-[11px] text-[#6A7E78]">
                        {new Date(c.createdAt).toLocaleDateString(dateLocale)}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-[#0F382F]">
                      {translateCategory(locale, c.category)}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant={PRIORITY_VARIANT[c.priority] ?? "secondary"}>
                        {translatePriority(locale, c.priority)}
                      </Badge>
                      <Badge variant={STATUS_VARIANT[c.status] ?? "secondary"}>
                        {translateStatus(locale, c.status)}
                      </Badge>
                    </div>
                  </Link>
                ))}
              </div>

              {/* Desktop / Tablet editorial table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#DCD8CD] bg-[#EEEAE0]/70 text-xs font-semibold uppercase tracking-wider text-[#455F59]">
                    <tr>
                      <th className="px-4 py-3">{t.officer.tableId}</th>
                      <th className="px-4 py-3">{t.officer.tableCategory}</th>
                      <th className="px-4 py-3">{t.officer.tablePriority}</th>
                      <th className="px-4 py-3">{t.officer.tableStatus}</th>
                      <th className="px-4 py-3">{t.officer.tableSubmitted}</th>
                      <th className="px-4 py-3 text-right">
                        {t.officer.tableActions}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DCD8CD]">
                    {complaints.map((c) => (
                      <tr
                        key={c._id}
                        className="transition-colors hover:bg-[#EEEAE0]/45"
                      >
                        <td className="px-4 py-3.5 font-mono text-xs font-semibold text-[#1E6F64]">
                          <Link
                            href={`/officer/complaints/${c._id}`}
                            className="hover:underline"
                          >
                            {c.complaintId}
                          </Link>
                        </td>
                        <td className="px-4 py-3.5 font-medium text-[#0F382F]">
                          {translateCategory(locale, c.category)}
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge
                            variant={PRIORITY_VARIANT[c.priority] ?? "secondary"}
                          >
                            {translatePriority(locale, c.priority)}
                          </Badge>
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge
                            variant={STATUS_VARIANT[c.status] ?? "secondary"}
                          >
                            {translateStatus(locale, c.status)}
                          </Badge>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-[#6A7E78] tabular-nums">
                          {new Date(c.createdAt).toLocaleDateString(dateLocale)}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <Link
                            href={`/officer/complaints/${c._id}`}
                            className="text-xs font-semibold text-[#1E6F64] hover:underline"
                          >
                            {t.common.viewDetails}
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
