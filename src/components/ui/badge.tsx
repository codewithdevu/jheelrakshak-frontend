import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold leading-tight",
  {
    variants: {
      variant: {
        default: "bg-[#DCEBE3] text-[#0F382F]",
        secondary: "bg-[#EAE6DC] text-[#0F382F]",
        terracotta: "border border-[#B85338]/30 bg-[#B85338]/10 text-[#9E452E]",
        gold: "border border-[#B38734]/40 bg-[#B38734]/12 text-[#7A591B]",
        warning: "border border-amber-300 bg-amber-50 text-amber-900",
        success: "bg-emerald-100 text-emerald-900",
        danger: "border border-red-200 bg-red-50 text-[#B42318]",
        outline: "border border-[#DCD8CD] bg-white text-[#4B615A]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant, className }))} {...props} />;
}
