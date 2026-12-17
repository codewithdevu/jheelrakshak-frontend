import * as React from "react";
import { cn } from "@/lib/utils";

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => (
    <input
      type={type}
      ref={ref}
      className={cn(
        "flex h-10 w-full rounded-lg border border-[#DCD8CD] bg-white px-3 py-2 text-sm text-[#0F382F] transition-colors placeholder:text-[#4B615A]/70 focus-visible:border-[#1E6F64] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E6F64]/30 disabled:cursor-not-allowed disabled:bg-[#EAE6DC]/60 disabled:opacity-60",
        className
      )}
      {...props}
    />
  )
);
Input.displayName = "Input";
