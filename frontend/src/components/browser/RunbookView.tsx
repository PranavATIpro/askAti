import React from 'react';
import {
  AlertTriangle,
  BookOpenCheck,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  Info,
  Link2,
  ListChecks,
  RotateCcw,
  ShieldAlert,
  Target,
  Wrench,
  HelpCircle,
} from 'lucide-react';
import { Runbook } from '../../types';
import { CommandBlock } from '../chat/CommandBlock';
import { cn } from '../../lib/utils';

// Read-only view of a runbook in the standard documentation order: overview, objective, prerequisites, procedure, verification, safety,
// rollback, notes, related. A section with no content is not drawn. Each kind of text has one look, built only from theme tokens:
//   instruction = plain text      command = code block      expected result = green rail      what to check = neutral rail
//   warning = amber box           critical safety = red box notes = grey box (a "Needs confirmation" line is amber)

const toLines = (text?: string | null): string[] =>
  (text || '').split('\n').map((l) => l.replace(/^\s*[-•*]\s*/, '').trim()).filter(Boolean);

const isFlag = (line: string) => /^needs confirmation/i.test(line);

const SectionHeading: React.FC<{ icon: React.ReactNode; title: string }> = ({ icon, title }) => (
  <h4 className="flex items-center gap-2 text-sm font-semibold text-ink">
    <span className="text-ink-subtle">{icon}</span>
    {title}
  </h4>
);

const Bullets: React.FC<{ items: string[]; marker?: string }> = ({ items, marker = 'bg-ink-subtle' }) => (
  <ul className="space-y-1.5">
    {items.map((it, i) => (
      <li key={i} className="flex gap-2.5 text-sm text-ink-muted leading-relaxed">
        <span className={cn('mt-[0.55em] size-1.5 rounded-full shrink-0', marker)} />
        <span>{it}</span>
      </li>
    ))}
  </ul>
);

interface Props {
  runbook: Runbook;
  verificationPanel: React.ReactNode;
  onOpenRelated?: (title: string) => void;
}

export const RunbookView: React.FC<Props> = ({ runbook, verificationPanel, onOpenRelated }) => {
  const prerequisites = toLines(runbook.prerequisites);
  const verification = toLines(runbook.verification_steps);
  const safety = toLines(runbook.safety_notes);
  const notes = toLines(runbook.optional_notes);
  const related = toLines(runbook.related_runbooks);
  const rollback = (runbook.rollback || '').trim();
  const steps = runbook.steps || [];

  return (
    <div className="space-y-7">
      {/* Metadata */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {runbook.product_area && <span className="px-2 py-1 rounded-md bg-surface-subtle border border-line text-ink-muted font-medium">Area: {runbook.product_area}</span>}
        {runbook.category && <span className="px-2 py-1 rounded-md bg-surface-subtle border border-line text-ink-muted font-medium">Category: {runbook.category}</span>}
        {runbook.ticket_type && <span className="px-2 py-1 rounded-md bg-surface-subtle border border-line text-ink-muted font-medium">Type: {runbook.ticket_type}</span>}
        {runbook.components && <span className="px-2 py-1 rounded-md bg-brand-subtle border border-brand-border text-brand-ink font-medium">Component: {runbook.components}</span>}
        {runbook.source_url && (
          <a href={runbook.source_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-surface-subtle border border-line text-ink-muted hover:text-ink font-medium">
            <span>Notion Source</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        )}
      </div>

      {verificationPanel}

      {runbook.description && (
        <section className="space-y-2">
          <SectionHeading icon={<BookOpenCheck className="w-4 h-4" />} title="Overview" />
          <p className="text-sm text-ink-muted leading-relaxed">{runbook.description}</p>
        </section>
      )}

      {runbook.objective && (
        <section className="space-y-2">
          <SectionHeading icon={<Target className="w-4 h-4" />} title="Objective" />
          <p className="text-sm text-ink-muted leading-relaxed">{runbook.objective}</p>
        </section>
      )}

      {prerequisites.length > 0 && (
        <section className="space-y-2">
          <SectionHeading icon={<ClipboardList className="w-4 h-4" />} title="Prerequisites" />
          <Bullets items={prerequisites} />
        </section>
      )}

      {/* Procedure */}
      <section className="space-y-3">
        <SectionHeading icon={<Wrench className="w-4 h-4" />} title={`Troubleshooting steps (${steps.length})`} />
        {steps.length === 0 && <p className="text-sm text-ink-subtle italic">No detailed steps documented for this runbook.</p>}
        <ol className="space-y-3">
          {steps.map((step) => (
            <li key={step.id} className="rounded-lg border border-line bg-surface p-4 space-y-3 shadow-raised">
              <div className="flex items-start gap-3">
                <span className="inline-flex items-center justify-center size-7 rounded-full bg-brand-subtle text-brand-ink border border-brand-border font-semibold text-xs shrink-0 mt-0.5">
                  {step.step_number}
                </span>
                <div className="flex-1 min-w-0">
                  <h5 className="text-sm font-semibold text-ink">{step.step_title || `Step ${step.step_number}`}</h5>
                  {step.instruction && <p className="text-sm text-ink-muted whitespace-pre-line mt-1 leading-relaxed">{step.instruction}</p>}
                </div>
              </div>

              <div className="pl-10 space-y-2.5">
                {step.command && <CommandBlock command={step.command} />}

                {step.expected_output && (
                  <div className="flex gap-2.5 rounded-md border-l-[3px] border-success bg-success-subtle px-3 py-2">
                    <CheckCircle2 className="w-4 h-4 text-success-ink shrink-0 mt-0.5" />
                    <div className="text-sm">
                      <span className="block text-2xs font-semibold uppercase tracking-wider text-success-ink">Expected result</span>
                      <p className="text-ink-muted leading-relaxed whitespace-pre-line">{step.expected_output}</p>
                    </div>
                  </div>
                )}

                {step.if_unexpected && (
                  <div className="flex gap-2.5 rounded-md border-l-[3px] border-line-strong bg-surface-subtle px-3 py-2">
                    <HelpCircle className="w-4 h-4 text-ink-subtle shrink-0 mt-0.5" />
                    <div className="text-sm">
                      <span className="block text-2xs font-semibold uppercase tracking-wider text-ink-muted">If this is not what you see</span>
                      <p className="text-ink-muted leading-relaxed whitespace-pre-line">{step.if_unexpected}</p>
                    </div>
                  </div>
                )}

                {step.warning && (
                  <div className="flex gap-2.5 rounded-md border border-warning-border bg-warning-subtle px-3 py-2">
                    <AlertTriangle className="w-4 h-4 text-warning-ink shrink-0 mt-0.5" />
                    <div className="text-sm">
                      <span className="block text-2xs font-semibold uppercase tracking-wider text-warning-ink">Warning</span>
                      <p className="text-warning-ink leading-relaxed">{step.warning}</p>
                    </div>
                  </div>
                )}

                {step.notes && (
                  <div className="flex gap-2.5 rounded-md border border-line bg-surface-subtle px-3 py-2">
                    <Info className="w-4 h-4 text-ink-subtle shrink-0 mt-0.5" />
                    <div className="text-sm">
                      <span className="block text-2xs font-semibold uppercase tracking-wider text-ink-muted">Note</span>
                      <p className="text-ink-muted leading-relaxed whitespace-pre-line">{step.notes}</p>
                    </div>
                  </div>
                )}
              </div>
            </li>
          ))}
        </ol>
      </section>

      {verification.length > 0 && (
        <section className="space-y-2">
          <SectionHeading icon={<ListChecks className="w-4 h-4" />} title="Verification" />
          <div className="rounded-lg border border-success-border bg-success-subtle px-4 py-3">
            <Bullets items={verification} marker="bg-success" />
          </div>
        </section>
      )}

      {safety.length > 0 && (
        <section className="space-y-2">
          <SectionHeading icon={<ShieldAlert className="w-4 h-4" />} title="Safety and precautions" />
          <div className="rounded-lg border border-danger-border bg-danger-subtle px-4 py-3">
            <ul className="space-y-1.5">
              {safety.map((it, i) => (
                <li key={i} className="flex gap-2.5 text-sm text-danger-ink leading-relaxed">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{it}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {rollback && (
        <section className="space-y-2">
          <SectionHeading icon={<RotateCcw className="w-4 h-4" />} title="Rollback / recovery" />
          <p className="text-sm text-ink-muted leading-relaxed whitespace-pre-line">{rollback}</p>
        </section>
      )}

      {notes.length > 0 && (
        <section className="space-y-2">
          <SectionHeading icon={<Info className="w-4 h-4" />} title="Notes" />
          <div className="rounded-lg border border-line bg-surface-subtle px-4 py-3 space-y-1.5">
            {notes.map((it, i) =>
              isFlag(it) ? (
                <p key={i} className="flex gap-2.5 text-sm text-warning-ink leading-relaxed rounded-md bg-warning-subtle border border-warning-border px-2.5 py-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{it}</span>
                </p>
              ) : (
                <p key={i} className="flex gap-2.5 text-sm text-ink-muted leading-relaxed">
                  <span className="mt-[0.55em] size-1.5 rounded-full shrink-0 bg-ink-subtle" />
                  <span>{it}</span>
                </p>
              )
            )}
          </div>
        </section>
      )}

      {related.length > 0 && (
        <section className="space-y-2">
          <SectionHeading icon={<Link2 className="w-4 h-4" />} title="Related runbooks" />
          <div className="flex flex-wrap gap-2">
            {related.map((title) => (
              <button
                key={title}
                type="button"
                onClick={() => onOpenRelated?.(title)}
                className="px-2.5 py-1 rounded-md border border-line bg-surface text-sm text-brand-ink hover:border-brand-border hover:bg-brand-subtle cursor-pointer"
              >
                {title}
              </button>
            ))}
          </div>
        </section>
      )}

      {runbook.source_reference && (
        <p className="text-xs text-ink-subtle leading-relaxed border-t border-line pt-3">
          <span className="font-medium text-ink-muted">Source: </span>
          {runbook.source_reference}
        </p>
      )}
    </div>
  );
};
