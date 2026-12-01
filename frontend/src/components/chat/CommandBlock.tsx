import React, { useState } from 'react';
import { Copy, Check, Terminal } from 'lucide-react';

interface CommandBlockProps {
  command: string;
  title?: string | null;
  instruction?: string | null;
}

// A tiny shell highlighter: enough to tell flags, <placeholders>, strings, comments and sudo apart. Every colour is a theme token, so it
// reads in both themes. Display only: Copy always copies the raw command.
const TOKEN = /(#.*$)|("[^"]*"|'[^']*')|(<[^>\s][^>]*>)|(\s--?[A-Za-z][\w-]*)|(\bsudo\b)/g;

function highlight(line: string): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  TOKEN.lastIndex = 0;
  while ((m = TOKEN.exec(line)) !== null) {
    if (m.index > last) out.push(line.slice(last, m.index));
    const cls = m[1] ? 'text-ink-subtle italic' : m[2] ? 'text-success-ink' : m[3] ? 'text-warning-ink' : m[4] ? 'text-brand-ink' : 'text-danger-ink font-semibold';
    out.push(<span key={m.index} className={cls}>{m[0]}</span>);
    last = m.index + m[0].length;
  }
  if (last < line.length) out.push(line.slice(last));
  return out;
}

export const CommandBlock: React.FC<CommandBlockProps> = ({ command, title, instruction }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy command:', err);
    }
  };

  return (
    <div className="my-2 rounded-lg border border-line-strong bg-surface-subtle overflow-hidden">
      <div className="flex items-center justify-between px-3 py-1.5 bg-surface-sunken/60 border-b border-line text-xs text-ink-muted">
        <div className="flex items-center gap-1.5 min-w-0">
          <Terminal className="w-3.5 h-3.5 text-brand-ink shrink-0" />
          <span className="font-semibold text-ink-muted truncate">{title || 'Command'}</span>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="flex items-center gap-1 px-2 py-0.5 rounded-sm border border-line bg-surface text-xs text-ink-muted hover:text-ink hover:border-line-strong cursor-pointer shrink-0"
          title="Copy command to clipboard"
          aria-label="Copy command"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-success-ink" />
              <span className="text-success-ink font-medium">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-3 overflow-x-auto font-mono text-xs leading-relaxed text-ink whitespace-pre">
        <code>
          {command.split('\n').map((line, i, all) => (
            <React.Fragment key={i}>
              {highlight(line)}
              {i < all.length - 1 ? '\n' : null}
            </React.Fragment>
          ))}
        </code>
      </pre>
      {instruction && (
        <div className="px-3 py-1.5 text-xs text-ink-muted bg-surface-subtle border-t border-line">
          <span className="font-medium text-ink">Purpose: </span>{instruction}
        </div>
      )}
    </div>
  );
};
