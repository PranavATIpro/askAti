import React, { useState, useEffect, useRef } from 'react';
import { Search, Filter, Loader2, BookOpen, Layers, RefreshCw, Plus } from 'lucide-react';
import { Runbook, RunbookListResponse } from '../../types';
import { api } from '../../services/api';
import { RunbookCard } from './RunbookCard';
import { useVerifier } from './useVerifier';
import { RunbookDetailModal } from './RunbookDetailModal';
import { CreateRunbookModal } from './CreateRunbookModal';

interface RunbookBrowserProps {
  onAskAboutRunbook: (title: string) => void;
}

export const RunbookBrowser: React.FC<RunbookBrowserProps> = ({ onAskAboutRunbook }) => {
  const [data, setData] = useState<RunbookListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedProductArea, setSelectedProductArea] = useState('All');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedTicketType, setSelectedTicketType] = useState('All');
  const [activeRunbookId, setActiveRunbookId] = useState<string | null>(null);

  // Verification ticks on the cards: the changed runbook replaces its old copy in the list, so nothing else reloads or re-animates.
  const verifier = useVerifier((updated) =>
    setData((prev) => (prev ? { ...prev, items: prev.items.map((r) => (r.id === updated.id ? { ...r, ...updated } : r)) } : prev))
  );

  // Modals state
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  // `quiet` refreshes the list in place (no spinner, cards stay mounted), used after a verification change or an edit.
  const load = (quiet: boolean) => {
    if (!quiet) setLoading(true);
    api
      .getRunbooks({
        limit: 100,
        q: search || undefined,
        product_area: selectedProductArea !== 'All' ? selectedProductArea : undefined,
        category: selectedCategory !== 'All' ? selectedCategory : undefined,
        ticket_type: selectedTicketType !== 'All' ? selectedTicketType : undefined,
      })
      .then((res) => setData(res))
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  };
  const fetchRunbooks = () => load(false);
  const refreshQuietly = () => load(true);

  // The first load shows the spinner; after that a search or filter swaps the results in place, so the scroll position does not jump.
  const loadedOnce = useRef(false);
  useEffect(() => {
    const timer = setTimeout(() => {
      load(loadedOnce.current);
      loadedOnce.current = true;
    }, 200);
    return () => clearTimeout(timer);
  }, [search, selectedProductArea, selectedCategory, selectedTicketType]);

  return (
    <div className="flex-1 flex flex-col h-full bg-slate-50 dark:bg-slate-950 overflow-hidden">
      {/* Top Filter and Search Bar */}
      <div className="p-4 md:p-6 border-b border-slate-200 dark:border-slate-800 bg-surface dark:bg-slate-900 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold text-ink dark:text-slate-100 flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-sky-600" />
              <span>Operational Runbook Knowledge Base</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Verified troubleshooting procedures for ATI AMRs ({data?.total || 0} runbooks available)
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsCreateOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
              title="Add a new runbook manually"
            >
              <Plus className="w-4 h-4" />
              <span>New Runbook</span>
            </button>

            <button
              onClick={fetchRunbooks}
              className="p-2 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              title="Refresh runbooks"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Search & Filter Row */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="relative md:col-span-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search runbooks, commands, components..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-ink dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div>
            <select
              value={selectedProductArea}
              onChange={(e) => setSelectedProductArea(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-ink dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-sky-500"
            >
              <option value="All">Product Area: All</option>
              {data?.product_areas?.map((pa) => (
                <option key={pa} value={pa}>
                  {pa}
                </option>
              ))}
            </select>
          </div>

          <div>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-ink dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-sky-500"
            >
              <option value="All">Category: All</option>
              {data?.categories?.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <select
              value={selectedTicketType}
              onChange={(e) => setSelectedTicketType(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-ink dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-sky-500"
            >
              <option value="All">Ticket Type: All</option>
              {data?.ticket_types?.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {verifier.error && (
        <div role="alert" className="mx-4 md:mx-6 mt-3 px-3 py-2 rounded-md bg-danger-subtle border border-danger-border text-danger-ink text-sm flex items-center justify-between gap-3">
          <span>{verifier.error}</span>
          <button type="button" onClick={verifier.clearError} className="text-xs underline cursor-pointer">Dismiss</button>
        </div>
      )}

      {/* Runbook Grid Content */}
      <div className="flex-1 scroll-area p-4 md:p-6">
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-6 h-6 animate-spin text-sky-500" />
            <span>Loading runbook database...</span>
          </div>
        ) : data && data.items.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.items.map((rb, i) => (
              <RunbookCard
                key={rb.id}
                index={i}
                runbook={rb}
                onSelect={(selected) => setActiveRunbookId(selected.id)}
                onAskRunbook={onAskAboutRunbook}
                onToggleVerified={verifier.toggle}
                verifyBusy={verifier.busyId === rb.id}
              />
            ))}
          </div>
        ) : (
          <div className="py-20 text-center space-y-3">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">No matching runbooks found</p>
            <p className="text-xs text-slate-500">
              Try adjusting your search keywords, or add a new runbook manually.
            </p>
            <button
              onClick={() => setIsCreateOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Create New Runbook</span>
            </button>
          </div>
        )}
      </div>

      {/* Runbook Detail Drawer (with View & Manual Edit Mode) */}
      <RunbookDetailModal
        runbookId={activeRunbookId}
        onClose={() => setActiveRunbookId(null)}
        onAskAboutRunbook={onAskAboutRunbook}
        onRunbookUpdated={refreshQuietly}
        onOpenRunbook={setActiveRunbookId}
      />

      {/* Create New Runbook Modal */}
      <CreateRunbookModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onRunbookCreated={fetchRunbooks}
      />
    </div>
  );
};
