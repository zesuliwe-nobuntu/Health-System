'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';

type ModalProps = {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
};

export function Modal({ open, title, onClose, children }: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  // Native dialog behavior supports Escape and keeps keyboard focus in the modal.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl border border-care-border bg-care-surface p-0 text-care-ink shadow-xl backdrop:bg-care-navy/50"
    >
      <div className="flex items-start justify-between gap-4 border-b border-care-border px-5 py-4 sm:px-6">
        <h2 id={titleId} className="text-lg font-bold text-care-navy">{title}</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="rounded-md px-2 py-1 text-care-muted hover:bg-care-canvas hover:text-care-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-care-blue"
        >
          <span aria-hidden="true">×</span>
        </button>
      </div>
      <div className="p-5 sm:p-6">{children}</div>
    </dialog>
  );
}
