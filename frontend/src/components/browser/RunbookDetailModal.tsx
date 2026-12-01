import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  X,
  Bot,
  AlertTriangle,
  Edit3,
  Trash2,
  Save,
  Plus,
  ArrowUp,
  ArrowDown,
  Loader2,
  CheckCircle2,
  ShieldAlert,
  PencilOff,
} from 'lucide-react';
import { Runbook, RunbookStep } from '../../types';
import { api } from '../../services/api';
import { DeleteConfirmModal } from '../common/DeleteConfirmModal';
import { ConfirmModal } from '../common/ConfirmModal';
import { VerifyControl } from './VerifyControl';
import { useVerifier } from './useVerifier';
import { RunbookView } from './RunbookView';
import { cn } from '../../lib/utils';

interface RunbookDetailModalProps {
  runbookId: string | null;
  onClose: () => void;
  onAskAboutRunbook?: (title: string) => void;
  onRunbookUpdated?: () => void;
  /** Opens another runbook (used by "Related runbooks"). */
  onOpenRunbook?: (id: string) => void;
}

const EXIT_MS = 160;
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export const RunbookDetailModal: React.FC<RunbookDetailModalProps> = ({
  runbookId,
  onClose,
  onAskAboutRunbook,
  onRunbookUpdated,
  onOpenRunbook,
}) => {
  const [runbook, setRunbook] = useState<Runbook | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Edit Mode state
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState<Runbook | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Dialog behaviour
  const [closing, setClosing] = useState(false);
  // Leaving the editor with unsaved changes: which exit the person asked for, held until they confirm ('close' = X, 'discard' = Discard).
  const [pendingExit, setPendingExit] = useState<null | 'close' | 'discard'>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const pressedOnOverlay = useRef(false);

  // Verification (same control as on the cards)
  const verifier = useVerifier((updated) => {
    setRunbook(updated);
    setDraft(updated);
    onRunbookUpdated?.();
  });

  const fetchDetail = () => {
    if (!runbookId) return;
    setLoading(true);
    setError(null);
    api
      .getRunbookById(runbookId)
      .then((data) => {
        setRunbook(data);
        setDraft(data);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    setIsEditing(false);
    setShowDeleteConfirm(false);
    setSaveSuccess(false);
    setClosing(false);
    setPendingExit(null);
    setRunbook(null);
    bodyRef.current?.scrollTo({ top: 0 });
    fetchDetail();
  }, [runbookId]);

  // The editor's real content, so "unsaved changes" means the draft actually differs from what is saved (not merely "edit mode is on").
  const editable = (r: Runbook | null) =>
    JSON.stringify(
      r
        ? {
            title: (r.title || '').trim(),
            description: r.description || '',
            category: r.category || '',
            product_area: r.product_area || '',
            components: r.components || '',
            form_type: r.form_type || '',
            ticket_type: r.ticket_type || '',
            source_url: r.source_url || '',
            steps: (r.steps || []).map((st) => [st.step_title || '', st.instruction || '', st.command || '', st.expected_output || '', st.warning || '', st.notes || '']),
          }
        : null
    );
  const dirty = isEditing && !!draft && !!runbook && editable(draft) !== editable(runbook);

  // Closing plays a short exit animation first.
  const startClose = useCallback(() => {
    if (closing) return;
    setClosing(true);
    window.setTimeout(onClose, EXIT_MS);
  }, [closing, onClose]);

  // Backdrop clicks and the like never dismiss while editing, so a stray click cannot throw away a draft.
  const requestClose = useCallback(() => {
    if (isEditing) return;
    startClose();
  }, [isEditing, startClose]);

  // Leaving the editor (X, Discard, Escape): the ONE place that decides whether to ask. Nothing changed -> leave at once; otherwise the
  // same confirmation opens and nothing is discarded until "Discard Changes" is pressed.
  const exitEditing = (then: 'close' | 'discard') => {
    if (runbook) setDraft(JSON.parse(JSON.stringify(runbook)));
    setIsEditing(false);
    setError(null);
    if (then === 'close') startClose();
  };
  const attemptExit = (then: 'close' | 'discard') => {
    if (dirty) setPendingExit(then);
    else exitEditing(then);
  };

  const nestedOpen = showDeleteConfirm || pendingExit !== null;

  // Escape: closes the dialog, or - while editing - goes through the same unsaved-changes check as the X button.
  useEffect(() => {
    if (!runbookId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || nestedOpen) return;
      e.preventDefault();
      if (isEditing) attemptExit('close');
      else requestClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  // A reload or tab close would lose the draft too.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  // While open: the page behind does not scroll, focus moves into the dialog, and goes back to what opened it afterwards.
  useEffect(() => {
    if (!runbookId) return;
    const opener = document.activeElement as HTMLElement | null;
    const scrollbar = window.innerWidth - document.documentElement.clientWidth;
    const prevOverflow = document.body.style.overflow;
    const prevPadding = document.body.style.paddingRight;
    document.body.style.overflow = 'hidden';
    if (scrollbar > 0) document.body.style.paddingRight = `${scrollbar}px`;
    dialogRef.current?.focus();
    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.style.paddingRight = prevPadding;
      opener?.focus?.();
    };
  }, [runbookId]);

  // Keep Tab inside the dialog.
  const onOverlayKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== 'Tab' || nestedOpen || !dialogRef.current) return;
    const items = Array.from(dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null);
    if (items.length === 0) {
      e.preventDefault();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || active === dialogRef.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    }
  };

  if (!runbookId) return null;

  const handleStartEdit = () => {
    if (runbook) {
      // Deep clone to isolate local draft edits
      setDraft(JSON.parse(JSON.stringify(runbook)));
      setIsEditing(true);
      setError(null);
    }
  };

  const handleDraftChange = (field: keyof Runbook, value: any) => {
    if (!draft) return;
    setDraft({ ...draft, [field]: value });
  };

  const handleStepChange = (index: number, field: keyof RunbookStep, value: any) => {
    if (!draft || !draft.steps) return;
    const updatedSteps = [...draft.steps];
    updatedSteps[index] = { ...updatedSteps[index], [field]: value };
    setDraft({ ...draft, steps: updatedSteps });
  };

  const handleAddStep = () => {
    if (!draft) return;
    const currentSteps = draft.steps || [];
    const newStep: RunbookStep = {
      id: `new-${Date.now()}`,
      runbook_id: draft.id,
      step_number: currentSteps.length + 1,
      step_title: `Step ${currentSteps.length + 1}`,
      command: '',
      instruction: '',
      warning: '',
      notes: '',
      expected_output: '',
      if_unexpected: '',
      created_at: new Date().toISOString(),
    };
    setDraft({ ...draft, steps: [...currentSteps, newStep] });
  };

  const handleRemoveStep = (index: number) => {
    if (!draft || !draft.steps) return;
    const filtered = draft.steps.filter((_, i) => i !== index);
    const renumbered = filtered.map((s, idx) => ({ ...s, step_number: idx + 1 }));
    setDraft({ ...draft, steps: renumbered });
  };

  const handleMoveStep = (index: number, direction: 'up' | 'down') => {
    if (!draft || !draft.steps) return;
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= draft.steps.length) return;

    const copy = [...draft.steps];
    const temp = copy[index];
    copy[index] = copy[targetIndex];
    copy[targetIndex] = temp;
    const renumbered = copy.map((s, idx) => ({ ...s, step_number: idx + 1 }));
    setDraft({ ...draft, steps: renumbered });
  };

  const handleSaveChanges = async () => {
    if (!draft || !runbookId) return;
    if (!draft.title.trim()) {
      setError('Runbook Title cannot be empty.');
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const updated = await api.updateRunbook(runbookId, {
        title: draft.title.trim(),
        description: draft.description || undefined,
        category: draft.category || undefined,
        product_area: draft.product_area || undefined,
        components: draft.components || undefined,
        form_type: draft.form_type || undefined,
        ticket_type: draft.ticket_type || undefined,
        source_url: draft.source_url || undefined,
        steps: (draft.steps || []).map((s, idx) => ({
          step_number: idx + 1,
          step_title: s.step_title || undefined,
          command: s.command || undefined,
          instruction: s.instruction || undefined,
          warning: s.warning || undefined,
          notes: s.notes || undefined,
          expected_output: s.expected_output || undefined,
        })),
      });

      setRunbook(updated);
      setDraft(updated);
      setIsEditing(false);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2500);

      if (onRunbookUpdated) {
        onRunbookUpdated();
      }
    } catch (err: any) {
      setError(err.message || 'Failed to save changes');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRunbook = async () => {
    if (!runbookId) return;
    setDeleting(true);
    try {
      await api.deleteRunbook(runbookId);
      if (onRunbookUpdated) {
        onRunbookUpdated();
      }
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to delete runbook');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      ref={overlayRef}
      onKeyDown={onOverlayKeyDown}
      onMouseDown={(e) => {
        pressedOnOverlay.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        // Only a press AND release on the dimmed backdrop itself closes it: clicks inside the dialog, or a text selection that ends
        // outside it, do not.
        if (e.target === e.currentTarget && pressedOnOverlay.current) requestClose();
        pressedOnOverlay.current = false;
      }}
      className={cn(
        'fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-scrim backdrop-blur-xs',
        closing ? 'animate-fade-out' : 'animate-fade-in'
      )}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="runbook-dialog-title"
        tabIndex={-1}
        className={cn(
          'bg-surface border border-line rounded-xl w-full max-w-4xl max-h-[92vh] flex flex-col shadow-modal overflow-hidden outline-none',
          closing ? 'animate-scale-out' : 'animate-scale-in'
        )}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 sm:px-6 py-4 border-b border-line bg-surface-subtle">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-2xs font-mono uppercase tracking-wider text-brand-ink font-semibold">
                {isEditing ? 'Editing Runbook' : 'Official ATI Operations Runbook'}
              </span>
              {isEditing && (
                <span className="px-2 py-0.5 rounded text-2xs font-semibold bg-warning-subtle text-warning-ink border border-warning-border">
                  Unsaved Draft
                </span>
              )}
            </div>
            <h2 id="runbook-dialog-title" className="text-xl font-semibold text-ink mt-1 leading-snug break-words">
              {isEditing ? draft?.title || 'Edit Runbook' : runbook?.title || 'Loading runbook...'}
            </h2>
            {!isEditing && runbook && (
              <VerifyControl
                className="mt-2"
                verified={runbook.is_verified}
                busy={verifier.busyId === runbook.id}
                onToggle={() => verifier.toggle(runbook)}
              />
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {!isEditing && runbook && (
              <button
                onClick={handleStartEdit}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border border-line bg-surface text-ink-muted hover:border-line-strong hover:text-ink text-sm font-medium cursor-pointer"
                title="Edit runbook and steps manually"
              >
                <Edit3 className="w-3.5 h-3.5 text-brand-ink" />
                <span>Edit Procedure</span>
              </button>
            )}
            <button
              onClick={() => (isEditing ? attemptExit('close') : requestClose())}
              aria-label="Close"
              className="p-1.5 rounded-md text-ink-subtle hover:text-ink hover:bg-surface-hover cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div ref={bodyRef} className="flex-1 scroll-area p-5 sm:p-6 space-y-6">
          {saveSuccess && (
            <div className="p-3 rounded-lg bg-success-subtle border border-success-border text-success-ink text-sm flex items-center gap-2 animate-fade-in">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Runbook updated.{runbook && !runbook.is_verified ? ' Its verification was cleared; tick it again once the changes are checked.' : ''}</span>
            </div>
          )}

          {(error || verifier.error) && (
            <div role="alert" className="p-3 rounded-lg bg-danger-subtle border border-danger-border text-danger-ink text-sm flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error || verifier.error}</span>
            </div>
          )}

          {loading && (
            <div className="py-12 flex flex-col items-center justify-center gap-2 text-sm text-ink-subtle">
              <Loader2 className="w-5 h-5 animate-spin text-brand" />
              <span>Loading procedure steps from database...</span>
            </div>
          )}

          {/* EDIT MODE */}
          {isEditing && draft && (
            <div className="space-y-6 animate-in fade-in duration-100">
              {/* Draft Notice */}
              <div className="p-3 rounded-lg border border-sky-200 dark:border-sky-900/60 bg-sky-50/60 dark:bg-sky-950/30 text-xs text-sky-900 dark:text-sky-200 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-sky-600 shrink-0" />
                <span>
                  <strong>Manual Edit Mode:</strong> Modify instructions, commands, warnings, or add/delete steps. Changes will NOT take effect until you click <strong>Save Changes</strong> below. Saving changes to a verified runbook clears its verification until you tick it again.
                </span>
              </div>

              {/* Metadata Form */}
              <div className="space-y-3">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Runbook Information
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  <div className="md:col-span-3">
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Runbook Title *
                    </label>
                    <input
                      type="text"
                      value={draft.title}
                      onChange={(e) => handleDraftChange('title', e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-surface dark:bg-slate-800 text-ink dark:text-slate-100 font-semibold"
                    />
                  </div>

                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Category
                    </label>
                    <input
                      type="text"
                      value={draft.category || ''}
                      onChange={(e) => handleDraftChange('category', e.target.value)}
                      placeholder="e.g. Software, Hardware"
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-surface dark:bg-slate-800 text-ink dark:text-slate-100"
                    />
                  </div>

                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Product Area
                    </label>
                    <input
                      type="text"
                      value={draft.product_area || ''}
                      onChange={(e) => handleDraftChange('product_area', e.target.value)}
                      placeholder="e.g. Map, Streamlit, Sensor"
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-surface dark:bg-slate-800 text-ink dark:text-slate-100"
                    />
                  </div>

                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Components
                    </label>
                    <input
                      type="text"
                      value={draft.components || ''}
                      onChange={(e) => handleDraftChange('components', e.target.value)}
                      placeholder="e.g. Lidar, Battery, Delfino"
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-surface dark:bg-slate-800 text-ink dark:text-slate-100"
                    />
                  </div>

                  <div className="md:col-span-3">
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Card summary (optional)
                    </label>
                    <textarea
                      rows={2}
                      value={draft.description || ''}
                      onChange={(e) => handleDraftChange('description', e.target.value)}
                      placeholder="Short text shown on the card"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-surface dark:bg-slate-800 text-ink dark:text-slate-100"
                    />
                  </div>
                </div>
              </div>

              {/* Steps Manager */}
              <div className="space-y-4 pt-4 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Troubleshooting Steps ({draft.steps?.length || 0})
                  </h4>
                  <button
                    type="button"
                    onClick={handleAddStep}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-50 dark:bg-sky-950 text-sky-600 dark:text-sky-400 border border-sky-200 dark:border-sky-800 text-xs font-medium hover:bg-sky-100 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Step</span>
                  </button>
                </div>

                <div className="space-y-4">
                  {draft.steps && draft.steps.length > 0 ? (
                    draft.steps.map((step, idx) => (
                      <div
                        key={step.id || idx}
                        className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30 space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="w-6 h-6 rounded-full bg-sky-600 text-white font-semibold text-xs flex items-center justify-center shrink-0">
                              {step.step_number}
                            </span>
                            <input
                              type="text"
                              value={step.step_title || ''}
                              onChange={(e) => handleStepChange(idx, 'step_title', e.target.value)}
                              placeholder={`Step ${step.step_number} Title`}
                              className="px-2.5 py-1 text-xs rounded border border-slate-300 dark:border-slate-700 bg-surface dark:bg-slate-800 text-ink dark:text-slate-100 font-semibold w-64 md:w-80"
                            />
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => handleMoveStep(idx, 'up')}
                              className="p-1 text-slate-400 hover:text-slate-600 disabled:opacity-30 cursor-pointer"
                              title="Move Up"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === draft.steps!.length - 1}
                              onClick={() => handleMoveStep(idx, 'down')}
                              className="p-1 text-slate-400 hover:text-slate-600 disabled:opacity-30 cursor-pointer"
                              title="Move Down"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveStep(idx)}
                              className="p-1 text-red-400 hover:text-red-600 cursor-pointer ml-1"
                              title="Delete Step"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="space-y-2 text-xs">
                          <div>
                            <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-0.5">
                              Instruction / Procedure Checklist
                            </label>
                            <textarea
                              rows={2}
                              value={step.instruction || ''}
                              onChange={(e) => handleStepChange(idx, 'instruction', e.target.value)}
                              placeholder="Step instructions for the intern/technician..."
                              className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-surface dark:bg-slate-800 text-ink dark:text-slate-100"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-0.5 font-mono">
                              Terminal Command (optional)
                            </label>
                            <input
                              type="text"
                              value={step.command || ''}
                              onChange={(e) => handleStepChange(idx, 'command', e.target.value)}
                              placeholder="$ command --flag"
                              className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-slate-900 text-sky-300 font-mono text-xs"
                            />
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                            <div>
                              <label className="block text-[11px] font-medium text-success-ink mb-0.5">Expected result (optional)</label>
                              <input
                                type="text"
                                value={step.expected_output || ''}
                                onChange={(e) => handleStepChange(idx, 'expected_output', e.target.value)}
                                className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-surface dark:bg-slate-800 text-ink dark:text-slate-100"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-1 gap-2">
                            <div>
                              <label className="block text-[11px] font-medium text-amber-700 dark:text-amber-400 mb-0.5">
                                Safety note (optional)
                              </label>
                              <textarea
                                rows={2}
                                value={step.warning || ''}
                                onChange={(e) => handleStepChange(idx, 'warning', e.target.value)}
                                placeholder="Only when the command needs caution"
                                className="w-full px-2.5 py-1.5 rounded border border-amber-300 dark:border-amber-800/60 bg-amber-50/40 dark:bg-amber-950/20 text-ink dark:text-slate-100"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-0.5">
                                Helpful notes / shortcuts (optional)
                              </label>
                              <textarea
                                rows={4}
                                value={step.notes || ''}
                                onChange={(e) => handleStepChange(idx, 'notes', e.target.value)}
                                placeholder={'One per line. "# Heading" starts a group (Terminal, Vim...). Use `key` for keys.'}
                                className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-surface dark:bg-slate-800 text-ink dark:text-slate-100"
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-slate-500 italic">No steps added yet. Click "+ Add Step" to add one.</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* VIEW MODE */}
          {!isEditing && runbook && !loading && <RunbookView runbook={runbook} />}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-3.5 border-t border-line bg-surface-subtle">
          {isEditing ? (
            <>
              <button
                type="button"
                onClick={() => attemptExit('discard')}
                className="px-4 py-2 text-sm font-medium text-ink-muted hover:text-ink cursor-pointer"
              >
                Discard
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveChanges}
                className="inline-flex items-center gap-2 h-9 px-5 rounded-md bg-brand text-brand-fg hover:bg-brand-hover disabled:opacity-50 text-sm font-medium cursor-pointer"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>Save Changes</span>
              </button>
            </>
          ) : (
            <>
              <div className="flex items-center gap-3">
                <button
                  onClick={requestClose}
                  className="px-4 py-2 text-sm font-medium text-ink-muted hover:text-ink cursor-pointer"
                >
                  Close
                </button>
                {!showDeleteConfirm && runbook && (
                  <button
                    onClick={() => setShowDeleteConfirm(true)}
                    className="p-1.5 rounded-md text-ink-subtle hover:text-danger hover:bg-danger-subtle cursor-pointer"
                    title="Delete Runbook"
                    aria-label="Delete runbook"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
              {runbook && onAskAboutRunbook && (
                <button
                  onClick={() => {
                    onAskAboutRunbook(runbook.title);
                    onClose();
                  }}
                  className="inline-flex items-center gap-2 h-9 px-4 rounded-md bg-brand text-brand-fg hover:bg-brand-hover text-sm font-medium cursor-pointer"
                >
                  <Bot className="w-4 h-4" />
                  <span className="sm:hidden whitespace-nowrap">Ask Assistant</span>
                  <span className="hidden sm:inline whitespace-nowrap">Ask Assistant About This</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Unsaved changes: shared by X, Discard and Escape. "Keep Editing" (the default) changes nothing. */}
      <ConfirmModal
        isOpen={pendingExit !== null}
        title="Discard unsaved changes?"
        message="You have made changes to this runbook that haven't been saved. Are you sure you want to discard them?"
        cancelLabel="Keep Editing"
        confirmLabel="Discard Changes"
        icon={<PencilOff className="w-4 h-4" />}
        onClose={() => setPendingExit(null)}
        onConfirm={() => {
          const then = pendingExit;
          setPendingExit(null);
          if (then) exitEditing(then);
        }}
      />

      {/* Double-Check Permanent Deletion Modal */}
      <DeleteConfirmModal
        isOpen={showDeleteConfirm}
        itemName={runbook?.title || 'Runbook'}
        itemType="runbook and all associated steps"
        loading={deleting}
        onConfirm={handleDeleteRunbook}
        onClose={() => setShowDeleteConfirm(false)}
      />

    </div>
  );
};
