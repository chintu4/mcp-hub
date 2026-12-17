import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-gutter-sm whitespace-nowrap rounded font-label text-label-lg transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-light-primary text-light-on-primary hover:bg-light-primary-container",
        destructive: "bg-light-error text-light-on-error hover:opacity-90",
        outline:
          "border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container",
        secondary: "bg-light-secondary-container text-light-on-secondary-container hover:bg-light-secondary-container/80",
        ghost: "text-light-on-surface-variant hover:bg-light-surface-container hover:text-light-on-surface",
        link: "text-light-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-4 py-2",
        sm: "h-8 rounded px-gutter-md text-label-sm",
        lg: "h-10 rounded px-8",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

/**
 * Reusable accessible button primitive styled with CVA variants.
 * Defaults `type` to `"button"` so buttons inside forms never submit unintentionally.
 */
const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = "button", ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  ),
);
Button.displayName = "Button";

export { Button, buttonVariants };
