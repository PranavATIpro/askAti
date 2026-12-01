import { Moon, Sun } from '@phosphor-icons/react';
import { cn } from '../../lib/utils';

// The sun or moon button (Watchtower's ThemeToggle). The icon shows the theme on screen and the label says what a press does.
export function ThemeToggle({ isDark, onToggle, className }: { isDark: boolean; onToggle: () => void; className?: string }) {
  const label = isDark ? 'Switch to light theme' : 'Switch to dark theme';
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onToggle}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-md p-2 text-ink-muted cursor-pointer border-none bg-transparent outline-none',
        'transition-colors duration-fast hover:bg-surface-hover hover:text-ink focus-ring',
        className,
      )}
    >
      {isDark ? <Moon size={18} weight="fill" aria-hidden="true" /> : <Sun size={18} weight="fill" aria-hidden="true" />}
    </button>
  );
}
