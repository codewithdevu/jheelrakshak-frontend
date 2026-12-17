"use client";

import { Calendar, CheckCircle2 } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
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
  const { locale, t } = useLanguage();
  const dateLocale = locale === "hi" ? "hi-IN" : "en-IN";

  return (
    <Card className="border-[#DCD8CD] bg-[#FFFDF8]">
      <CardHeader className="border-b border-[#DCD8CD]/70 pb-4">
        <CardTitle className="flex items-center gap-2 text-lg text-[#0F382F]">
          <CheckCircle2 className="h-5 w-5 text-[#1E6F64]" />
          {t.citizen.beforeAfterTitle}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5 pt-5">
        <div className="grid gap-5 md:grid-cols-2">
          <div className="flex flex-col justify-between gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-full border border-[#B38734]/35 bg-[#B38734]/12 px-2.5 py-0.5 text-xs font-semibold text-[#6F5014]">
                {t.citizen.beforeLabel}
              </span>
              <span className="inline-flex items-center gap-1 text-xs text-[#455F59]">
                <Calendar className="h-3 w-3 shrink-0" />
                {new Date(createdAt).toLocaleString(dateLocale)}
              </span>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={beforeImage}
              alt={t.citizen.beforeLabel}
              className="mt-auto h-64 w-full rounded-xl border border-[#DCD8CD] bg-[#EEEAE0] object-cover"
            />
          </div>

          <div className="flex flex-col justify-between gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-full border border-[#1E6F64]/30 bg-[#1E6F64]/12 px-2.5 py-0.5 text-xs font-semibold text-[#0F382F]">
                {t.citizen.afterLabel}
              </span>
              {resolvedAt && (
                <span className="inline-flex items-center gap-1 text-xs text-[#455F59]">
                  <Calendar className="h-3 w-3 shrink-0" />
                  {new Date(resolvedAt).toLocaleString(dateLocale)}
                </span>
              )}
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={afterImage}
              alt={t.citizen.afterLabel}
              className="mt-auto h-64 w-full rounded-xl border border-[#DCD8CD] bg-[#EEEAE0] object-cover"
            />
          </div>
        </div>

        {resolutionNotes && (
          <div className="rounded-xl border border-[#DCD8CD] bg-[#EEEAE0]/70 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#455F59]">
              {t.citizen.officerNotesLabel}
            </p>
            <p className="mt-1.5 text-sm leading-relaxed text-[#0F382F]">
              {resolutionNotes}
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
