import * as React from "react";
import { cn } from "@/lib/utils";

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#DCD8CD] bg-[#EEEAE0]/45 px-5 py-10 text-center",
        className
      )}
    >
      {icon && <div className="text-[#1E6F64]">{icon}</div>}
      <p className="text-base font-semibold text-[#0F382F]">{title}</p>
      {description && (
        <p className="max-w-md text-sm text-[#4B615A]">{description}</p>
      )}
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}
