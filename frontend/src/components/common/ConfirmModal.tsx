import React, { useEffect } from 'react';
import { Eraser, X } from 'lucide-react';

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  /** The safe action (closes the dialog, nothing is lost). Defaults to "Cancel". */
  cancelLabel?: string;
  icon?: React.ReactNode;
  onConfirm: () => void;
  onClose: () => void;
}

// A short "are you sure?" step (Watchtower dialog look: scrim, rounded-xl panel, hairline header and footer). Escape or the backdrop cancels.
export const ConfirmModal: React.FC<ConfirmModalProps> = ({ isOpen, title, message, confirmLabel, cancelLabel = 'Cancel', icon, onConfirm, onClose }) => {
  useEffect(() => {
    if (!isOpen) return;
    // Capture phase + stopPropagation: Escape here only closes this dialog (Keep Editing); it never reaches the editor behind it.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      onClose();
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-scrim backdrop-blur-xs animate-fade-in"
      onMouseDown={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) onClose();
      }}
      onClick={(e) => e.stopPropagation()}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-message"
        className="animate-scale-in bg-surface border border-line rounded-xl w-full max-w-md shadow-modal overflow-hidden"
      >
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-line">
          <div className="flex items-center gap-2.5">
            <span className="size-8 rounded-lg bg-danger-subtle text-danger-ink flex items-center justify-center shrink-0">
              {icon ?? <Eraser className="w-4 h-4" />}
            </span>
            <h3 id="confirm-title" className="text-md font-semibold text-ink">{title}</h3>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1 rounded-sm text-ink-subtle hover:text-ink hover:bg-surface-subtle cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        <p id="confirm-message" className="px-5 py-5 text-sm text-ink-muted leading-relaxed">{message}</p>
        <div className="flex justify-end items-center gap-2.5 px-5 py-3.5 border-t border-line">
          <button
            type="button"
            autoFocus
            onClick={onClose}
            className="h-9 px-4 rounded-md border border-line bg-surface text-sm font-medium text-ink-muted hover:border-line-strong hover:bg-surface-subtle hover:text-ink cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="h-9 px-4 rounded-md bg-danger text-danger-fg text-sm font-medium hover:bg-danger-hover cursor-pointer"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
