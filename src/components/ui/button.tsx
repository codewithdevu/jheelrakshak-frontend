import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-all duration-150 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E6F64] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default:
          "bg-[#0F382F] text-white shadow-xs hover:bg-[#164A3F]",
        secondary:
          "bg-[#1E6F64] text-white shadow-xs hover:bg-[#175950]",
        terracotta:
          "bg-[#B85338] text-white shadow-xs hover:bg-[#9E452E]",
        outline:
          "border border-[#DCD8CD] bg-white text-[#0F382F] hover:border-[#B38734]/60 hover:bg-[#EEEAE0]/60",
        ghost:
          "text-[#0F382F] hover:bg-[#DCEBE3]/60",
        destructive:
          "bg-[#B42318] text-white shadow-xs hover:bg-[#991B1B]",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-9 rounded-md px-3 text-xs sm:text-sm",
        lg: "h-11 rounded-lg px-6 text-base",
        icon: "h-9 w-9 p-0",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
);
Button.displayName = "Button";
