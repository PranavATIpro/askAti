import React, { useEffect, useState } from 'react';
import { ShieldCheck, X, Loader2 } from 'lucide-react';
import { api } from '../../services/api';
import { setReviewer, ReviewerSession } from '../../services/reviewer';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSignedIn: (session: ReviewerSession) => void;
}

// Reviewer sign-in: a name (recorded as "verified by") and the reviewer key. The key is checked with the server before it is kept.
export const ReviewerSignInModal: React.FC<Props> = ({ isOpen, onClose, onSignedIn }) => {
  const [name, setName] = useState('');
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setKey('');
      setError(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !key) return;
    setBusy(true);
    setError(null);
    try {
      const ok = await api.checkReviewerKey(key);
      if (!ok) {
        setError('That reviewer key was not accepted.');
        return;
      }
      const session = { name: name.trim(), key };
      setReviewer(session);
      onSignedIn(session);
    } catch {
      setError('Could not reach the server. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-scrim backdrop-blur-xs animate-fade-in"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <form
        onSubmit={submit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="reviewer-title"
        className="animate-scale-in bg-surface border border-line rounded-xl w-full max-w-sm shadow-modal overflow-hidden"
      >
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-line">
          <div className="flex items-center gap-2.5">
            <span className="size-8 rounded-lg bg-brand-subtle text-brand-ink flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </span>
            <h3 id="reviewer-title" className="text-md font-semibold text-ink">Reviewer sign-in</h3>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1 rounded-sm text-ink-subtle hover:text-ink hover:bg-surface-subtle cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="px-5 py-5 space-y-3">
          <p className="text-sm text-ink-muted">Only reviewers can mark a runbook verified or not verified. Everyone can see the status.</p>
          <label className="block text-xs font-medium text-ink-muted">
            Your name
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Shown as “Verified by”"
              className="mt-1 w-full px-3 py-2 text-sm rounded-md border border-line bg-surface text-ink placeholder:text-ink-subtle hover:border-line-strong focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand-ring"
            />
          </label>
          <label className="block text-xs font-medium text-ink-muted">
            Reviewer key
            <input
              type="password"
              autoComplete="off"
              value={key}
              onChange={(e) => setKey(e.target.value)}
              className="mt-1 w-full px-3 py-2 text-sm rounded-md border border-line bg-surface text-ink hover:border-line-strong focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand-ring"
            />
          </label>
          {error && <p role="alert" className="text-xs text-danger-ink bg-danger-subtle border border-danger-border rounded-md px-2.5 py-1.5">{error}</p>}
        </div>
        <div className="flex justify-end items-center gap-2.5 px-5 py-3.5 border-t border-line">
          <button type="button" onClick={onClose} className="h-9 px-4 rounded-md border border-line bg-surface text-sm font-medium text-ink-muted hover:border-line-strong hover:bg-surface-subtle hover:text-ink cursor-pointer">
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy || !name.trim() || !key}
            className="inline-flex items-center gap-2 h-9 px-4 rounded-md bg-brand text-brand-fg text-sm font-medium hover:bg-brand-hover disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            Sign in
          </button>
        </div>
      </form>
    </div>
  );
};
