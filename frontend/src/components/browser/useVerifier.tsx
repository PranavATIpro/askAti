import { useState } from 'react';
import { Runbook } from '../../types';
import { api } from '../../services/api';

// Verification is a plain checkbox: a click flips the status at once (shown immediately) and is saved; if saving fails the old status
// comes back and an error is shown. Shared by the cards and the opened runbook.
export function useVerifier(onUpdated: (runbook: Runbook) => void) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const toggle = async (runbook: Runbook) => {
    if (busyId === runbook.id) return;
    const next = !runbook.is_verified;
    setError(null);
    setBusyId(runbook.id);
    onUpdated({ ...runbook, is_verified: next });
    try {
      onUpdated(await api.setVerification(runbook.id, next));
    } catch (err: any) {
      onUpdated(runbook);
      setError(err.message || 'Could not update verification');
    } finally {
      setBusyId(null);
    }
  };

  return { toggle, busyId, error, clearError: () => setError(null) };
}
