import React from 'react';
import { BadgeCheck, CircleDashed } from 'lucide-react';
import { cn } from '../../lib/utils';

// Verified (green check) or Not verified (neutral). Uses the status tokens, so both themes get a readable pair.
export const VerificationBadge: React.FC<{ verified: boolean; className?: string; compact?: boolean }> = ({ verified, className, compact }) => (
  <span
    className={cn(
      'inline-flex items-center gap-1 rounded-sm border font-medium whitespace-nowrap',
      compact ? 'px-1.5 py-px text-2xs' : 'px-2 py-[3px] text-xs',
      verified
        ? 'bg-success-subtle text-success-ink border-success-border'
        : 'bg-surface-subtle text-ink-muted border-line',
      className
    )}
    title={verified ? 'This runbook has been reviewed and verified' : 'This runbook has not been reviewed yet'}
  >
    {verified ? <BadgeCheck className={compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} /> : <CircleDashed className={compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} />}
    {verified ? 'Verified' : 'Not verified'}
  </span>
);
