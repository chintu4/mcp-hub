import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Native checkbox styled to match shadcn/ui controls while preserving
 * native checked/indeterminate behavior and form semantics.
 */
const Checkbox = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type = "checkbox", ...props }, ref) => (
    <input
      ref={ref}
      type={type}
      className={cn(
        "h-4 w-4 shrink-0 cursor-pointer rounded-sm border border-input accent-primary disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    />
  ),
);
Checkbox.displayName = "Checkbox";

export { Checkbox };
