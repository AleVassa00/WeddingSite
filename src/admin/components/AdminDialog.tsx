import { useLayoutEffect, useId, useRef } from "react";
import type { CSSProperties, ReactNode } from "react";

interface AdminDialogProps {
  readonly title: string;
  readonly onDismiss: () => void;
  readonly children: ReactNode;
  readonly className?: string;
  readonly style?: CSSProperties;
  readonly dismissOnBackdrop?: boolean;
}

export function AdminDialog({ title, onDismiss, children, className = "", style, dismissOnBackdrop = false }: AdminDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previousFocus = document.activeElement;
    dialog.showModal();
    dialog.querySelector<HTMLElement>("[data-dialog-focus]")?.focus();
    return () => {
      dialog.close();
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus({ preventScroll: true });
      } else {
        document.getElementById("admin-content")?.focus({ preventScroll: true });
      }
    };
  }, []);

  return (
    <dialog
      className={`admin-dialog ${className}`.trim()}
      style={style}
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={event => { event.preventDefault(); onDismiss(); }}
      onClick={event => {
        if (!dismissOnBackdrop || event.target !== event.currentTarget) return;
        const rect = event.currentTarget.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onDismiss();
      }}
    >
      <header className="admin-dialog-header">
        <h2 id={titleId}>{title}</h2>
        <button className="admin-dialog-close" type="button" aria-label="Chiudi" onClick={onDismiss}>
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
            <path d="M5 5l10 10M5 15L15 5" />
          </svg>
        </button>
      </header>
      {children}
    </dialog>
  );
}
