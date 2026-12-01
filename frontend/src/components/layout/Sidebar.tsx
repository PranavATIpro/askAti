import React, { useEffect, useState } from 'react';
import { BookOpenText, Plus, SidebarSimple } from '@phosphor-icons/react';
import { AtiLogo } from './AtiLogo';
import { ThemeToggle } from './ThemeToggle';
import { cn } from '../../lib/utils';

// Watchtower's sidebar frame (224px rail, 68px folded, hairline border, ATI logo row) with only the two essentials: New Chat, the primary
// action, and Knowledge Base. The ATI logo returns to the current chat. The theme toggle sits alone at the bottom.

interface SidebarProps {
  activeTab: 'chat' | 'browser';
  onTabChange: (tab: 'chat' | 'browser') => void;
  onNewConversation: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
  totalRunbooks: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onTabChange,
  onNewConversation,
  isDark,
  onToggleTheme,
  totalRunbooks,
}) => {
  // Below 1024px wide the sidebar starts folded to its rail, so the page gets the room (as in Watchtower).
  const [collapsed, setCollapsed] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(max-width: 1023px)').matches
  );

  // Getting narrow folds it (growing back does not unfold it: a person who folded it keeps it folded), as in Watchtower.
  useEffect(() => {
    const narrow = window.matchMedia('(max-width: 1023px)');
    const onChange = (e: MediaQueryListEvent) => e.matches && setCollapsed(true);
    narrow.addEventListener('change', onChange);
    return () => narrow.removeEventListener('change', onChange);
  }, []);

  const browserActive = activeTab === 'browser';

  // Labels fade in after the width has started to open, so text never pops in over a half-open rail.
  const label = 'animate-fade-in [animation-delay:80ms] whitespace-nowrap';

  return (
    <aside
      className={cn(
        'shrink-0 border-r border-line bg-surface flex flex-col h-full select-none overflow-hidden',
        'transition-[width] duration-300 ease-[cubic-bezier(0.2,0,0,1)]',
        collapsed ? 'w-[68px]' : 'w-56'
      )}
    >
      {/* Brand row */}
      <div className={cn('h-14 shrink-0 flex items-center gap-1', collapsed ? 'justify-center px-2' : 'px-3 justify-between')}>
        <button
          type="button"
          onClick={() => onTabChange('chat')}
          title="AskAti"
          aria-label="AskAti"
          className="flex items-center justify-center cursor-pointer border-none bg-transparent rounded-md"
        >
          {collapsed ? <AtiLogo mark className="h-5 w-auto" /> : <AtiLogo className="h-7.5 w-auto animate-fade-in" />}
        </button>
        {!collapsed && (
          <button
            type="button"
            onClick={() => setCollapsed(true)}
            title="Collapse sidebar"
            aria-label="Collapse sidebar"
            className="p-1.5 rounded-md text-ink-subtle hover:text-ink hover:bg-surface-hover cursor-pointer border-none bg-transparent"
          >
            <SidebarSimple size={16} />
          </button>
        )}
      </div>

      <div className="h-px bg-line mx-3" />

      <nav aria-label="Primary" className={cn('pt-4 flex flex-col gap-1.5', collapsed ? 'px-2' : 'px-3')}>
        <button
          type="button"
          onClick={onNewConversation}
          title="New Chat"
          className={cn(
            'group flex items-center justify-center gap-2 h-9 w-full rounded-md border border-transparent bg-brand text-brand-fg',
            'hover:bg-brand-hover hover:shadow-raised font-medium text-sm cursor-pointer'
          )}
        >
          <Plus size={14} weight="bold" className="shrink-0 transition-transform duration-200 group-hover:rotate-90" />
          {!collapsed && <span className={label}>New Chat</span>}
        </button>

        <button
          type="button"
          onClick={() => onTabChange('browser')}
          title={collapsed ? `Knowledge Base (${totalRunbooks})` : undefined}
          aria-current={browserActive ? 'page' : undefined}
          className={cn(
            'group relative flex items-center gap-2.5 py-[9px] w-full rounded-lg text-sm font-medium text-left cursor-pointer border-none whitespace-nowrap',
            collapsed ? 'px-0 justify-center' : 'px-3',
            // The active marker grows from the middle of the left edge rather than appearing.
            'before:absolute before:left-0 before:top-2 before:bottom-2 before:w-[3px] before:rounded-full before:bg-brand before:origin-center',
            'before:scale-y-0 before:transition-transform before:duration-200 aria-[current=page]:before:scale-y-100',
            browserActive
              ? 'bg-brand-subtle text-brand-ink font-semibold'
              : 'bg-transparent text-ink-muted hover:text-ink hover:bg-surface-subtle'
          )}
        >
          <BookOpenText size={15} className="shrink-0 transition-transform duration-200 group-hover:scale-110" />
          {!collapsed && <span className={cn('flex-1', label)}>Knowledge Base</span>}
          {!collapsed && (
            <span className="animate-fade-in min-w-[20px] rounded-sm border border-brand-border bg-brand-subtle px-1.5 py-px text-center text-xs font-semibold leading-[1.5] text-ink tabular-nums">
              {totalRunbooks}
            </span>
          )}
        </button>
      </nav>

      <div className="flex-1" />

      {/* Footer: just the theme toggle (and, on the folded rail, the unfold button) */}
      <div className="h-px bg-line mx-3" />
      <div className={cn('py-3 flex', collapsed ? 'flex-col items-center gap-1 px-2' : 'items-center px-3')}>
        <ThemeToggle isDark={isDark} onToggle={onToggleTheme} />
        {collapsed && (
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            title="Expand sidebar"
            aria-label="Expand sidebar"
            className="p-2 rounded-md text-ink-subtle hover:text-ink hover:bg-surface-hover cursor-pointer border-none bg-transparent"
          >
            <SidebarSimple size={18} />
          </button>
        )}
      </div>
    </aside>
  );
};
