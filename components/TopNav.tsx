'use client';

export type WorkspaceTab = 'agent' | 'tools' | 'runs' | 'api';

interface TopNavProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  onNewRun: () => void;
}

const NAV_ITEMS: Array<{ id: WorkspaceTab; label: string }> = [
  { id: 'agent', label: 'Agent' },
  { id: 'tools', label: 'Tools' },
  { id: 'runs', label: 'Runs' },
  { id: 'api', label: 'API' },
];

export default function TopNav({ activeTab, onSelectTab, onNewRun }: TopNavProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-[#09090B]/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 sm:h-16 max-w-6xl items-center justify-between gap-2 sm:gap-8 px-3 sm:px-6">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('agent')}
          className="font-[family-name:var(--font-display)] text-sm sm:text-lg font-semibold tracking-tight text-zinc-50 whitespace-nowrap shrink-0 hover:text-amber-400 transition-colors cursor-pointer"
        >
          Monid Claw
        </button>

        {/* Zone 2: Concise single-line nav links */}
        <nav aria-label="Workspace sections" className="flex items-center gap-3 sm:gap-7">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative py-1 text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/70 rounded-sm ${
                  isActive ? 'text-zinc-50' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[15px] sm:-bottom-[19px] h-[2px] bg-amber-400"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onNewRun}
            className="rounded-lg bg-zinc-50 px-2.5 py-1.5 sm:px-3.5 sm:py-2 text-xs font-semibold text-zinc-950 hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            New Run
          </button>
        </div>
      </div>
    </header>
  );
}
