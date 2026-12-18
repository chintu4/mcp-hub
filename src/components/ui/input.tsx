import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Accessible text input styled with shadcn/ui form tokens.
 * Supports native input attributes and ref forwarding.
 */
const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => (
    <input
      ref={ref}
      type={type}
      className={cn(
        "flex w-full rounded border border-input bg-card px-3 py-2 text-xs text-foreground shadow-sm transition-colors duration-state-change ease-state-change placeholder:text-light-outline focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25 disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-destructive file:border-0 file:bg-transparent file:text-xs file:font-medium file:text-foreground",
        className,
      )}
      {...props}
    />
  ),
);
Input.displayName = "Input";

export { Input };
