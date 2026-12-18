import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Native select element styled with shadcn/ui form tokens.
 * Keeps platform keyboard behavior, form participation, and option semantics.
 */
const Select = React.forwardRef<HTMLSelectElement, React.ComponentProps<"select">>(
  ({ className, ...props }, ref) => (
    <select
      ref={ref}
      className={cn(
        "flex w-full rounded border border-input bg-card px-3 py-2 text-xs text-foreground shadow-sm transition-colors duration-state-change ease-state-change focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25 disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-destructive",
        className,
      )}
      {...props}
    />
  ),
);
Select.displayName = "Select";

export { Select };
