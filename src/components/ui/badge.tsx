import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-gutter-sm py-0.5 font-label text-label-sm transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 [&_svg]:pointer-events-none [&_svg]:size-3",
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary text-primary-foreground",
        secondary: "border-transparent bg-secondary text-secondary-foreground",
        destructive: "border-transparent bg-light-error-container text-light-on-error-container",
        outline: "border-border bg-card text-foreground",
        success: "border-transparent bg-success-container text-on-success-container",
        warning: "border-transparent bg-warning-container text-on-warning-container",
        info: "border-transparent bg-light-secondary-container text-light-primary",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

interface BadgeProps extends React.ComponentProps<"div">, VariantProps<typeof badgeVariants> {}

/**
 * Compact status or category pill rendered with shadcn/ui CVA variants.
 */
function Badge({ className, variant, ...props }: BadgeProps) {
  return <div data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
