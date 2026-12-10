'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, Copy, ExternalLink, Instagram, Link2, LogOut } from 'lucide-react';
import type { SocialProvider } from '@/lib/oauth-session';

interface SnippetCard {
  id: string;
  title: string;
  code: string;
  link?: string;
}

interface ProviderStatus {
  configured: boolean;
  redirectUri: string;
  missingEnvVars: string[];
  connected: boolean;
  username: string | null;
}

interface OAuthStatusResponse {
  instagram: ProviderStatus;
  tiktok: ProviderStatus;
}

const SNIPPETS: SnippetCard[] = [
  {
    id: 'skill',
    title: 'Monid Skill Spec',
    code: 'https://monid.ai/SKILL.md',
    link: 'https://monid.ai/SKILL.md',
  },
  {
    id: 'cli',
    title: 'Monid CLI',
    code: 'npm install -g @monid-ai/cli@latest && monid setup',
  },
  {
    id: 'mcp',
    title: 'Remote MCP Server',
    code: 'https://mcp.monid.ai/v1',
  },
  {
    id: 'groq',
    title: 'Groq Inference (openai/gpt-oss-120b)',
    code: `curl https://api.groq.com/openai/v1/chat/completions -s \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer $GROQ_API_KEY" \\
  -d '{"model": "openai/gpt-oss-120b","messages": [{"role": "user","content": "Please briefly explain the importance of fast AI inference."}]}'`,
  },
];

export default function ApiSetupView() {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [oauthStatus, setOauthStatus] = useState<OAuthStatusResponse | null>(null);
  const [oauthMsg, setOauthMsg] = useState<string | null>(null);

  const loadOAuthStatus = useCallback(async () => {
    try {
      const resp = await fetch('/api/oauth/status');
      if (resp.ok) {
        const data = (await resp.json()) as OAuthStatusResponse;
        setOauthStatus(data);
      }
    } catch {
      // Ignore fetch failure
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/oauth/status')
      .then((resp) => (resp.ok ? resp.json() : null))
      .then((data: OAuthStatusResponse | null) => {
        if (!cancelled && data) setOauthStatus(data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const origin = event.origin;
      if (!origin.endsWith('.run.app') && !origin.includes('localhost')) return;
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        setOauthMsg(null);
        loadOAuthStatus();
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [loadOAuthStatus]);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleConnect = async (provider: SocialProvider) => {
    setOauthMsg(null);
    const resp = await fetch(`/api/oauth/url?provider=${provider}`);
    const data = await resp.json();
    if (!data.configured) {
      setOauthMsg(
        `Add ${data.missingEnvVars?.join(', ')} in Secrets and register ${data.redirectUri}`,
      );
      return;
    }
    const popup = window.open(data.url, 'oauth_popup', 'width=600,height=700');
    if (!popup) {
      setOauthMsg('Allow popups to connect your account.');
    }
  };

  const handleDisconnect = async (provider: SocialProvider) => {
    await fetch('/api/oauth/status', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'MonidClaw',
      },
      body: JSON.stringify({ provider }),
    });
    await loadOAuthStatus();
  };

  return (
    <section className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-[family-name:var(--font-display)] text-2xl font-semibold tracking-tight text-zinc-50">
          API &amp; Skill Setup
        </h1>
        <a
          href="https://monid.ai/docs"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-zinc-100 transition-colors"
        >
          <span>Docs</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>

      {/* Social Outreach OAuth Status & Callback URLs */}
      <div className="mt-6 rounded-2xl border border-zinc-800 bg-[#111114] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-medium text-zinc-200">
            Social DM Accounts (Instagram &amp; TikTok OAuth)
          </h2>
          <span className="font-[family-name:var(--font-mono)] text-[11px] text-zinc-500">
            Popup OAuth + Server Session
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(['instagram', 'tiktok'] as const).map((provider) => {
            const st = oauthStatus?.[provider];
            const isIg = provider === 'instagram';
            return (
              <div
                key={provider}
                className="rounded-xl border border-zinc-800/90 bg-[#09090B] p-3 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-medium text-zinc-100">
                    {isIg ? (
                      <Instagram className="h-3.5 w-3.5 text-amber-400" />
                    ) : (
                      <Link2 className="h-3.5 w-3.5 text-amber-400" />
                    )}
                    <span>{isIg ? 'Instagram Messaging' : 'TikTok Login Kit'}</span>
                  </div>

                  {st?.connected ? (
                    <button
                      type="button"
                      onClick={() => handleDisconnect(provider)}
                      className="inline-flex items-center gap-1 rounded-md border border-zinc-800 px-2 py-1 text-[11px] text-zinc-300 hover:text-zinc-50 cursor-pointer"
                    >
                      <LogOut className="h-3 w-3" />
                      <span>@{st.username}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleConnect(provider)}
                      className="rounded-md bg-zinc-50 px-2.5 py-1 text-[11px] font-semibold text-zinc-950 hover:bg-amber-400 transition-colors cursor-pointer"
                    >
                      Connect
                    </button>
                  )}
                </div>

                {st?.redirectUri && (
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-zinc-800/80 bg-[#111114] px-2.5 py-1.5">
                    <span className="truncate font-[family-name:var(--font-mono)] text-[10px] text-zinc-400">
                      {st.redirectUri}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy(`cb-${provider}`, st.redirectUri)}
                      aria-label={`Copy ${provider} callback URL`}
                      className="shrink-0 text-zinc-400 hover:text-zinc-100 cursor-pointer"
                    >
                      {copiedId === `cb-${provider}` ? (
                        <Check className="h-3 w-3 text-emerald-400" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {oauthMsg && (
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200 break-all">
            {oauthMsg}
          </div>
        )}
      </div>

      <div className="mt-4 space-y-4">
        {SNIPPETS.map((item) => {
          const copied = copiedId === item.id;
          return (
            <div
              key={item.id}
              className="rounded-2xl border border-zinc-800 bg-[#111114] p-4"
            >
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-sm font-medium text-zinc-200">{item.title}</h2>
                <button
                  type="button"
                  onClick={() => handleCopy(item.id, item.code)}
                  aria-label={`Copy ${item.title}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:border-zinc-700 hover:text-zinc-50 transition-colors cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="mt-3 overflow-x-auto rounded-xl border border-zinc-800/80 bg-[#09090B] p-3 font-[family-name:var(--font-mono)] text-xs leading-relaxed text-zinc-300">
                {item.code}
              </pre>
            </div>
          );
        })}
      </div>

      <div className="mt-8 flex items-center justify-center gap-4 border-t border-zinc-800/70 pt-6 text-xs text-zinc-500">
        <Link href="/terms" className="hover:text-zinc-200 transition-colors">
          Terms of Service
        </Link>
        <span aria-hidden="true">·</span>
        <Link href="/privacy" className="hover:text-zinc-200 transition-colors">
          Privacy Policy
        </Link>
      </div>
    </section>
  );
}

