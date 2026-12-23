"use client";

import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";

/**
 * Shared top layer for modal forms and confirmations. A fixed z-index cannot
 * escape an isolated/sticky ancestor; showModal() does, on every screen size,
 * and keeps the background inert while the form is open.
 *
 * Mount only while open. The caller retains its form state and dismissal rules.
 */
export default function ModalLayer({
  children, onDismiss, label, labelledBy, id, className = "",
  closeOnBackdrop = true, initialFocusRef, alert = false,
}: {
  children: ReactNode;
  onDismiss: () => void;
  label?: string;
  labelledBy?: string;
  id?: string;
  className?: string;
  closeOnBackdrop?: boolean;
  initialFocusRef?: RefObject<HTMLElement | null>;
  alert?: boolean;
}) {
  const panel = useRef<HTMLDialogElement>(null);
  const [mounted, setMounted] = useState(false);
  useLayoutEffect(() => setMounted(true), []);


  useLayoutEffect(() => {
    if (!mounted) return;
    const dialog = panel.current;
    if (!dialog) return;
    dialog.showModal();
    initialFocusRef?.current?.focus({ preventScroll: true });
    return () => { if (dialog.open) dialog.close(); };
  }, [mounted, initialFocusRef]);

  // A collapsed <details> can hide even a native dialog in its subtree.
  // Mount in the document body so deep links and collapsed menus work too.
  if (!mounted) return null;
  return createPortal(
    <dialog
      ref={panel}
      id={id}
      role={alert ? "alertdialog" : undefined}
      aria-label={label}
      aria-labelledby={labelledBy}
      className={`fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden overscroll-none border-0 bg-transparent text-gray-800 open:flex ${className}`}
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        // Only the topmost dialog receives dismissal, including nested forms.
        if (event.target === event.currentTarget) onDismiss();
      }}
      onClick={(event) => {
        event.stopPropagation();
        if (closeOnBackdrop && event.target === event.currentTarget) onDismiss();
      }}
    >
      {children}
    </dialog>,
    document.body,
  );
}
