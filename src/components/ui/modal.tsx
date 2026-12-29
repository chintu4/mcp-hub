"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type React from "react";
import { useRef } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ModalProps {
  /** Visible heading displayed in the dialog header and bound via `aria-labelledby`. */
  title: React.ReactNode;
  /** Optional leading icon rendered beside the modal title. */
  icon?: React.ReactNode;
  /** Called when the user closes the modal via the close button, Escape, or backdrop light-dismiss. */
  onClose: () => void;
  /** Optional Tailwind max-width / layout classes applied to the dialog panel. */
  className?: string;
  /** Optional classes applied to the scrollable body wrapper. */
  bodyClassName?: string;
  children: React.ReactNode;
}

/**
 * Accessible modal shell built on the shadcn/ui `dialog` composition, which is
 * `@radix-ui/react-dialog` underneath. Radix owns the behaviour: it traps focus
 * inside the panel, closes on Escape, locks background scroll, hides the rest of
 * the document from assistive tech, and restores focus to the trigger element
 * on close. Light dismiss (pointer outside the panel) is also handled there.
 */
export function Modal({ title, icon, onClose, className, bodyClassName, children }: ModalProps) {
  /**
   * The parent mounts this component only while the modal is open, so Radix's
   * own "restore focus on close" path (which runs when a controlled dialog is
   * still mounted) does not get a chance to fire. Capture the element that had
   * focus at first render — before Radix moves focus into the panel — and hand
   * focus back to it as we close.
   */
  const triggerRef = useRef<HTMLElement | null>(null);
  if (triggerRef.current === null && typeof document !== "undefined") {
    triggerRef.current = document.activeElement as HTMLElement | null;
  }

  const close = () => {
    const trigger = triggerRef.current;
    triggerRef.current = null;
    onClose();
    /* The parent unmounts this dialog on close, and Radix's focus scope runs
       its own restoration as that unmount commits. Hand focus back afterwards
       so the trigger — not <body> — ends up focused. */
    if (trigger) {
      queueMicrotask(() => {
        if (document.contains(trigger)) trigger.focus();
      });
    }
  };

  return (
    <DialogPrimitive.Root
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay
          data-slot="modal-overlay"
          className="fixed inset-0 z-50 bg-foreground/40"
        />
        <DialogPrimitive.Content
          data-slot="modal-content"
          aria-describedby={undefined}
          className={cn(
            "fixed top-1/2 left-1/2 z-50 flex max-h-[90vh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-lg border border-border bg-card p-0 text-card-foreground shadow-lg",
            className,
          )}
        >
          <div className="flex items-center justify-between gap-gutter-md border-b border-border px-gutter-2xl py-gutter-lg">
            <div className="flex min-w-0 items-center gap-2">
              {icon}
              <DialogPrimitive.Title className="truncate font-headline text-headline-md text-light-on-surface">
                {title}
              </DialogPrimitive.Title>
            </div>
            <DialogPrimitive.Close asChild>
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Close modal"
                className="h-8 w-8 shrink-0"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </DialogPrimitive.Close>
          </div>
          <div className={cn("flex-1 overflow-y-auto px-gutter-2xl py-gutter-xl", bodyClassName)}>
            {children}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
