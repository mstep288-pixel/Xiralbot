'use client';

import { useState } from 'react';
import { ChevronDown, ChevronRight, Compass, Eye, Play } from 'lucide-react';
import { formatUsd, type ToolTraceStep } from '@/lib/monid-catalog';

interface ToolTraceNodeProps {
  steps: ToolTraceStep[];
}

export default function ToolTraceNode({ steps }: ToolTraceNodeProps) {
  const defaultOpenId = (() => {
    const lastRun = [...steps].reverse().find((s) => s.phase === 'run');
    return lastRun ? lastRun.id : null;
  })();

  const [expandedId, setExpandedId] = useState<string | null>(defaultOpenId);

  if (!steps.length) return null;

  const getIcon = (phase: ToolTraceStep['phase']) => {
    if (phase === 'discover') return <Compass className="h-3.5 w-3.5 text-amber-400 shrink-0" />;
    if (phase === 'inspect') return <Eye className="h-3.5 w-3.5 text-zinc-300 shrink-0" />;
    return <Play className="h-3.5 w-3.5 text-emerald-400 shrink-0" />;
  };

  return (
    <div className="mb-3 space-y-1.5">
      {steps.map((step) => {
        const isOpen = expandedId === step.id;
        return (
          <div
            key={step.id}
            className="rounded-xl border border-zinc-800/90 bg-[#111114] overflow-hidden"
          >
            <button
              type="button"
              onClick={() => setExpandedId(isOpen ? null : step.id)}
              aria-expanded={isOpen}
              className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-xs hover:bg-zinc-900/60 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {getIcon(step.phase)}
                <span className="font-medium text-zinc-200 truncate">{step.title}</span>
              </div>

              <div className="flex items-center gap-3 shrink-0 font-[family-name:var(--font-mono)] tabular-nums text-[11px] text-zinc-400">
                {typeof step.costUsd === 'number' && <span>{formatUsd(step.costUsd)}</span>}
                <span>{step.durationMs}ms</span>
                {isOpen ? (
                  <ChevronDown className="h-3.5 w-3.5 text-zinc-500" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5 text-zinc-500" />
                )}
              </div>
            </button>

            {isOpen && (
              <div className="border-t border-zinc-800/80 bg-[#09090B] px-3.5 py-3">
                <pre className="max-h-72 overflow-auto font-[family-name:var(--font-mono)] text-[11px] leading-relaxed text-zinc-300">
                  {JSON.stringify(step.payload, null, 2)}
                </pre>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
