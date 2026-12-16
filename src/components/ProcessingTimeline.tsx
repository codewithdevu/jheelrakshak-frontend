"use client";

import { CheckCircle2, Clock, Info } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { buildSafeProcessingTimeline } from "@/lib/complaintStatus";
import { Complaint } from "@/types/complaint";

export function ProcessingTimeline({
  complaint,
  viewerRole,
}: {
  complaint: Complaint;
  viewerRole: "citizen" | "officer";
}) {
  const entries = buildSafeProcessingTimeline(complaint, viewerRole);
  if (entries.length === 0) {
    return null;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Processing Timeline</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {entries.map((entry, idx) => (
          <div
            key={`${entry.step}-${idx}`}
            className="flex items-start justify-between gap-3 border-l-2 border-[#D5E0D9] pl-3 text-sm"
          >
            <div className="flex items-start gap-2">
              {entry.status === "success" ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#237C70]" />
              ) : entry.status === "skipped" ? (
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              ) : (
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#4A635C]" />
              )}
              <div>
                <p className="font-medium text-[#123D32]">{entry.label}</p>
                <p className="text-xs text-[#4A635C]">{entry.summary}</p>
              </div>
            </div>
            <span className="shrink-0 text-xs text-[#4A635C]">
              {new Date(entry.timestamp).toLocaleString()}
            </span>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
