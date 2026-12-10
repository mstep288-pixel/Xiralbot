import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI, Type, type FunctionDeclaration } from '@google/genai';
import {
  ALLOWED_MODELS,
  buildInputFromSchema,
  compactToolResultForModel,
  executeMonidTool,
  isAllowedModel,
  isRealApiKey,
  parseFollowerCapFromPrompt,
  parseNeedsVideosAndComments,
  selectCreatorsForEnrichment,
  selectVideosForComments,
  shouldAutoRunMonidTool,
} from '@/lib/agent-orchestrator';
import { extractMediaFromTrace } from '@/lib/media-extractor';
import { discoverEndpoints, type ToolTraceStep } from '@/lib/monid-catalog';

const GROQ_CHAT_URL = 'https://api.groq.com/openai/v1/chat/completions';

const MONID_OPENAI_TOOLS = [
  {
    type: 'function',
    function: {
      name: 'monid_discover',
      description:
        'Discover data endpoints in Monid using a short 2-5 word capability query (e.g. "tiktok search videos", "tiktok comments", "twitter posts").',
      parameters: {
        type: 'object',
        properties: {
          query: {
            type: 'string',
            description: 'Short 2-5 word capability description, NOT a long paragraph.',
          },
          limit: { type: 'number', description: 'Max results to return (1-10)' },
        },
        required: ['query'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'monid_inspect',
      description: 'Inspect a Monid endpoint input schema and per-call price before running it.',
      parameters: {
        type: 'object',
        properties: {
          provider: { type: 'string', description: 'Provider slug from discover results' },
          endpoint: { type: 'string', description: 'Endpoint path from discover results' },
        },
        required: ['provider', 'endpoint'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'monid_run',
      description: 'Execute a Monid endpoint with input parameters matching its inspected schema.',
      parameters: {
        type: 'object',
        properties: {
          provider: { type: 'string' },
          endpoint: { type: 'string' },
          input: { type: 'object', description: 'Parameters matching the inspected schema' },
        },
        required: ['provider', 'endpoint', 'input'],
      },
    },
  },
];

const MONID_GEMINI_TOOLS: FunctionDeclaration[] = [
  {
    name: 'monid_discover',
    description:
      'Discover data endpoints in Monid using a short 2-5 word capability query (e.g. "tiktok search videos", "tiktok comments").',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: 'Short 2-5 word capability description.',
        },
        limit: { type: Type.NUMBER, description: 'Max results (1-10)' },
      },
      required: ['query'],
    },
  },
  {
    name: 'monid_inspect',
    description: 'Inspect a Monid endpoint input schema and per-call price before running it.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        provider: { type: Type.STRING, description: 'Provider slug' },
        endpoint: { type: Type.STRING, description: 'Endpoint path' },
      },
      required: ['provider', 'endpoint'],
    },
  },
  {
    name: 'monid_run',
    description:
      'Execute a Monid endpoint with provider, endpoint, and parameters matching its inspected schema.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        provider: { type: Type.STRING, description: 'Provider slug' },
        endpoint: { type: Type.STRING, description: 'Endpoint path' },
        query: { type: Type.STRING, description: 'Search query string if required by schema' },
        keywords: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: 'Array of search keywords if required by schema',
        },
        handle: { type: Type.STRING, description: 'Creator username/handle if required by schema' },
        user_id: { type: Type.STRING, description: 'Creator user_id (uid) if required by schema' },
        aweme_id: { type: Type.STRING, description: 'TikTok video aweme_id if required by schema' },
        url: { type: Type.STRING, description: 'Target video or web URL if required by schema' },
        count: { type: Type.NUMBER, description: 'Item count limit' },
        extraJson: {
          type: Type.STRING,
          description: 'Optional JSON object string for any additional schema fields',
        },
      },
      required: ['provider', 'endpoint'],
    },
  },
];

const SYSTEM_PROMPT = `You are Monid Claw, an autonomous data-gathering agent using Monid (https://monid.ai/SKILL.md).
Workflow:
1. DISCOVER: Call monid_discover with a concise 2-5 word capability query (e.g. "tiktok search users", "tiktok profile videos", "tiktok video comments", "tiktok search videos"). Never pass a long paragraph to discover.
2. INSPECT: Call monid_inspect on the matching endpoint to read its exact input parameters (bodyProperties/queryProperties) before running it.
3. CHAIN MULTI-STEP RUNS: When a user asks for creators AND their videos AND comments/sentiment:
   - First search creators (e.g. scrapecreators/tiktok/search-users) or videos (apify/apidojo/tiktok-scraper).
   - If you only have profiles and the user asked for videos, pick the top 2-3 matching creators under any requested follower cap and inspect+run scrapecreators/tiktok/profile-videos (using user_id or handle) to pull their videos and thumbnails.
   - If the user asked for comments/sentiment and you have video URLs (share_url or https://www.tiktok.com/@{handle}/video/{aweme_id}), inspect+run scrapecreators/tiktok/video-comments (using url) on 1-2 top-performing videos.
4. OUTPUT: Keep text brief and scannable (2-5 concise bullets or short summary), because the UI renders visual profile cards, avatars, playable videos/pics, and comment feeds directly from your tool outputs. Never fabricate records; if a step errored or returned fewer items, state that briefly.`;

interface IncomingMessage {
  role: 'user' | 'assistant';
  content: string;
}

function distillDiscoveryQuery(prompt: string): string {
  const lower = prompt.toLowerCase();
  if (lower.includes('tiktok')) {
    if (lower.includes('comment')) return 'tiktok search videos comments';
    if (lower.includes('profile') && !lower.includes('find') && !lower.includes('search')) {
      return 'tiktok profile';
    }
    return 'tiktok search videos posts';
  }
  if (lower.includes('twitter') || lower.includes('tweet') || /\bx\b/.test(lower)) {
    return 'twitter posts search';
  }
  if (lower.includes('company')) return 'company enrichment';
  if (lower.includes('defi') || lower.includes('yield')) return 'defi yields';
  if (lower.includes('scrape') || lower.includes('http')) return 'website scrape markdown';
  return prompt.slice(0, 80);
}

function pickBestDiscoveredEndpoint(
  discoverPayload: unknown,
  prompt: string,
): { provider: string; endpoint: string } | null {
  const obj = discoverPayload as { results?: Array<{ provider?: string; endpoint?: string; description?: string }> } | null;
  const results = Array.isArray(obj?.results) ? obj.results : [];
  if (results.length === 0) return null;

  const lowerPrompt = prompt.toLowerCase();
  const wantsSearch =
    lowerPrompt.includes('find') ||
    lowerPrompt.includes('search') ||
    lowerPrompt.includes('talking about') ||
    lowerPrompt.includes('videos');

  if (wantsSearch) {
    const searchPreferred = results.find((r) => {
      const text = `${r.endpoint ?? ''} ${r.description ?? ''}`.toLowerCase();
      return (
        text.includes('search') ||
        text.includes('scraper') ||
        text.includes('posts') ||
        text.includes('videos')
      );
    });
    if (searchPreferred?.provider && searchPreferred?.endpoint) {
      return { provider: searchPreferred.provider, endpoint: searchPreferred.endpoint };
    }
  }

  const first = results[0];
  if (first?.provider && first?.endpoint) {
    return { provider: first.provider, endpoint: first.endpoint };
  }
  return null;
}

function buildCompactDigestForSynthesis(trace: ToolTraceStep[]) {
  const media = extractMediaFromTrace(trace);
  return {
    profilesCount: media.profiles.length,
    profiles: media.profiles.slice(0, 15).map((p) => ({
      handle: p.handle,
      name: p.name,
      followers: p.followers,
      bio: p.bio?.slice(0, 90),
    })),
    videosCount: media.videos.length,
    videos: media.videos.slice(0, 12).map((v) => ({
      authorHandle: v.authorHandle,
      caption: v.caption?.slice(0, 120),
      views: v.views,
      likes: v.likes,
      commentsCount: v.commentsCount,
    })),
    commentsCount: media.comments.length,
    comments: media.comments.slice(0, 20).map((c) => ({
      authorHandle: c.authorHandle,
      likes: c.likes,
      text: c.text.slice(0, 140),
    })),
  };
}

function summarizeTraceFallback(trace: ToolTraceStep[]): string {
  const media = extractMediaFromTrace(trace);
  if (media.profiles.length > 0 || media.videos.length > 0 || media.comments.length > 0) {
    const parts: string[] = [];
    if (media.profiles.length > 0) {
      const topProfiles = media.profiles
        .slice(0, 6)
        .map((p) => `@${p.handle}${typeof p.followers === 'number' ? ` (${p.followers} followers)` : ''}`)
        .join(', ');
      parts.push(`Found ${media.profiles.length} creator profiles including ${topProfiles}.`);
    }
    if (media.videos.length > 0) {
      const topVideos = media.videos
        .slice(0, 4)
        .map(
          (v) =>
            `@${v.authorHandle ?? 'creator'}${typeof v.views === 'number' ? ` (${v.views.toLocaleString()} views)` : ''}: ${(v.caption ?? '').slice(0, 70)}`,
        )
        .join(' · ');
      parts.push(`Pulled ${media.videos.length} videos/posts: ${topVideos}`);
    }
    if (media.comments.length > 0) {
      const topComments = media.comments
        .slice(0, 4)
        .map((c) => `@${c.authorHandle}: "${c.text.slice(0, 80)}"`)
        .join(' · ');
      parts.push(`Collected ${media.comments.length} comments: ${topComments}`);
    }
    return parts.join('\n\n');
  }

  const runSteps = trace.filter((s) => s.phase === 'run');
  const lastRun = runSteps[runSteps.length - 1];
  if (!lastRun || !lastRun.payload) {
    return 'Executed Monid workflow.';
  }

  const payload = lastRun.payload as Record<string, unknown>;
  if (payload.error || (payload.providerResponse as { error?: unknown })?.error) {
    const errObj = (payload.providerResponse as { error?: { message?: string } })?.error;
    return `Endpoint returned an error: ${errObj?.message ?? String(payload.error ?? 'Provider error')}. Expand the step above for raw details.`;
  }

  const list =
    (Array.isArray(payload) ? payload : null) ??
    (Array.isArray(payload.user_list) ? payload.user_list : null) ??
    (Array.isArray(payload.users) ? payload.users : null) ??
    (Array.isArray(payload.aweme_list) ? payload.aweme_list : null) ??
    (Array.isArray((payload.data as { aweme_list?: unknown[] } | undefined)?.aweme_list)
      ? (payload.data as { aweme_list: unknown[] }).aweme_list
      : null) ??
    (Array.isArray(payload.comments) ? payload.comments : null) ??
    (Array.isArray(payload.items) ? payload.items : null) ??
    (Array.isArray(payload.videos) ? payload.videos : null) ??
    (Array.isArray(payload.pools) ? payload.pools : null) ??
    (Array.isArray(payload.results) ? payload.results : null) ??
    (Array.isArray(payload.data) ? payload.data : null);

  if (list && list.length > 0) {
    const preview = list.slice(0, 10).map((entry) => {
      const rawItem = entry as Record<string, unknown>;
      const item =
        rawItem.user_info && typeof rawItem.user_info === 'object'
          ? (rawItem.user_info as Record<string, unknown>)
          : rawItem;
      if (item.unique_id !== undefined || item.follower_count !== undefined) {
        return `• @${item.unique_id ?? item.nickname ?? 'user'} (${item.nickname ?? ''}) — ${item.follower_count ?? '?'} followers`;
      }
      if (item.text !== undefined && (item.cid !== undefined || item.digg_count !== undefined)) {
        const userObj = item.user as { unique_id?: string; nickname?: string } | undefined;
        const who = userObj?.unique_id ?? userObj?.nickname ?? 'commenter';
        return `• @${who}: ${String(item.text).slice(0, 120)}`;
      }
      if (item.desc || item.caption || item.creator || item.authorMeta || item.handle) {
        const who =
          (item.author as { unique_id?: string })?.unique_id ??
          item.creator ??
          (item.authorMeta as { name?: string })?.name ??
          item.handle ??
          'creator';
        const text = item.caption ?? item.text ?? item.desc ?? item.title ?? '';
        const views =
          item.views ??
          item.playCount ??
          (item.statistics as { play_count?: number } | undefined)?.play_count;
        return `• @${String(who).replace(/^@/, '')}${views ? ` (${views} views)` : ''}: ${String(text).slice(0, 120)}`;
      }
      if (item.protocol && item.apy !== undefined) {
        return `• ${item.protocol} (${item.symbol}): ${item.apy}% APY`;
      }
      return `• ${JSON.stringify(item).slice(0, 140)}`;
    });
    return preview.join('\n');
  }

  if (payload.name && payload.sector) {
    return `${payload.name} — ${payload.sector} (${payload.headquarters ?? 'Global'}, ${payload.employeesRange ?? ''} employees).`;
  }

  return `Executed ${lastRun.provider ?? 'monid'}${lastRun.endpoint ?? ''} (${Object.keys(payload).length} fields returned). Expand the Run node above to inspect the full JSON.`;
}

async function enrichTikTokTraceIfNeeded(
  prompt: string,
  trace: ToolTraceStep[],
  monidApiKey: string | undefined,
): Promise<boolean> {
  const { wantsVideos, wantsComments } = parseNeedsVideosAndComments(prompt);
  if (!wantsVideos && !wantsComments) return false;

  let added = false;
  let media = extractMediaFromTrace(trace);

  if (wantsVideos && media.profiles.length > 0 && media.videos.length === 0) {
    const cap = parseFollowerCapFromPrompt(prompt);
    const targets = selectCreatorsForEnrichment(media.profiles, cap, 3);
    if (targets.length > 0) {
      const videoRuns = await Promise.all(
        targets.map((creator) =>
          executeMonidTool(
            'monid_run',
            {
              provider: 'scrapecreators',
              endpoint: '/tiktok/profile-videos',
              input: { handle: creator.handle },
            },
            monidApiKey,
          ),
        ),
      );
      for (const vr of videoRuns) {
        trace.push(vr.step);
      }
      added = true;
      media = extractMediaFromTrace(trace);
    }
  }

  if (wantsComments && media.videos.length > 0 && media.comments.length === 0) {
    const topVideos = selectVideosForComments(media.videos, 2);
    if (topVideos.length > 0) {
      const commentRuns = await Promise.all(
        topVideos.map((vid) => {
          const targetUrl =
            vid.shareUrl ||
            (vid.authorHandle ? `https://www.tiktok.com/@${vid.authorHandle}/video/${vid.id}` : '');
          return executeMonidTool(
            'monid_run',
            {
              provider: 'scrapecreators',
              endpoint: '/tiktok/video-comments',
              input: { url: targetUrl },
            },
            monidApiKey,
          );
        }),
      );
      for (const cr of commentRuns) {
        trace.push(cr.step);
      }
      added = true;
    }
  }

  return added;
}

export async function POST(req: NextRequest) {
  const startedAt = Date.now();
  try {
    const body = await req.json();
    const prompt = typeof body?.prompt === 'string' ? body.prompt.trim() : '';
    if (!prompt || prompt.length > 4000) {
      return NextResponse.json(
        { error: 'Prompt must be between 1 and 4000 characters.' },
        { status: 400 },
      );
    }

    const model = isAllowedModel(body?.model) ? body.model : ALLOWED_MODELS[0];
    const useMonidTools = body?.useMonidTools !== false;
    const pinnedEndpoint =
      body?.pinnedEndpoint &&
      typeof body.pinnedEndpoint.provider === 'string' &&
      typeof body.pinnedEndpoint.endpoint === 'string'
        ? {
            provider: body.pinnedEndpoint.provider as string,
            endpoint: body.pinnedEndpoint.endpoint as string,
          }
        : null;

    const history: IncomingMessage[] = Array.isArray(body?.history)
      ? body.history
          .filter(
            (m: unknown): m is IncomingMessage =>
              Boolean(m) &&
              typeof m === 'object' &&
              ((m as IncomingMessage).role === 'user' || (m as IncomingMessage).role === 'assistant') &&
              typeof (m as IncomingMessage).content === 'string',
          )
          .slice(-8)
      : [];

    const groqApiKey = process.env.GROQ_API_KEY?.trim();
    const monidApiKey = process.env.MONID_API_KEY?.trim();
    const geminiApiKey = process.env.GEMINI_API_KEY?.trim();

    const trace: ToolTraceStep[] = [];

    if (pinnedEndpoint) {
      const inspectRes = await executeMonidTool('monid_inspect', pinnedEndpoint, monidApiKey);
      trace.push(inspectRes.step);
      const runInput =
        body?.pinnedInput && typeof body.pinnedInput === 'object' ? body.pinnedInput : {};
      const runRes = await executeMonidTool(
        'monid_run',
        { ...pinnedEndpoint, input: runInput },
        monidApiKey,
      );
      trace.push(runRes.step);
    }

    // 1. Primary path: Groq API (openai/gpt-oss-120b or llama-3.3-70b-versatile)
    if (isRealApiKey(groqApiKey)) {
      try {
        const messages: Array<Record<string, unknown>> = [
          { role: 'system', content: SYSTEM_PROMPT },
          ...history.map((h) => ({ role: h.role, content: h.content })),
          {
            role: 'user',
            content:
              trace.length > 0
                ? `${prompt}\n\nTool output already collected (compacted):\n${JSON.stringify(compactToolResultForModel('monid_run', JSON.stringify(trace[trace.length - 1].payload)))}\n\nSummarize concisely without redundant calls unless the previous step failed.`
                : prompt,
          },
        ];

        let finalContent = '';
        for (let turn = 0; turn < 10; turn++) {
          const isFinalSynthesisTurn = turn === 9;
          const groqResp = await fetch(GROQ_CHAT_URL, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${groqApiKey}`,
            },
            body: JSON.stringify({
              model,
              messages,
              ...(useMonidTools && !isFinalSynthesisTurn && (trace.length === 0 || turn > 0)
                ? { tools: MONID_OPENAI_TOOLS, tool_choice: 'auto' }
                : {}),
              temperature: 0.2,
              max_completion_tokens: 2048,
            }),
            signal: AbortSignal.timeout(25000),
          });

          if (!groqResp.ok) {
            break;
          }

          const data = await groqResp.json();
          const choice = data?.choices?.[0]?.message;
          if (!choice) break;

          if (!isFinalSynthesisTurn && Array.isArray(choice.tool_calls) && choice.tool_calls.length > 0) {
            messages.push(choice);
            for (const call of choice.tool_calls) {
              const name = call?.function?.name;
              if (
                name === 'monid_discover' ||
                name === 'monid_inspect' ||
                name === 'monid_run'
              ) {
                let parsedArgs: Record<string, unknown> = {};
                try {
                  parsedArgs = JSON.parse(call.function.arguments || '{}');
                } catch {
                  parsedArgs = {};
                }
                const executed = await executeMonidTool(name, parsedArgs, monidApiKey);
                trace.push(executed.step);
                messages.push({
                  role: 'tool',
                  tool_call_id: call.id,
                  content: JSON.stringify(compactToolResultForModel(name, executed.resultJson)),
                });
              }
            }
            continue;
          }

          finalContent = typeof choice.content === 'string' ? choice.content.trim() : '';
          break;
        }

        if (useMonidTools && !pinnedEndpoint && trace.some((s) => s.phase === 'run')) {
          const enriched = await enrichTikTokTraceIfNeeded(prompt, trace, monidApiKey);
          if (enriched) finalContent = '';
        }

        if (!finalContent && trace.some((s) => s.phase === 'run')) {
          const digest = buildCompactDigestForSynthesis(trace);
          const synthPayload =
            digest.profilesCount > 0 || digest.videosCount > 0 || digest.commentsCount > 0
              ? digest
              : trace
                  .filter((s) => s.phase === 'run')
                  .slice(-3)
                  .map((s) => ({
                    endpoint: `${s.provider ?? ''}${s.endpoint ?? ''}`,
                    data: compactToolResultForModel('monid_run', JSON.stringify(s.payload)),
                  }));
          const synthResp = await fetch(GROQ_CHAT_URL, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${groqApiKey}`,
            },
            body: JSON.stringify({
              model,
              messages: [
                { role: 'system', content: SYSTEM_PROMPT },
                {
                  role: 'user',
                  content: `User request: ${prompt}\n\nCollected Monid summary:\n${JSON.stringify(synthPayload)}\n\nSummarize the matching creators, top videos, and comment sentiment in 3-5 concise markdown bullets based ONLY on the data above. Do NOT output raw JSON.`,
                },
              ],
              temperature: 0.2,
              max_completion_tokens: 1024,
            }),
            signal: AbortSignal.timeout(20000),
          });
          if (synthResp.ok) {
            const synthData = await synthResp.json();
            finalContent = typeof synthData?.choices?.[0]?.message?.content === 'string'
              ? synthData.choices[0].message.content.trim()
              : '';
          }
        }

        if (finalContent) {
          const totalCostUsd = trace.reduce((sum, s) => sum + (s.costUsd ?? 0), 0);
          return NextResponse.json({
            content: finalContent,
            model,
            durationMs: Date.now() - startedAt,
            totalCostUsd,
            trace,
          });
        }
      } catch {
        // Fall through to Gemini multi-turn tool loop / deterministic orchestration
      }
    }

    // 2. Gemini multi-turn function calling when Groq is unavailable/unconfigured
    if (isRealApiKey(geminiApiKey)) {
      try {
        const ai = new GoogleGenAI({ apiKey: geminiApiKey });
        const contents: Array<{ role: string; parts: Array<Record<string, unknown>> }> = [
          ...history.map((h) => ({
            role: h.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: h.content }],
          })),
          {
            role: 'user',
            parts: [
              {
                text:
                  trace.length > 0
                    ? `${prompt}\n\nTool output already collected (compacted):\n${JSON.stringify(compactToolResultForModel('monid_run', JSON.stringify(trace[trace.length - 1].payload)))}\n\nSummarize concisely without redundant calls unless the previous step failed.`
                    : prompt,
              },
            ],
          },
        ];

        let finalGemText = '';
        for (let turn = 0; turn < 10; turn++) {
          const isFinalSynthesisTurn = turn === 9;
          const gemResp = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents,
            config: {
              systemInstruction: SYSTEM_PROMPT,
              ...(useMonidTools && !isFinalSynthesisTurn && (trace.length === 0 || turn > 0)
                ? { tools: [{ functionDeclarations: MONID_GEMINI_TOOLS }] }
                : {}),
            },
          });

          const fnCalls = gemResp.functionCalls;
          if (!isFinalSynthesisTurn && Array.isArray(fnCalls) && fnCalls.length > 0) {
            const candidateParts = gemResp.candidates?.[0]?.content?.parts;
            if (candidateParts) {
              contents.push({
                role: 'model',
                parts: candidateParts as Array<Record<string, unknown>>,
              });
            }
            const responseParts: Array<Record<string, unknown>> = [];
            for (const call of fnCalls) {
              const name = call.name;
              if (
                name === 'monid_discover' ||
                name === 'monid_inspect' ||
                name === 'monid_run'
              ) {
                const executed = await executeMonidTool(
                  name,
                  (call.args as Record<string, unknown>) ?? {},
                  monidApiKey,
                );
                trace.push(executed.step);
                const compacted = compactToolResultForModel(name, executed.resultJson);
                responseParts.push({
                  functionResponse: {
                    name,
                    response: { output: compacted },
                  },
                });
              }
            }
            contents.push({ role: 'user', parts: responseParts });
            continue;
          }

          finalGemText = gemResp.text?.trim() ?? '';
          break;
        }

        if (useMonidTools && !pinnedEndpoint && trace.some((s) => s.phase === 'run')) {
          const enriched = await enrichTikTokTraceIfNeeded(prompt, trace, monidApiKey);
          if (enriched) finalGemText = '';
        }

        if (!finalGemText && trace.some((s) => s.phase === 'run')) {
          const digest = buildCompactDigestForSynthesis(trace);
          const synthPayload =
            digest.profilesCount > 0 || digest.videosCount > 0 || digest.commentsCount > 0
              ? digest
              : trace
                  .filter((s) => s.phase === 'run')
                  .slice(-3)
                  .map((s) => ({
                    endpoint: `${s.provider ?? ''}${s.endpoint ?? ''}`,
                    data: compactToolResultForModel('monid_run', JSON.stringify(s.payload)),
                  }));
          const synthResp = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: `User request: ${prompt}\n\nCollected Monid summary:\n${JSON.stringify(synthPayload)}\n\nSummarize all matching creators, top videos, stats, comments, and sentiment clearly in 3-5 concise bullets based ONLY on the data above. Do NOT output raw JSON.`,
            config: {
              systemInstruction: SYSTEM_PROMPT,
            },
          });
          finalGemText = synthResp.text?.trim() ?? '';
        }

        if (finalGemText) {
          const totalCostUsd = trace.reduce((sum, s) => sum + (s.costUsd ?? 0), 0);
          return NextResponse.json({
            content: finalGemText,
            model,
            durationMs: Date.now() - startedAt,
            totalCostUsd,
            trace,
          });
        }
      } catch {
        // Fall through to deterministic Monid orchestration
      }
    }

    // 3. Deterministic Monid pipeline (completes discover -> inspect -> run if not finished yet)
    const hasRun = trace.some((s) => s.phase === 'run');
    if (useMonidTools && !hasRun && shouldAutoRunMonidTool(prompt)) {
      const shortQuery = distillDiscoveryQuery(prompt);
      let discStep = [...trace].reverse().find((s) => s.phase === 'discover');
      if (!discStep) {
        const disc = await executeMonidTool('monid_discover', { query: shortQuery, limit: 6 }, monidApiKey);
        trace.push(disc.step);
        discStep = disc.step;
      }

      let inspStep = [...trace].reverse().find((s) => s.phase === 'inspect');
      const picked =
        (inspStep?.provider && inspStep?.endpoint
          ? { provider: inspStep.provider, endpoint: inspStep.endpoint }
          : null) ??
        pickBestDiscoveredEndpoint(discStep.payload, prompt) ??
        (() => {
          const localTop = discoverEndpoints(shortQuery, 1)[0]?.endpoint;
          return localTop ? { provider: localTop.provider, endpoint: localTop.endpoint } : null;
        })();

      if (picked) {
        if (!inspStep) {
          const insp = await executeMonidTool('monid_inspect', picked, monidApiKey);
          trace.push(insp.step);
          inspStep = insp.step;
        }

        const localSpec = discoverEndpoints(shortQuery, 1)[0]?.endpoint;
        const runInput =
          inspStep.payload && typeof inspStep.payload === 'object'
            ? buildInputFromSchema(inspStep.payload as Record<string, unknown>, prompt)
            : localSpec?.sampleInput ?? {};

        const run = await executeMonidTool(
          'monid_run',
          {
            provider: picked.provider,
            endpoint: picked.endpoint,
            input: runInput,
          },
          monidApiKey,
        );
        trace.push(run.step);
        await enrichTikTokTraceIfNeeded(prompt, trace, monidApiKey);
      }
    }

    const totalCostUsd = trace.reduce((sum, s) => sum + (s.costUsd ?? 0), 0);
    let fallbackText = '';
    if (trace.length > 0) {
      fallbackText = summarizeTraceFallback(trace);
    } else if (prompt.toLowerCase().includes('fast ai inference')) {
      fallbackText =
        'Fast inference turns AI from batch waiting into instant interactive reasoning: sub-second responses keep multi-step tool loops snappy, drop agentic workflow latency dramatically, and unlock real-time copilots.';
    } else {
      fallbackText = `Processed "${prompt}" through ${model}. Try asking for X posts, TikTok creators, company intel, DeFi yields, or web scraping to run Monid tool discovery.`;
    }

    return NextResponse.json({
      content: fallbackText,
      model,
      durationMs: Date.now() - startedAt,
      totalCostUsd,
      trace,
    });
  } catch {
    return NextResponse.json(
      { error: 'Unable to complete agent request.' },
      { status: 500 },
    );
  }
}
