'use client';

import { ArrowUpRight, Trash2 } from 'lucide-react';
import { formatUsd, type SavedRun } from '@/lib/monid-catalog';

interface RunsHistoryViewProps {
  runs: SavedRun[];
  onOpenRun: (run: SavedRun) => void;
  onDeleteRun: (id: string) => void;
  onStartNewRun: () => void;
}

export default function RunsHistoryView({
  runs,
  onOpenRun,
  onDeleteRun,
  onStartNewRun,
}: RunsHistoryViewProps) {
  return (
    <section className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-[family-name:var(--font-display)] text-2xl font-semibold tracking-tight text-zinc-50">
          Runs
        </h1>
        <span className="font-[family-name:var(--font-mono)] text-xs text-zinc-400 tabular-nums">
          {runs.length} {runs.length === 1 ? 'session' : 'sessions'}
        </span>
      </div>

      {runs.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-zinc-800 bg-[#111114] p-12 text-center">
          <p className="text-sm text-zinc-400">No recorded runs yet.</p>
          <button
            type="button"
            onClick={onStartNewRun}
            className="mt-4 rounded-xl bg-zinc-50 px-4 py-2.5 text-xs font-semibold text-zinc-950 hover:bg-amber-400 transition-colors cursor-pointer"
          >
            Start First Run
          </button>
        </div>
      ) : (
        <div className="mt-6 divide-y divide-zinc-800/80 rounded-2xl border border-zinc-800 bg-[#111114]">
          {runs.map((run) => {
            const dateStr = new Date(run.createdAt).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            });
            return (
              <div
                key={run.id}
                className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between hover:bg-zinc-900/40 transition-colors"
              >
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium text-zinc-100">{run.title}</div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-zinc-400 font-[family-name:var(--font-mono)] tabular-nums">
                    <span>{run.model}</span>
                    <span aria-hidden="true">·</span>
                    <span>{run.toolCount} tools</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-400">{formatUsd(run.totalCostUsd)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{dateStr}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenRun(run)}
                    aria-label={`Open '${run.title}'`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:border-zinc-700 hover:text-zinc-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Open</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteRun(run.id)}
                    aria-label={`Delete '${run.title}'`}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-400 hover:border-red-500/40 hover:text-red-400 transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
