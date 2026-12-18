import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Multi-line text input styled with shadcn/ui form tokens.
 * Supports native textarea attributes and ref forwarding.
 */
const Textarea = React.forwardRef<HTMLTextAreaElement, React.ComponentProps<"textarea">>(
  ({ className, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        "flex min-h-[60px] w-full rounded border border-input bg-card px-3 py-2 text-xs text-foreground shadow-sm transition-colors duration-state-change ease-state-change placeholder:text-light-outline focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25 disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-destructive",
        className,
      )}
      {...props}
    />
  ),
);
Textarea.displayName = "Textarea";

export { Textarea };
