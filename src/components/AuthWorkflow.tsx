"use client";

import { BellRing, Camera, ShieldCheck, Wrench } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

export function AuthWorkflow() {
  const { t } = useLanguage();

  const steps = [
    {
      num: "1",
      title: t.auth.workflowStep1Title,
      description: t.auth.workflowStep1Desc,
      icon: Camera,
      accentClass: "border-[#B38734]/45 bg-[#B38734]/20 text-[#F4D58D]",
    },
    {
      num: "2",
      title: t.auth.workflowStep2Title,
      description: t.auth.workflowStep2Desc,
      icon: ShieldCheck,
      accentClass: "border-[#B85338]/55 bg-[#B85338]/25 text-[#FFD2C4]",
    },
    {
      num: "3",
      title: t.auth.workflowStep3Title,
      description: t.auth.workflowStep3Desc,
      icon: Wrench,
      accentClass: "border-[#DCEBE3]/30 bg-[#1E6F64]/65 text-[#DCEBE3]",
    },
    {
      num: "4",
      title: t.auth.workflowStep4Title,
      description: t.auth.workflowStep4Desc,
      icon: BellRing,
      accentClass: "border-white/25 bg-white/15 text-white",
    },
  ];

  return (
    <section aria-labelledby="auth-workflow-heading" className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/15 pt-4">
        <h3
          id="auth-workflow-heading"
          className="text-xs font-semibold uppercase tracking-[0.14em] text-[#F4D58D]"
        >
          {t.auth.workflowTitle}
        </h3>
        <span className="max-w-full whitespace-normal break-words rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-center text-[11px] font-medium text-[#DCEBE3] sm:text-left">
          {t.auth.workflowFlowSummary}
        </span>
      </div>

      <ol className="jr-stagger space-y-0">
        {steps.map((step, index) => {
          const Icon = step.icon;
          const isLast = index === steps.length - 1;
          return (
            <li key={step.num} className="flex gap-2.5 sm:gap-3">
              <div className="flex shrink-0 items-stretch gap-2">
                <div className="flex h-8 items-center">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#F6F4EE] text-[11px] font-bold leading-none text-[#0F382F] tabular-nums shadow-xs">
                    {step.num}
                  </span>
                </div>

                <div className="flex flex-col items-center">
                  <span
                    className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border ${step.accentClass}`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  {!isLast && (
                    <span
                      aria-hidden="true"
                      className="my-1 w-px flex-1 bg-white/20"
                    />
                  )}
                </div>
              </div>

              <div className={`min-w-0 pt-0.5 ${isLast ? "" : "pb-4"}`}>
                <p className="text-xs font-semibold uppercase tracking-wide text-white">
                  {step.title}
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-[#DCEBE3]/90">
                  {step.description}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
