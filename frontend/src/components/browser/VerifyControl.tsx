import React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '../../lib/utils';

// The whole verification UI: a checkbox, a small red (Not Verified) or green (Verified) dot, and the label. Used on the card and in the
// opened runbook. Clicks stop here, so ticking it on a card does not also open the runbook.
export const VerifyControl: React.FC<{ verified: boolean; busy?: boolean; onToggle: () => void; className?: string }> = ({ verified, busy, onToggle, className }) => (
  <label
    onClick={(e) => e.stopPropagation()}
    onKeyDown={(e) => e.stopPropagation()}
    title={verified ? 'Verified. Untick to mark as not verified.' : 'Not verified. Tick to mark as verified.'}
    className={cn('inline-flex items-center gap-1.5 select-none', busy ? 'opacity-70' : 'cursor-pointer', className)}
  >
    <input
      type="checkbox"
      checked={verified}
      disabled={busy}
      onChange={onToggle}
      aria-label={verified ? 'Verified' : 'Not Verified'}
      className="size-3.5 cursor-pointer accent-[var(--color-brand)]"
    />
    <span aria-hidden="true" className={cn('size-2 rounded-full shrink-0 transition-colors duration-200', verified ? 'bg-success' : 'bg-danger')} />
    <span className="text-xs font-medium text-ink-muted whitespace-nowrap">{verified ? 'Verified' : 'Not Verified'}</span>
    {busy && <Loader2 className="w-3 h-3 animate-spin text-ink-subtle" />}
  </label>
);
