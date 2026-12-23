"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

export type ModalVariant = "center" | "drawer";
export type ModalSize = "sm" | "md" | "lg" | "xl";

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  variant?: ModalVariant;
  size?: ModalSize;
}

const CENTER_SIZES: Record<ModalSize, string> = {
  sm: "max-w-[calc(100vw-1.5rem)] sm:max-w-md",
  md: "max-w-[calc(100vw-1.5rem)] sm:max-w-lg",
  lg: "max-w-[calc(100vw-1.5rem)] sm:max-w-2xl",
  xl: "max-w-[calc(100vw-1.5rem)] sm:max-w-5xl",
};

/**
 * Accessible modal / drawer built on the native <dialog> element.
 * Native showModal() gives us focus trapping, inert background content,
 * Escape-to-close and focus restoration for free.
 */
export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  variant = "center",
  size = "lg",
}: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  // When a dialog is unmounted while open, return focus to the trigger ourselves.
  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    return () => {
      if (previous && document.contains(previous)) {
        window.setTimeout(() => previous.focus(), 0);
      }
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = previous;
    };
  }, [open]);

  const layout =
    variant === "drawer"
      ? "dialog-drawer m-0 ml-auto h-dvh max-h-dvh w-full max-w-lg border-l border-line bg-paper"
      : `dialog-center m-auto max-h-[calc(100dvh-1.5rem)] w-full overflow-hidden rounded-2xl bg-surface ${CENTER_SIZES[size]}`;

  return (
    <dialog
      ref={dialogRef}
      className={`fixed inset-0 z-50 border-0 p-0 text-ink shadow-dialog open:flex open:flex-col ${layout}`}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => {
        event.preventDefault();
        onCloseRef.current();
      }}
      onClose={() => {
        if (open) onCloseRef.current();
      }}
      onClick={(event) => {
        // Clicks on the backdrop target the dialog element itself.
        if (event.target === dialogRef.current) onCloseRef.current();
      }}
    >
      <div className="flex min-h-0 flex-1 flex-col">
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg font-semibold tracking-tight text-ink">
              {title}
            </h2>
            {description ? (
              <p id={descriptionId} className="mt-1 text-sm leading-5 text-muted">
                {description}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => onCloseRef.current()}
            aria-label="Close"
            className="-mr-1 -mt-1 grid h-10 w-10 shrink-0 place-items-center rounded-xl text-muted transition-colors hover:bg-ink/[.06] hover:text-ink"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>
        <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {children}
        </div>
      </div>
    </dialog>
  );
}
