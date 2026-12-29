"use client";

import * as LabelPrimitive from "@radix-ui/react-label";
import type * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Form label built on the shadcn/ui `label` composition, which is
 * `@radix-ui/react-label` underneath. Radix suppresses the browser's default
 * "click label to focus" behaviour only when the label wraps a control it
 * cannot resolve, so pointer and touch focus stay correct for `<Label htmlFor>`
 * and for wrapping usage alike.
 */
function Label({ className, ...props }: React.ComponentProps<typeof LabelPrimitive.Root>) {
  return (
    <LabelPrimitive.Root
      data-slot="label"
      className={cn(
        "mb-1 block text-xs leading-none font-medium text-light-on-surface select-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 group-data-[disabled=true]:pointer-events-none group-data-[disabled=true]:opacity-50",
        className,
      )}
      {...props}
    />
  );
}

export { Label };
