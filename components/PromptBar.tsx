'use client';

import { useRef, type KeyboardEvent } from 'react';
import { ArrowUp, Cpu, Layers, Loader2 } from 'lucide-react';
import { ALLOWED_MODELS, type AllowedModel } from '@/lib/agent-orchestrator';

interface PromptBarProps {
  value: string;
  onChange: (val: string) => void;
  onSubmit: () => void;
  model: AllowedModel;
  onChangeModel: (model: AllowedModel) => void;
  useMonidTools: boolean;
  onToggleMonidTools: () => void;
  isLoading: boolean;
}

export default function PromptBar({
  value,
  onChange,
  onSubmit,
  model,
  onChangeModel,
  useMonidTools,
  onToggleMonidTools,
  isLoading,
}: PromptBarProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (value.trim() && !isLoading) {
        onSubmit();
      }
    }
  };

  const cycleModel = () => {
    const idx = ALLOWED_MODELS.indexOf(model);
    const next = ALLOWED_MODELS[(idx + 1) % ALLOWED_MODELS.length];
    onChangeModel(next);
  };

  const shortModelLabel = model === 'openai/gpt-oss-120b' ? 'gpt-oss-120b' : 'llama-3.3-70b';

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (value.trim() && !isLoading) {
          onSubmit();
        }
      }}
      className="w-full rounded-2xl border border-zinc-800 bg-[#111114] p-3 transition-colors focus-within:border-zinc-700"
    >
      <label htmlFor="agent-prompt-input" className="sr-only">
        Ask Monid Claw
      </label>
      <textarea
        id="agent-prompt-input"
        ref={textareaRef}
        rows={2}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Ask anything or invoke Monid..."
        className="w-full resize-none bg-transparent px-2 py-1.5 text-[15px] leading-relaxed text-zinc-50 placeholder:text-zinc-500 focus:outline-none"
      />

      <div className="mt-2 flex items-center justify-between gap-3 pt-1">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={cycleModel}
            aria-label={`Switch model, current ${shortModelLabel}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/70 px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:border-zinc-700 hover:text-zinc-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Cpu className="h-3.5 w-3.5 text-amber-400" />
            <span className="font-[family-name:var(--font-mono)]">{shortModelLabel}</span>
          </button>

          <button
            type="button"
            onClick={onToggleMonidTools}
            aria-pressed={useMonidTools}
            aria-label="Toggle Monid tool discovery"
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              useMonidTools
                ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                : 'border-zinc-800 bg-zinc-900/50 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>Monid</span>
          </button>
        </div>

        <button
          type="submit"
          disabled={!value.trim() || isLoading}
          aria-label="Send prompt"
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-50 text-zinc-950 transition-all hover:bg-amber-400 disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-500 cursor-pointer"
        >
          {isLoading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <ArrowUp className="h-4 w-4" />
          )}
        </button>
      </div>
    </form>
  );
}
