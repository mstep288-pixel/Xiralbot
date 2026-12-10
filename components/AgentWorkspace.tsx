'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { Building2, Coins, Globe, Zap } from 'lucide-react';
import { motion } from 'motion/react';
import TopNav, { type WorkspaceTab } from './TopNav';
import AgentOrbSvg from './AgentOrbSvg';
import PromptBar from './PromptBar';
import ToolTraceNode from './ToolTraceNode';
import RichMediaResultView from './RichMediaResultView';
import ToolsCatalogView from './ToolsCatalogView';
import RunsHistoryView from './RunsHistoryView';
import ApiSetupView from './ApiSetupView';
import type { ExtractedMedia, ExtractedProfile } from '@/lib/media-extractor';
import {
  formatUsd,
  type AgentMessage,
  type MonidEndpoint,
  type SavedRun,
} from '@/lib/monid-catalog';
import type { AllowedModel } from '@/lib/agent-orchestrator';

const STORAGE_KEY = 'monid_claw_runs_v1';
const EMPTY_RUNS: SavedRun[] = [];
const runListeners = new Set<() => void>();
let cachedRawRuns: string | null = null;
let cachedParsedRuns: SavedRun[] = EMPTY_RUNS;

function subscribeRuns(callback: () => void) {
  runListeners.add(callback);
  return () => {
    runListeners.delete(callback);
  };
}

function getRunsSnapshot(): SavedRun[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw !== cachedRawRuns) {
      cachedRawRuns = raw;
      if (raw) {
        const parsed = JSON.parse(raw) as SavedRun[];
        cachedParsedRuns = Array.isArray(parsed) ? parsed : EMPTY_RUNS;
      } else {
        cachedParsedRuns = EMPTY_RUNS;
      }
    }
    return cachedParsedRuns;
  } catch {
    return EMPTY_RUNS;
  }
}

function getRunsServerSnapshot(): SavedRun[] {
  return EMPTY_RUNS;
}

interface QuickChip {
  id: string;
  label: string;
  prompt: string;
  icon: 'zap' | 'globe' | 'building' | 'coins';
}

const QUICK_CHIPS: QuickChip[] = [
  {
    id: 'fast-inference',
    label: 'Fast Inference',
    prompt: 'Please briefly explain the importance of fast AI inference.',
    icon: 'zap',
  },
  {
    id: 'x-trends',
    label: 'X Trends',
    prompt: 'Discover and run an X posts search for fast AI inference.',
    icon: 'globe',
  },
  {
    id: 'company-intel',
    label: 'Company Intel',
    prompt: 'Enrich company data for groq.com using Monid.',
    icon: 'building',
  },
  {
    id: 'defi-yields',
    label: 'DeFi Yields',
    prompt: 'Fetch top DeFi yield pools on Base via Monid.',
    icon: 'coins',
  },
];

export default function AgentWorkspace() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('agent');
  const [messages, setMessages] = useState<AgentMessage[]>([]);
  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const savedRuns = useSyncExternalStore(
    subscribeRuns,
    getRunsSnapshot,
    getRunsServerSnapshot,
  );
  const [prompt, setPrompt] = useState('');
  const [model, setModel] = useState<AllowedModel>('openai/gpt-oss-120b');
  const [useMonidTools, setUseMonidTools] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const threadEndRef = useRef<HTMLDivElement>(null);

  const persistRuns = (nextRuns: SavedRun[]) => {
    try {
      const sliced = nextRuns.slice(0, 30);
      const serialized = JSON.stringify(sliced);
      cachedRawRuns = serialized;
      cachedParsedRuns = sliced;
      localStorage.setItem(STORAGE_KEY, serialized);
      runListeners.forEach((listener) => listener());
    } catch {
      // Ignore storage quota error
    }
  };

  useEffect(() => {
    if (messages.length > 0) {
      threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages.length, isLoading]);

  const executePrompt = async (
    textToSend: string,
    pinnedEndpoint?: { provider: string; endpoint: string },
    pinnedInput?: Record<string, unknown>,
  ) => {
    const trimmed = textToSend.trim();
    if (!trimmed || isLoading) return;

    setErrorMsg(null);
    setActiveTab('agent');

    const userMsg: AgentMessage = {
      id: `msg-${Date.now()}-u`,
      role: 'user',
      content: trimmed,
      createdAt: Date.now(),
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setPrompt('');
    setIsLoading(true);

    try {
      const res = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: trimmed,
          model,
          useMonidTools,
          pinnedEndpoint,
          pinnedInput,
          history: messages.slice(-6).map((m) => ({ role: m.role, content: m.content })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Request failed');
      }

      const assistantMsg: AgentMessage = {
        id: `msg-${Date.now()}-a`,
        role: 'assistant',
        content: data.content,
        model: data.model,
        durationMs: data.durationMs,
        totalCostUsd: data.totalCostUsd,
        trace: Array.isArray(data.trace) ? data.trace : [],
        createdAt: Date.now(),
      };

      const completedThread = [...nextMessages, assistantMsg];
      setMessages(completedThread);

      const runId = activeRunId ?? `run-${Date.now()}`;
      setActiveRunId(runId);

      const totalCost = completedThread.reduce((sum, m) => sum + (m.totalCostUsd ?? 0), 0);
      const totalTools = completedThread.reduce((sum, m) => sum + (m.trace?.length ?? 0), 0);
      const titleText = completedThread[0]?.content.slice(0, 56) || trimmed.slice(0, 56);

      const record: SavedRun = {
        id: runId,
        title: titleText,
        model: data.model || model,
        totalCostUsd: totalCost,
        durationMs: data.durationMs || 0,
        toolCount: totalTools,
        createdAt: Date.now(),
        messages: completedThread,
      };

      const updated = [record, ...savedRuns.filter((r) => r.id !== runId)];
      persistRuns(updated);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to execute request');
    } finally {
      setIsLoading(false);
    }
  };

  const handleNewRun = () => {
    setMessages([]);
    setActiveRunId(null);
    setErrorMsg(null);
    setPrompt('');
    setActiveTab('agent');
  };

  const handleRunCatalogEndpoint = (endpoint: MonidEndpoint) => {
    executePrompt(
      `Run ${endpoint.name} (${endpoint.provider}${endpoint.endpoint}) via Monid.`,
      { provider: endpoint.provider, endpoint: endpoint.endpoint },
      endpoint.sampleInput,
    );
  };

  const handlePullVideos = (profile: ExtractedProfile) => {
    executePrompt(
      `Pull top videos for TikTok creator @${profile.handle}.`,
      { provider: 'scrapecreators', endpoint: '/tiktok/profile-videos' },
      { handle: profile.handle },
    );
  };

  const handlePullComments = (video: ExtractedMedia) => {
    const targetUrl =
      video.shareUrl ||
      (video.authorHandle && video.id
        ? `https://www.tiktok.com/@${video.authorHandle}/video/${video.id}`
        : '');
    executePrompt(
      `Pull comments and sentiment for TikTok video ${targetUrl || video.id}.`,
      { provider: 'scrapecreators', endpoint: '/tiktok/video-comments' },
      targetUrl ? { url: targetUrl } : { aweme_id: video.id },
    );
  };

  const renderChipIcon = (icon: QuickChip['icon']) => {
    if (icon === 'zap') return <Zap className="h-3.5 w-3.5 text-amber-400" />;
    if (icon === 'globe') return <Globe className="h-3.5 w-3.5 text-zinc-300" />;
    if (icon === 'building') return <Building2 className="h-3.5 w-3.5 text-zinc-300" />;
    return <Coins className="h-3.5 w-3.5 text-zinc-300" />;
  };

  const isEmptyThread = messages.length === 0;

  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden bg-[#09090B] text-zinc-50">
      <TopNav activeTab={activeTab} onSelectTab={setActiveTab} onNewRun={handleNewRun} />

      <main className="flex flex-1 flex-col min-w-0">
        {activeTab === 'agent' && (
          <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 sm:px-6">
            {isEmptyThread ? (
              <div className="flex flex-1 flex-col items-center justify-center py-12">
                <motion.div
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                  className="flex flex-col items-center text-center"
                >
                  <AgentOrbSvg size="lg" active={isLoading} />

                  <h1 className="mt-6 font-[family-name:var(--font-display)] text-3xl sm:text-4xl font-semibold tracking-tight text-zinc-50 [text-wrap:balance]">
                    Ask. Discover. Execute.
                  </h1>
                </motion.div>

                <div className="mt-8 w-full max-w-2xl">
                  <PromptBar
                    value={prompt}
                    onChange={setPrompt}
                    onSubmit={() => executePrompt(prompt)}
                    model={model}
                    onChangeModel={setModel}
                    useMonidTools={useMonidTools}
                    onToggleMonidTools={() => setUseMonidTools((v) => !v)}
                    isLoading={isLoading}
                  />

                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                    {QUICK_CHIPS.map((chip) => (
                      <button
                        key={chip.id}
                        type="button"
                        onClick={() => executePrompt(chip.prompt)}
                        className="inline-flex items-center gap-2 rounded-xl border border-zinc-800/90 bg-[#111114] px-3.5 py-2 text-xs font-medium text-zinc-300 hover:border-zinc-700 hover:text-zinc-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {renderChipIcon(chip.icon)}
                        <span>{chip.label}</span>
                      </button>
                    ))}
                  </div>

                  <div className="mt-8 flex items-center justify-center gap-3 text-[11px] text-zinc-600">
                    <Link href="/terms" className="hover:text-zinc-300 transition-colors">
                      Terms
                    </Link>
                    <span aria-hidden="true">·</span>
                    <Link href="/privacy" className="hover:text-zinc-300 transition-colors">
                      Privacy
                    </Link>
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div className="flex-1 space-y-6 py-8">
                  {messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={
                        msg.role === 'user' ? 'flex justify-end' : 'flex flex-col items-start'
                      }
                    >
                      {msg.role === 'user' ? (
                        <div className="max-w-[85%] rounded-2xl border border-zinc-800 bg-[#18181B] px-4 py-3 text-[15px] leading-relaxed text-zinc-100">
                          {msg.content}
                        </div>
                      ) : (
                        <div className="w-full space-y-3">
                          {msg.trace && msg.trace.length > 0 && (
                            <ToolTraceNode steps={msg.trace} />
                          )}

                          {msg.trace && msg.trace.length > 0 && (
                            <RichMediaResultView
                              trace={msg.trace}
                              model={model}
                              isLoading={isLoading}
                              onPullVideos={handlePullVideos}
                              onPullComments={handlePullComments}
                            />
                          )}

                          <div className="w-full max-w-full break-words [overflow-wrap:anywhere] text-[15px] leading-relaxed text-zinc-100 whitespace-pre-wrap">
                            {msg.content}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-1 font-[family-name:var(--font-mono)] text-[11px] text-zinc-500 tabular-nums">
                            <span>{msg.model ?? model}</span>
                            {typeof msg.durationMs === 'number' && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{msg.durationMs}ms</span>
                              </>
                            )}
                            {typeof msg.totalCostUsd === 'number' && msg.totalCostUsd > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-amber-400">
                                  {formatUsd(msg.totalCostUsd)}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}

                  {isLoading && (
                    <div className="flex items-center gap-3 py-2">
                      <AgentOrbSvg size="sm" active />
                      <span className="text-xs font-medium text-zinc-400">
                        Running {model === 'openai/gpt-oss-120b' ? 'gpt-oss-120b' : 'llama-3.3-70b'}...
                      </span>
                    </div>
                  )}

                  {errorMsg && (
                    <div
                      role="alert"
                      className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-300"
                    >
                      {errorMsg}
                    </div>
                  )}

                  <div ref={threadEndRef} />
                </div>

                <div className="sticky bottom-0 bg-gradient-to-t from-[#09090B] via-[#09090B] to-transparent pb-5 pt-3">
                  <PromptBar
                    value={prompt}
                    onChange={setPrompt}
                    onSubmit={() => executePrompt(prompt)}
                    model={model}
                    onChangeModel={setModel}
                    useMonidTools={useMonidTools}
                    onToggleMonidTools={() => setUseMonidTools((v) => !v)}
                    isLoading={isLoading}
                  />
                </div>
              </>
            )}
          </div>
        )}

        {activeTab === 'tools' && <ToolsCatalogView onRunEndpoint={handleRunCatalogEndpoint} />}

        {activeTab === 'runs' && (
          <RunsHistoryView
            runs={savedRuns}
            onOpenRun={(run) => {
              setMessages(run.messages);
              setActiveRunId(run.id);
              setActiveTab('agent');
            }}
            onDeleteRun={(id) => {
              const next = savedRuns.filter((r) => r.id !== id);
              persistRuns(next);
              if (activeRunId === id) {
                setMessages([]);
                setActiveRunId(null);
              }
            }}
            onStartNewRun={handleNewRun}
          />
        )}

        {activeTab === 'api' && <ApiSetupView />}
      </main>
    </div>
  );
}
