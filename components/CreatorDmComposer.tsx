'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Instagram,
  Link2,
  LogOut,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import type { ExtractedComment, ExtractedMedia, ExtractedProfile } from '@/lib/media-extractor';
import type { SocialProvider } from '@/lib/oauth-session';

interface ProviderStatus {
  configured: boolean;
  redirectUri: string;
  missingEnvVars: string[];
  connected: boolean;
  username: string | null;
  displayName: string | null;
}

interface OAuthStatusResponse {
  instagram: ProviderStatus;
  tiktok: ProviderStatus;
}

interface CreatorDmComposerProps {
  profile: ExtractedProfile | null;
  videos: ExtractedMedia[];
  comments: ExtractedComment[];
  model?: string;
  onClose: () => void;
}

export default function CreatorDmComposer({
  profile,
  videos,
  comments,
  model,
  onClose,
}: CreatorDmComposerProps) {
  const [oauthStatus, setOauthStatus] = useState<OAuthStatusResponse | null>(null);
  const [platform, setPlatform] = useState<SocialProvider>('instagram');
  const [goal, setGoal] = useState('');
  const [draftText, setDraftText] = useState('');
  const [recipientId, setRecipientId] = useState('');
  const [isDrafting, setIsDrafting] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [copied, setCopied] = useState(false);
  const [setupHint, setSetupHint] = useState<{
    provider: SocialProvider;
    redirectUri: string;
    missingEnvVars: string[];
  } | null>(null);
  const [sendFeedback, setSendFeedback] = useState<{
    ok: boolean;
    message: string;
    deepLink?: string;
  } | null>(null);

  const refreshStatus = useCallback(async () => {
    try {
      const resp = await fetch('/api/oauth/status');
      if (resp.ok) {
        const data = (await resp.json()) as OAuthStatusResponse;
        setOauthStatus(data);
      }
    } catch {
      // Keep previous status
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
      if (!origin.endsWith('.run.app') && !origin.includes('localhost')) {
        return;
      }
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        setSetupHint(null);
        refreshStatus();
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [refreshStatus]);

  const generateDraft = useCallback(
    async (targetProfile: ExtractedProfile, customGoal?: string) => {
      setIsDrafting(true);
      setSendFeedback(null);
      try {
        const resp = await fetch('/api/dm/draft', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            profile: targetProfile,
            videos,
            comments,
            goal: customGoal,
            model,
          }),
        });
        const data = await resp.json();
        if (resp.ok && typeof data.draft === 'string') {
          setDraftText(data.draft);
        }
      } catch {
        // Leave existing text intact
      } finally {
        setIsDrafting(false);
      }
    },
    [comments, model, videos],
  );

  useEffect(() => {
    if (!profile) return;
    let cancelled = false;
    fetch('/api/dm/draft', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        profile,
        videos,
        comments,
        model,
      }),
    })
      .then((resp) => (resp.ok ? resp.json() : null))
      .then((data: { draft?: string } | null) => {
        if (!cancelled && typeof data?.draft === 'string') {
          setDraftText(data.draft);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // Run initial AI draft when composer mounts for a creator
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id]);

  const handleConnect = async (targetProvider: SocialProvider) => {
    setSendFeedback(null);
    try {
      const resp = await fetch(`/api/oauth/url?provider=${targetProvider}`);
      const data = await resp.json();
      if (!data.configured) {
        setSetupHint({
          provider: targetProvider,
          redirectUri: data.redirectUri,
          missingEnvVars: Array.isArray(data.missingEnvVars) ? data.missingEnvVars : [],
        });
        return;
      }

      setSetupHint(null);
      const authWindow = window.open(data.url, 'oauth_popup', 'width=600,height=700');
      if (!authWindow) {
        setSendFeedback({
          ok: false,
          message: 'Popup blocked by browser. Allow popups to sign in.',
        });
      }
    } catch {
      setSendFeedback({
        ok: false,
        message: 'Unable to initiate OAuth sign-in.',
      });
    }
  };

  const handleDisconnect = async (targetProvider: SocialProvider) => {
    try {
      await fetch('/api/oauth/status', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'MonidClaw',
        },
        body: JSON.stringify({ provider: targetProvider }),
      });
      await refreshStatus();
    } catch {
      // Ignore disconnect error
    }
  };

  const handleSendDm = async () => {
    if (!profile || !draftText.trim() || isSending) return;
    setIsSending(true);
    setSendFeedback(null);

    try {
      const resp = await fetch('/api/dm/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'MonidClaw',
        },
        body: JSON.stringify({
          platform,
          recipientHandle: profile.handle,
          recipientId: recipientId.trim() || undefined,
          message: draftText.trim(),
        }),
      });

      const data = await resp.json();
      const safeDeepLink =
        typeof data.deepLink === 'string' && data.deepLink.startsWith('https://')
          ? data.deepLink
          : undefined;

      if (data.status === 'sent') {
        setSendFeedback({
          ok: true,
          message: `DM sent from @${data.senderUsername} to @${profile.handle}.`,
        });
      } else if (resp.ok) {
        try {
          await navigator.clipboard.writeText(draftText.trim());
        } catch {
          // Clipboard optional
        }
        setSendFeedback({
          ok: true,
          message: data.note || 'Tailored DM copied and ready.',
          deepLink: safeDeepLink,
        });
      } else {
        setSendFeedback({
          ok: false,
          message: data.error || 'Connect account or copy DM to send.',
          deepLink: safeDeepLink,
        });
      }
    } catch {
      setSendFeedback({ ok: false, message: 'Unable to send DM request.' });
    } finally {
      setIsSending(false);
    }
  };

  const handleCopy = async () => {
    if (!draftText.trim()) return;
    try {
      await navigator.clipboard.writeText(draftText.trim());
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Ignore clipboard failure
    }
  };

  if (!profile) return null;

  const igStatus = oauthStatus?.instagram;
  const ttStatus = oauthStatus?.tiktok;

  return (
    <div
      data-testid="creator-dm-composer"
      className="rounded-xl border border-amber-500/30 bg-[#141418] p-4 space-y-3"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Send className="h-3.5 w-3.5 text-amber-400 shrink-0" />
            <span className="text-xs font-semibold text-zinc-100 truncate">
              Tailored DM · @{profile.handle}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close DM composer"
          className="rounded-md p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 transition-colors cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Connected Social Accounts Strip */}
      <div className="flex flex-wrap items-center gap-2 border-y border-zinc-800/80 py-2.5">
        <span className="text-[11px] font-medium text-zinc-500 mr-1">Account:</span>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setPlatform('instagram');
              if (!igStatus?.connected) handleConnect('instagram');
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
              platform === 'instagram'
                ? 'border-amber-500/50 bg-amber-500/10 text-amber-300'
                : 'border-zinc-800 bg-zinc-900/70 text-zinc-300 hover:border-zinc-700'
            }`}
          >
            <Instagram className="h-3 w-3" />
            <span>
              {igStatus?.connected ? `IG @${igStatus.username}` : 'Connect Instagram'}
            </span>
          </button>
          {igStatus?.connected && (
            <button
              type="button"
              onClick={() => handleDisconnect('instagram')}
              aria-label="Disconnect Instagram"
              className="rounded-md p-1 text-zinc-500 hover:text-zinc-200 cursor-pointer"
            >
              <LogOut className="h-3 w-3" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setPlatform('tiktok');
              if (!ttStatus?.connected) handleConnect('tiktok');
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
              platform === 'tiktok'
                ? 'border-amber-500/50 bg-amber-500/10 text-amber-300'
                : 'border-zinc-800 bg-zinc-900/70 text-zinc-300 hover:border-zinc-700'
            }`}
          >
            <Link2 className="h-3 w-3" />
            <span>
              {ttStatus?.connected ? `TikTok ${ttStatus.username}` : 'Connect TikTok'}
            </span>
          </button>
          {ttStatus?.connected && (
            <button
              type="button"
              onClick={() => handleDisconnect('tiktok')}
              aria-label="Disconnect TikTok"
              className="rounded-md p-1 text-zinc-500 hover:text-zinc-200 cursor-pointer"
            >
              <LogOut className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      {setupHint && (
        <div className="rounded-lg border border-zinc-800 bg-[#09090B] p-3 space-y-1.5 text-[11px] text-zinc-300">
          <div className="font-medium text-amber-300">
            Configure {setupHint.provider === 'instagram' ? 'Instagram' : 'TikTok'} OAuth in Secrets
          </div>
          <div className="text-zinc-400">
            Add <span className="font-[family-name:var(--font-mono)] text-zinc-200">{setupHint.missingEnvVars.join(', ')}</span> and register this Callback URL:
          </div>
          <div className="rounded bg-zinc-900 px-2 py-1 font-[family-name:var(--font-mono)] text-[10px] text-zinc-200 break-all">
            {setupHint.redirectUri}
          </div>
        </div>
      )}

      {/* Goal + AI Tailor Trigger */}
      <div className="flex items-center gap-2">
        <input
          type="text"
          value={goal}
          onChange={(e) => setGoal(e.target.value)}
          placeholder="Outreach goal (e.g. sponsor JAMB 2027 prep video)..."
          aria-label="Outreach goal"
          className="min-w-0 flex-1 rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500/50 focus:outline-none"
        />
        <button
          type="button"
          disabled={isDrafting}
          onClick={() => generateDraft(profile, goal)}
          className="shrink-0 inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-amber-500/40 hover:text-amber-300 disabled:opacity-50 transition-colors cursor-pointer"
        >
          <Sparkles className="h-3.5 w-3.5 text-amber-400" />
          <span>{isDrafting ? 'Tailoring...' : 'AI Tailor'}</span>
        </button>
      </div>

      {platform === 'instagram' && igStatus?.connected && (
        <input
          type="text"
          value={recipientId}
          onChange={(e) => setRecipientId(e.target.value)}
          placeholder="Recipient Instagram scoped ID (IGSID) for direct API send — optional"
          aria-label="Recipient Instagram ID"
          className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-1.5 font-[family-name:var(--font-mono)] text-[11px] text-zinc-200 placeholder:text-zinc-500 focus:border-amber-500/50 focus:outline-none"
        />
      )}

      <textarea
        rows={3}
        value={draftText}
        onChange={(e) => setDraftText(e.target.value)}
        placeholder="Personalized DM message..."
        aria-label="Tailored DM message"
        className="w-full resize-none rounded-lg border border-zinc-800 bg-[#09090B] p-3 text-xs leading-relaxed text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500/50 focus:outline-none"
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-[family-name:var(--font-mono)] text-[10px] text-zinc-500 tabular-nums">
          {draftText.length}/1000
        </span>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:border-zinc-700 hover:text-zinc-50 transition-colors cursor-pointer"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>

          <button
            type="button"
            disabled={isSending || !draftText.trim()}
            onClick={handleSendDm}
            className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-50 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-amber-400 disabled:opacity-40 transition-colors cursor-pointer"
          >
            <Send className="h-3.5 w-3.5" />
            <span>
              {isSending
                ? 'Sending...'
                : platform === 'instagram'
                  ? 'Send via Instagram'
                  : 'Prepare TikTok DM'}
            </span>
          </button>
        </div>
      </div>

      {sendFeedback && (
        <div
          className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
            sendFeedback.ok
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
              : 'border-amber-500/30 bg-amber-500/10 text-amber-200'
          }`}
        >
          <span>{sendFeedback.message}</span>
          {sendFeedback.deepLink && (
            <a
              href={sendFeedback.deepLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium underline underline-offset-2 hover:text-zinc-50"
            >
              <span>Open {platform === 'instagram' ? 'Instagram' : 'TikTok'}</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      )}
    </div>
  );
}
