"use client";

import { Calendar, CheckCircle2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface BeforeAfterComparisonProps {
  beforeImage: string;
  afterImage: string;
  createdAt: string;
  resolvedAt?: string;
  resolutionNotes?: string;
}

export function BeforeAfterComparison({
  beforeImage,
  afterImage,
  createdAt,
  resolvedAt,
  resolutionNotes,
}: BeforeAfterComparisonProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          Before &amp; After Cleanup Evidence
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                BEFORE (Reported)
              </span>
              <span className="inline-flex items-center gap-1 text-xs text-[#4A635C]">
                <Calendar className="h-3 w-3" />
                {new Date(createdAt).toLocaleString()}
              </span>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={beforeImage}
              alt="Before cleanup"
              className="h-64 w-full rounded-lg border border-[#D5E0D9] object-cover"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                AFTER (Resolved)
              </span>
              {resolvedAt && (
                <span className="inline-flex items-center gap-1 text-xs text-[#4A635C]">
                  <Calendar className="h-3 w-3" />
                  {new Date(resolvedAt).toLocaleString()}
                </span>
              )}
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={afterImage}
              alt="After cleanup"
              className="h-64 w-full rounded-lg border border-[#D5E0D9] object-cover"
            />
          </div>
        </div>

        {resolutionNotes && (
          <div className="rounded-lg border border-[#D5E0D9] bg-[#DCEBE3]/40 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#4A635C]">
              Officer Resolution Notes
            </p>
            <p className="mt-1 text-sm text-[#123D32]">{resolutionNotes}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
