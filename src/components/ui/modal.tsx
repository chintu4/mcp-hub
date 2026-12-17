"use client";

import { X } from "lucide-react";
import type React from "react";
import { useEffect, useId, useRef } from "react";
import { cn } from "@/lib/utils";

export interface ModalProps {
  /** Visible heading displayed in the dialog header and bound via `aria-labelledby`. */
  title: React.ReactNode;
  /** Optional leading icon rendered beside the modal title. */
  icon?: React.ReactNode;
  /** Called when the user closes the modal via the close button, Escape, or backdrop light-dismiss. */
  onClose: () => void;
  /** Optional Tailwind max-width / layout classes applied to the `<dialog>` panel. */
  className?: string;
  /** Optional classes applied to the scrollable body wrapper. */
  bodyClassName?: string;
  children: React.ReactNode;
}

/**
 * Accessible native `<dialog>` modal shell using `showModal()` for top-layer promotion,
 * inert background, Escape dismissal, and focus restoration. Includes a progressive
 * pointer-outside light-dismiss fallback for browsers without `closedby="any"`.
 */
export function Modal({ title, icon, onClose, className, bodyClassName, children }: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();
  const pressedOutsideRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) {
      dialog.showModal();
    }
    return () => {
      if (dialog.open) {
        dialog.close();
      }
    };
  }, []);

  const isOutsideDialog = (e: React.PointerEvent<HTMLDialogElement>, dialog: HTMLDialogElement) => {
    const rect = dialog.getBoundingClientRect();
    return (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    );
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...({ closedby: "any" } as Record<string, string>)}
      onClose={onClose}
      onPointerDown={(e) => {
        const dialog = dialogRef.current;
        if (!dialog || "closedBy" in HTMLDialogElement.prototype) return;
        pressedOutsideRef.current = isOutsideDialog(e, dialog);
      }}
      onPointerUp={(e) => {
        const dialog = dialogRef.current;
        if (!dialog || "closedBy" in HTMLDialogElement.prototype) return;
        if (pressedOutsideRef.current && isOutsideDialog(e, dialog)) {
          dialog.close();
        }
        pressedOutsideRef.current = false;
      }}
      className={cn(
        "m-auto hidden max-h-[90vh] w-[calc(100%-2rem)] max-w-lg flex-col rounded border border-light-outline-variant bg-light-surface-container-lowest p-0 text-light-on-surface shadow-lg open:flex backdrop:bg-light-on-surface/40",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-gutter-md border-b border-light-outline-variant px-gutter-2xl py-gutter-lg">
        <div className="flex min-w-0 items-center gap-2">
          {icon}
          <h1 id={titleId} className="truncate font-headline text-headline-md text-light-on-surface">
            {title}
          </h1>
        </div>
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="Close modal"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded border border-light-outline-variant bg-light-surface-container-low text-light-on-surface transition-colors hover:bg-light-surface-container"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <div className={cn("flex-1 overflow-y-auto px-gutter-2xl py-gutter-xl", bodyClassName)}>
        {children}
      </div>
    </dialog>
  );
}
