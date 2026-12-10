'use client';

import { useState } from 'react';
import { Eye, Play, Search, X } from 'lucide-react';
import {
  MONID_CATALOG,
  filterCatalog,
  formatUsd,
  type MonidCategory,
  type MonidEndpoint,
} from '@/lib/monid-catalog';

const CATEGORIES: MonidCategory[] = ['All', 'Social', 'Web', 'Enrich', 'Finance', 'Media'];

interface ToolsCatalogViewProps {
  onRunEndpoint: (endpoint: MonidEndpoint) => void;
}

export default function ToolsCatalogView({ onRunEndpoint }: ToolsCatalogViewProps) {
  const [category, setCategory] = useState<MonidCategory>('All');
  const [query, setQuery] = useState('');
  const [inspected, setInspected] = useState<MonidEndpoint | null>(null);
  const [inspectLoading, setInspectLoading] = useState(false);

  const filtered = filterCatalog(MONID_CATALOG, category, query);

  const handleInspect = async (item: MonidEndpoint) => {
    setInspected(item);
    setInspectLoading(true);
    try {
      await fetch('/api/monid', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'inspect',
          provider: item.provider,
          endpoint: item.endpoint,
        }),
      });
    } finally {
      setInspectLoading(false);
    }
  };

  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-2xl font-semibold tracking-tight text-zinc-50">
            Monid Catalog
          </h1>
        </div>

        <div className="relative w-full sm:w-72">
          <label htmlFor="catalog-search" className="sr-only">
            Search Monid endpoints
          </label>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            id="catalog-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter endpoints..."
            className="w-full rounded-xl border border-zinc-800 bg-[#111114] py-2.5 pl-9 pr-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-zinc-700 focus:outline-none"
          />
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-1.5 border-b border-zinc-800/80 pb-4">
        {CATEGORIES.map((cat) => {
          const active = category === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              aria-pressed={active}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-zinc-50 text-zinc-950'
                  : 'bg-[#111114] text-zinc-400 hover:text-zinc-100'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className={inspected ? 'lg:col-span-7' : 'lg:col-span-12'}>
          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-zinc-800 bg-[#111114] p-10 text-center">
              <p className="text-sm text-zinc-400">No endpoints match &ldquo;{query}&rdquo;.</p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setCategory('All');
                }}
                className="mt-4 rounded-lg bg-zinc-50 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-amber-400 transition-colors cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="divide-y divide-zinc-800/80 rounded-2xl border border-zinc-800 bg-[#111114]">
              {filtered.map((item) => {
                const isSelected = inspected?.id === item.id;
                return (
                  <div
                    key={item.id}
                    className={`flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between transition-colors ${
                      isSelected ? 'bg-zinc-900/70' : 'hover:bg-zinc-900/35'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2.5">
                        <span className="text-sm font-semibold text-zinc-100">{item.name}</span>
                        <span className="text-xs text-zinc-500" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-[family-name:var(--font-mono)] text-xs text-amber-400 tabular-nums">
                          {formatUsd(item.priceUsd)}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                        <span className="font-[family-name:var(--font-mono)] text-zinc-300">
                          {item.provider}
                          {item.endpoint}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{item.unit}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleInspect(item)}
                        aria-label={`Inspect ${item.name}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:border-zinc-700 hover:text-zinc-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>Inspect</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onRunEndpoint(item)}
                        aria-label={`Run ${item.name} in Agent`}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-50 px-3 py-2 text-xs font-semibold text-zinc-950 hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Play className="h-3.5 w-3.5" />
                        <span>Run</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {inspected && (
          <aside
            aria-label="Endpoint schema details"
            className="lg:col-span-5 h-fit rounded-2xl border border-zinc-800 bg-[#111114] p-5"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-[family-name:var(--font-display)] text-lg font-semibold text-zinc-50">
                  {inspected.name}
                </h2>
                <p className="mt-1 font-[family-name:var(--font-mono)] text-xs text-zinc-400">
                  {inspected.provider}
                  {inspected.endpoint}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspected(null)}
                aria-label="Close inspect panel"
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-3 text-sm leading-relaxed text-zinc-300">{inspected.summary}</p>

            <div className="mt-4 flex items-center gap-3 border-y border-zinc-800/80 py-3 text-xs text-zinc-400 font-[family-name:var(--font-mono)] tabular-nums">
              <span className="text-amber-400">{formatUsd(inspected.priceUsd)}</span>
              <span aria-hidden="true">·</span>
              <span>{inspected.unit}</span>
              {inspected.noMarkup && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-zinc-200">0 Markup</span>
                </>
              )}
            </div>

            <div className="mt-4">
              <div className="text-xs font-medium text-zinc-400">
                {inspectLoading ? 'Loading schema...' : 'Input Schema'}
              </div>
              <pre className="mt-2 max-h-56 overflow-auto rounded-xl bg-[#09090B] p-3 font-[family-name:var(--font-mono)] text-[11px] leading-relaxed text-zinc-300">
                {JSON.stringify(inspected.inputSchema, null, 2)}
              </pre>
            </div>

            <button
              type="button"
              onClick={() => onRunEndpoint(inspected)}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-zinc-50 px-4 py-2.5 text-xs font-semibold text-zinc-950 hover:bg-amber-400 transition-colors cursor-pointer"
            >
              <Play className="h-3.5 w-3.5" />
              <span>Run in Agent</span>
            </button>
          </aside>
        )}
      </div>
    </section>
  );
}
