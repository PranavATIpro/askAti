import React from 'react';
import { AlertTriangle, CheckCircle2, Lightbulb } from 'lucide-react';
import { Runbook } from '../../types';
import { CommandBlock } from '../chat/CommandBlock';

// A runbook is its steps. Each step reads top to bottom:
//   what to do -> command (own code box, with Copy) -> helpful notes / shortcuts -> expected result -> safety note
// Nothing else is drawn (no overview, objective, prerequisites, rollback, notes, source or audit lines).

const lines = (text?: string | null): string[] => (text || '').split('\n').map((l) => l.trim()).filter(Boolean);
const isFlag = (line: string) => /^needs confirmation/i.test(line);

// `like this` spans become key / code chips.
const Inline: React.FC<{ text: string }> = ({ text }) => (
  <>
    {text.split(/(`[^`]+`)/g).map((part, i) =>
      part.startsWith('`') && part.endsWith('`') && part.length > 2 ? (
        <kbd key={i} className="mx-0.5 px-1.5 py-px rounded-sm border border-line-strong bg-surface-subtle font-mono text-xs text-ink whitespace-nowrap">
          {part.slice(1, -1)}
        </kbd>
      ) : (
        <React.Fragment key={i}>{part}</React.Fragment>
      )
    )}
  </>
);

interface Group {
  title: string | null;
  items: string[];
}

// "# Heading" starts a group (Terminal, Vim, SCP ...), so shortcuts of different tools are never mixed together.
function parseNotes(text?: string | null): Group[] {
  const groups: Group[] = [];
  let current: Group = { title: null, items: [] };
  for (const raw of (text || '').split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith('# ')) {
      if (current.items.length) groups.push(current);
      current = { title: line.slice(2), items: [] };
    } else current.items.push(line);
  }
  if (current.items.length) groups.push(current);
  return groups;
}

const HelperNotes: React.FC<{ text: string }> = ({ text }) => {
  const groups = parseNotes(text);
  if (!groups.length) return null;
  return (
    <div className="rounded-md border border-line bg-surface-subtle px-3 py-2.5 space-y-2.5">
      <div className="flex items-center gap-1.5 text-2xs font-semibold uppercase tracking-wider text-ink-muted">
        <Lightbulb className="w-3.5 h-3.5 text-ink-subtle" />
        Helpful notes
      </div>
      {groups.map((g, gi) => {
        // Consecutive "1. ..." lines form a numbered list; everything else is a bullet, so a group can hold both.
        const runs: { numbered: boolean; items: string[] }[] = [];
        for (const it of g.items) {
          const numbered = /^\d+\.\s/.test(it);
          const last = runs[runs.length - 1];
          if (last && last.numbered === numbered) last.items.push(it);
          else runs.push({ numbered, items: [it] });
        }
        return (
          <div key={gi} className="space-y-1">
            {g.title && <div className="text-xs font-semibold text-ink">{g.title}</div>}
            {runs.map((run, ri) =>
              run.numbered ? (
                <ol key={ri} className="space-y-1 text-sm text-ink-muted leading-relaxed">
                  {run.items.map((it, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="text-ink-subtle tabular-nums shrink-0">{i + 1}.</span>
                      <span><Inline text={it.replace(/^\d+\.\s/, '')} /></span>
                    </li>
                  ))}
                </ol>
              ) : (
                <ul key={ri} className="space-y-1 text-sm text-ink-muted leading-relaxed">
                  {run.items.map((it, i) =>
                    isFlag(it) ? (
                      <li key={i} className="flex gap-2 text-warning-ink">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-1" />
                        <span>{it}</span>
                      </li>
                    ) : (
                      <li key={i} className="flex gap-2">
                        <span className="mt-[0.6em] size-1 rounded-full bg-ink-subtle shrink-0" />
                        <span><Inline text={it} /></span>
                      </li>
                    )
                  )}
                </ul>
              )
            )}
          </div>
        );
      })}
    </div>
  );
};

export const RunbookView: React.FC<{ runbook: Runbook }> = ({ runbook }) => {
  const steps = runbook.steps || [];
  const open = lines(runbook.optional_notes); // only the open "Needs confirmation" items are kept in this field

  return (
    <div className="space-y-5">
      {open.length > 0 && (
        <div className="rounded-md border border-warning-border bg-warning-subtle px-3 py-2 space-y-1">
          {open.map((it, i) => (
            <p key={i} className="flex gap-2 text-sm text-warning-ink leading-relaxed">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{it}</span>
            </p>
          ))}
        </div>
      )}

      <h4 className="text-sm font-semibold text-ink">Troubleshooting steps</h4>
      {steps.length === 0 && <p className="text-sm text-ink-subtle italic">No steps documented for this runbook.</p>}

      <ol className="space-y-4">
        {steps.map((step) => (
          <li key={step.id} className="rounded-lg border border-line bg-surface p-4 space-y-3 shadow-raised">
            <div className="flex items-start gap-3">
              <span className="inline-flex items-center justify-center size-7 rounded-full bg-brand-subtle text-brand-ink border border-brand-border font-semibold text-xs shrink-0">
                {step.step_number}
              </span>
              <div className="min-w-0 flex-1">
                <h5 className="text-sm font-semibold text-ink leading-snug pt-1">{step.step_title || `Step ${step.step_number}`}</h5>
                {step.instruction && <p className="text-sm text-ink-muted whitespace-pre-line mt-1 leading-relaxed">{step.instruction}</p>}
              </div>
            </div>

            <div className="pl-10 space-y-2.5">
              {step.command && <CommandBlock command={step.command} />}
              {step.notes && <HelperNotes text={step.notes} />}

              {step.expected_output && (
                <div className="flex gap-2.5 rounded-md border-l-[3px] border-success bg-success-subtle px-3 py-2">
                  <CheckCircle2 className="w-4 h-4 text-success-ink shrink-0 mt-0.5" />
                  <div className="text-sm">
                    <span className="block text-2xs font-semibold uppercase tracking-wider text-success-ink">Expected result</span>
                    <p className="text-ink-muted leading-relaxed whitespace-pre-line">{step.expected_output}</p>
                  </div>
                </div>
              )}

              {step.warning && (
                <div className="flex gap-2.5 rounded-md border border-warning-border bg-warning-subtle px-3 py-2">
                  <AlertTriangle className="w-4 h-4 text-warning-ink shrink-0 mt-0.5" />
                  <div className="text-sm">
                    <span className="block text-2xs font-semibold uppercase tracking-wider text-warning-ink">Safety note</span>
                    {lines(step.warning).map((w, i) => (
                      <p key={i} className="text-warning-ink leading-relaxed">{w}</p>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
};
