import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-gutter-sm py-0.5 font-label text-label-sm transition-colors",
  {
    variants: {
      variant: {
        default: "border-transparent bg-light-secondary-container text-light-on-secondary-container",
        secondary:
          "border-transparent bg-light-surface-container-high text-light-on-surface-variant hover:bg-light-surface-container-highest",
        destructive:
          "border-transparent bg-light-error-container text-light-on-error-container hover:bg-light-error-container/80",
        outline: "border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

/**
 * Compact status or category pill rendered with CVA variant styling.
 */
function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
