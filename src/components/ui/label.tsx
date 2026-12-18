import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Form label primitive with shadcn/ui typography and token styling.
 */
const Label = React.forwardRef<HTMLLabelElement, React.ComponentProps<"label">>(
  ({ className, ...props }, ref) => (
    // biome-ignore lint/a11y/noLabelWithoutControl: generic label primitive; callers pass htmlFor or wrap controls
    <label
      ref={ref}
      className={cn(
        "mb-1 block text-xs font-medium leading-none text-light-on-surface peer-disabled:cursor-not-allowed peer-disabled:opacity-70",
        className,
      )}
      {...props}
    />
  ),
);
Label.displayName = "Label";

export { Label };
