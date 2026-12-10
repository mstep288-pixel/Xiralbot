import {
  discoverEndpoints,
  inspectEndpoint,
  simulateEndpointRun,
  type ToolTraceStep,
} from './monid-catalog';

export const ALLOWED_MODELS = ['openai/gpt-oss-120b', 'llama-3.3-70b-versatile'] as const;
export type AllowedModel = (typeof ALLOWED_MODELS)[number];

export function isAllowedModel(value: unknown): value is AllowedModel {
  return typeof value === 'string' && (ALLOWED_MODELS as readonly string[]).includes(value);
}

export function isRealApiKey(value: string | undefined, placeholderPrefix = 'MY_'): value is string {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.startsWith(placeholderPrefix)) return false;
  return trimmed.length > 8;
}

function extractMonidPriceUsd(payload: Record<string, unknown> | null | undefined): number | undefined {
  if (!payload || typeof payload !== 'object') return undefined;
  const cost = payload.cost as { value?: unknown } | undefined;
  if (cost && typeof cost.value === 'number') return cost.value;

  const billing = payload.billing as {
    reportedCost?: { value?: unknown; unit?: unknown };
    calculatedCost?: { value?: unknown; unit?: unknown };
  } | undefined;
  const micro = billing?.reportedCost?.value ?? billing?.calculatedCost?.value;
  const unit = billing?.reportedCost?.unit ?? billing?.calculatedCost?.unit;
  if (typeof micro === 'number') {
    return unit === 'MICRO_DOLLAR' ? micro / 1_000_000 : micro;
  }

  const price = payload.price as { amount?: { value?: unknown } } | undefined;
  if (price?.amount && typeof price.amount.value === 'number') {
    return price.amount.value;
  }
  return undefined;
}

async function pollMonidRun(
  runId: string,
  monidApiKey: string,
  timeoutMs = 45000,
): Promise<Record<string, unknown>> {
  const deadline = Date.now() + timeoutMs;
  let lastPayload: Record<string, unknown> = { runId, status: 'RUNNING' };

  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    const pollResp = await fetch(`https://api.monid.ai/v1/runs/${encodeURIComponent(runId)}`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${monidApiKey}`,
      },
    });
    if (!pollResp.ok) {
      break;
    }
    const data = (await pollResp.json()) as Record<string, unknown>;
    lastPayload = data;
    const status = typeof data.status === 'string' ? data.status : '';
    if (
      status === 'COMPLETED' ||
      status === 'FAILED' ||
      status === 'BLOCKED' ||
      status === 'STOPPED' ||
      status === 'TIMED_OUT'
    ) {
      return data;
    }
  }
  return lastPayload;
}

export function compactToolResultForModel(
  toolName: 'monid_discover' | 'monid_inspect' | 'monid_run',
  rawJson: string,
): unknown {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { raw: rawJson.slice(0, 6000) };
  }

  if (!parsed || typeof parsed !== 'object') return parsed;

  if (toolName === 'monid_inspect') {
    const obj = parsed as Record<string, unknown>;
    const compactProps = (props: unknown) => {
      if (!props || typeof props !== 'object') return undefined;
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(props as Record<string, unknown>)) {
        if (!v || typeof v !== 'object') continue;
        const field = v as Record<string, unknown>;
        const entry: Record<string, unknown> = {
          type: field.type,
        };
        if (field.description && typeof field.description === 'string') {
          entry.description = field.description.slice(0, 160);
        }
        if (field.default !== undefined) entry.default = field.default;
        if (field.example !== undefined) entry.example = field.example;
        if (Array.isArray(field.enum)) {
          entry.enum = field.enum.length > 10 ? [...field.enum.slice(0, 8), '...'] : field.enum;
        }
        out[k] = entry;
      }
      return out;
    };

    const inputObj = obj.input as Record<string, unknown> | undefined;
    const bodyObj = inputObj?.body as Record<string, unknown> | undefined;
    const queryObj = inputObj?.queryParams as Record<string, unknown> | undefined;
    const pathObj = inputObj?.pathParams as Record<string, unknown> | undefined;
    return {
      provider: obj.provider,
      endpoint: obj.endpoint,
      method: obj.method,
      description: typeof obj.description === 'string' ? obj.description.slice(0, 300) : undefined,
      price: obj.price,
      input: inputObj
        ? {
            bodyType: inputObj.bodyType,
            bodyRequired: Array.isArray(bodyObj?.required) ? bodyObj.required : undefined,
            bodyProperties: compactProps(bodyObj?.properties),
            queryRequired: Array.isArray(queryObj?.required) ? queryObj.required : undefined,
            queryProperties: compactProps(queryObj?.properties),
            pathRequired: Array.isArray(pathObj?.required) ? pathObj.required : undefined,
            pathProperties: compactProps(pathObj?.properties),
          }
        : obj.inputSchema,
    };
  }

  if (toolName === 'monid_run') {
    const noisyKeys = new Set([
      'extra',
      'log_pb',
      'global_doodle_config',
      'challenge_list',
      'music_list',
      'qc',
      'rid',
      'search_highlight',
      'advance_feature_item_order',
      'advanced_feature_info',
      'can_message_follow_status_list',
      'followers_detail',
      'mutual_relation_avatars',
      'platform_sync_info',
      'relative_users',
      'user_now_pack_info',
      'user_spark_info',
      'user_tags',
      'white_cover_url',
      'ad_cover_url',
      'video_icon',
      'cover_url',
      'item_list',
      'cha_list',
      'events',
      'fake_data_info',
      'text_extra',
      'cover',
      'origin_cover',
      'dynamic_cover',
      'play_addr',
      'download_addr',
      'bit_rate',
      'image_post_info',
      'music',
      'share_info',
      'risk_infos',
      'status',
    ]);

    const pruneEntry = (item: unknown, depth = 0): unknown => {
      if (!item || typeof item !== 'object') return item;
      if (Array.isArray(item)) return item.slice(0, 15).map((el) => pruneEntry(el, depth + 1));
      if (depth > 5) return undefined;
      const rec = item as Record<string, unknown>;
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(rec)) {
        if (k.startsWith('avatar_') || noisyKeys.has(k) || v === null) continue;
        if (Array.isArray(v)) {
          if (v.length > 0) out[k] = v.slice(0, 15).map((el) => pruneEntry(el, depth + 1));
        } else if (typeof v === 'string' && v.length > 220) {
          out[k] = v.slice(0, 220);
        } else if (v && typeof v === 'object') {
          const pruned = pruneEntry(v, depth + 1);
          if (pruned !== undefined) out[k] = pruned;
        } else {
          out[k] = v;
        }
      }
      return out;
    };

    const obj = parsed as Record<string, unknown>;
    const rawOut = obj.output ?? obj;
    return pruneEntry(rawOut);
  }

  return parsed;
}

export function buildInputFromSchema(
  inspectPayload: Record<string, unknown>,
  userPrompt: string,
): Record<string, unknown> {
  const inputObj = inspectPayload.input as
    | {
        body?: { properties?: Record<string, Record<string, unknown>> };
        queryParams?: { properties?: Record<string, Record<string, unknown>> };
      }
    | undefined;

  const props =
    inputObj?.body?.properties ??
    inputObj?.queryParams?.properties ??
    (inspectPayload.inputSchema as Record<string, Record<string, unknown>> | undefined);

  if (!props || typeof props !== 'object') {
    return { query: userPrompt.slice(0, 120) };
  }

  const built: Record<string, unknown> = {};
  const compactQuery = userPrompt
    .replace(/^(find|search|pull|get|fetch|list)\s+\d*\s*/i, '')
    .slice(0, 90)
    .trim();

  for (const [key, schema] of Object.entries(props)) {
    const type = typeof schema?.type === 'string' ? schema.type : '';
    const lowerKey = key.toLowerCase();

    if (
      lowerKey === 'keywords' ||
      lowerKey === 'searchterms' ||
      lowerKey === 'searchqueries' ||
      lowerKey === 'queries'
    ) {
      built[key] = [compactQuery || userPrompt.slice(0, 80)];
    } else if (
      (type === 'string' || !type) &&
      (lowerKey === 'query' || lowerKey === 'keyword' || lowerKey === 'q')
    ) {
      built[key] = compactQuery || userPrompt.slice(0, 80);
    } else if (lowerKey === 'maxitems' || lowerKey === 'resultsperpage' || lowerKey === 'limit') {
      built[key] = 20;
    }
  }
  return built;
}

export async function executeMonidTool(
  toolName: 'monid_discover' | 'monid_inspect' | 'monid_run',
  args: Record<string, unknown>,
  monidApiKey?: string,
): Promise<{ step: ToolTraceStep; resultJson: string }> {
  const started = Date.now();
  const liveMonidKey = isRealApiKey(monidApiKey) ? monidApiKey : undefined;

  if (toolName === 'monid_discover') {
    const query = typeof args.query === 'string' ? args.query.slice(0, 400) : '';
    const limit = typeof args.limit === 'number' ? Math.min(Math.max(args.limit, 1), 15) : 5;

    if (liveMonidKey) {
      try {
        const resp = await fetch('https://api.monid.ai/v1/discover', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${liveMonidKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ query, limit }),
        });
        const payload = (await resp.json()) as Record<string, unknown>;
        if (!resp.ok) {
          return {
            step: {
              id: `step-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              phase: 'discover',
              title: `Discover "${query}" (HTTP ${resp.status})`,
              durationMs: Date.now() - started,
              payload,
            },
            resultJson: JSON.stringify(payload),
          };
        }
        return {
          step: {
            id: `step-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            phase: 'discover',
            title: `Discover "${query}"`,
            durationMs: Date.now() - started,
            payload,
          },
          resultJson: JSON.stringify(payload),
        };
      } catch (err) {
        const errPayload = { error: err instanceof Error ? err.message : 'Discover request failed' };
        return {
          step: {
            id: `step-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            phase: 'discover',
            title: `Discover "${query}" (error)`,
            durationMs: Date.now() - started,
            payload: errPayload,
          },
          resultJson: JSON.stringify(errPayload),
        };
      }
    }

    const matches = discoverEndpoints(query, limit).map((m) => ({
      provider: m.endpoint.provider,
      endpoint: m.endpoint.endpoint,
      name: m.endpoint.name,
      priceUsd: m.endpoint.priceUsd,
      unit: m.endpoint.unit,
      score: m.score,
    }));

    return {
      step: {
        id: `step-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        phase: 'discover',
        title: `Discover "${query || 'endpoints'}"`,
        durationMs: Date.now() - started,
        payload: { results: matches },
      },
      resultJson: JSON.stringify({ results: matches }),
    };
  }

  if (toolName === 'monid_inspect') {
    const provider = typeof args.provider === 'string' ? args.provider : 'exa';
    const endpoint = typeof args.endpoint === 'string' ? args.endpoint : '/search';

    if (liveMonidKey) {
      try {
        const resp = await fetch('https://api.monid.ai/v1/inspect', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${liveMonidKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ provider, endpoint }),
        });
        const payload = (await resp.json()) as Record<string, unknown>;
        const costUsd = extractMonidPriceUsd(payload);
        return {
          step: {
            id: `step-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            phase: 'inspect',
            title: resp.ok ? `Inspect ${provider}${endpoint}` : `Inspect ${provider}${endpoint} (${resp.status})`,
            provider,
            endpoint,
            costUsd,
            durationMs: Date.now() - started,
            payload,
          },
          resultJson: JSON.stringify(payload),
        };
      } catch (err) {
        const errPayload = { error: err instanceof Error ? err.message : 'Inspect request failed' };
        return {
          step: {
            id: `step-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            phase: 'inspect',
            title: `Inspect ${provider}${endpoint} (error)`,
            provider,
            endpoint,
            durationMs: Date.now() - started,
            payload: errPayload,
          },
          resultJson: JSON.stringify(errPayload),
        };
      }
    }

    const spec = inspectEndpoint(provider, endpoint);
    const payload = spec
      ? {
          provider: spec.provider,
          endpoint: spec.endpoint,
          priceUsd: spec.priceUsd,
          unit: spec.unit,
          inputSchema: spec.inputSchema,
        }
      : { provider, endpoint, error: 'Endpoint not found in catalog' };

    return {
      step: {
        id: `step-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        phase: 'inspect',
        title: `Inspect ${provider}${endpoint}`,
        provider,
        endpoint,
        costUsd: spec?.priceUsd,
        durationMs: Date.now() - started,
        payload,
      },
      resultJson: JSON.stringify(payload),
    };
  }

  // monid_run
  const provider = typeof args.provider === 'string' ? args.provider : 'exa';
  const endpoint = typeof args.endpoint === 'string' ? args.endpoint : '/search';
  let input: Record<string, unknown> = {};
  if (args.input && typeof args.input === 'object' && !Array.isArray(args.input)) {
    input = { ...(args.input as Record<string, unknown>) };
  }
  const jsonStr =
    typeof args.inputJson === 'string'
      ? args.inputJson
      : typeof args.extraJson === 'string'
        ? args.extraJson
        : '';
  if (jsonStr.trim()) {
    try {
      const parsedInput = JSON.parse(jsonStr);
      if (parsedInput && typeof parsedInput === 'object' && !Array.isArray(parsedInput)) {
        input = { ...input, ...(parsedInput as Record<string, unknown>) };
      }
    } catch {
      // Ignore malformed optional JSON
    }
  }
  const flatKeys = [
    'query',
    'keyword',
    'keywords',
    'searchTerms',
    'username',
    'handle',
    'user_id',
    'sec_uid',
    'aweme_id',
    'videoUrl',
    'url',
    'maxItems',
    'count',
    'region',
    'cursor',
  ];
  for (const fk of flatKeys) {
    if (args[fk] !== undefined && input[fk] === undefined) {
      input[fk] = args[fk];
    }
  }

  if (liveMonidKey) {
    // Normalize scrapecreators inputs into { queryParams: { ... } } expected by Monid
    if (
      provider.toLowerCase() === 'scrapecreators' &&
      !input.queryParams &&
      !input.body &&
      !input.pathParams
    ) {
      input = { queryParams: { ...input } };
    }

    try {
      const resp = await fetch('https://api.monid.ai/v1/run', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${liveMonidKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ provider, endpoint, input }),
      });

      let payload = (await resp.json()) as Record<string, unknown>;

      // Handle async 202 runs via GET /v1/runs/:runId polling
      const status = typeof payload.status === 'string' ? payload.status : '';
      const runId = typeof payload.runId === 'string' ? payload.runId : '';
      if ((resp.status === 202 || status === 'READY' || status === 'RUNNING') && runId) {
        payload = await pollMonidRun(runId, liveMonidKey);
      }

      const costUsd = extractMonidPriceUsd(payload);
      let displayOutput = payload.output ?? payload;

      // Materialize offloaded Monid download_link JSON responses
      const maybeData = (displayOutput as { data?: { download_link?: unknown } })?.data;
      const downloadLink =
        typeof maybeData?.download_link === 'string'
          ? maybeData.download_link
          : typeof (displayOutput as { download_link?: unknown })?.download_link === 'string'
            ? ((displayOutput as { download_link: string }).download_link)
            : null;
      if (downloadLink && downloadLink.startsWith('http')) {
        try {
          const dlResp = await fetch(downloadLink, { signal: AbortSignal.timeout(15000) });
          if (dlResp.ok) {
            const dlJson = (await dlResp.json()) as Record<string, unknown>;
            if (Array.isArray(dlJson?.aweme_list) && dlJson.aweme_list.length > 15) {
              dlJson.aweme_list = dlJson.aweme_list.slice(0, 15);
            }
            if (Array.isArray(dlJson?.comments) && dlJson.comments.length > 25) {
              dlJson.comments = dlJson.comments.slice(0, 25);
            }
            displayOutput = dlJson;
            payload = { ...payload, output: dlJson };
          }
        } catch {
          // Keep original output with download_link if external fetch fails
        }
      }

      return {
        step: {
          id: `step-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          phase: 'run',
          title: resp.ok
            ? `Run ${provider}${endpoint}`
            : `Run ${provider}${endpoint} (${resp.status})`,
          provider,
          endpoint,
          costUsd,
          durationMs: Date.now() - started,
          payload: displayOutput,
        },
        resultJson: JSON.stringify(payload),
      };
    } catch (err) {
      const errPayload = { error: err instanceof Error ? err.message : 'Run request failed' };
      return {
        step: {
          id: `step-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          phase: 'run',
          title: `Run ${provider}${endpoint} (error)`,
          provider,
          endpoint,
          durationMs: Date.now() - started,
          payload: errPayload,
        },
        resultJson: JSON.stringify(errPayload),
      };
    }
  }

  const simulated = simulateEndpointRun(provider, endpoint, input);
  return {
    step: {
      id: `step-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      phase: 'run',
      title: `Run ${provider}${endpoint}`,
      provider,
      endpoint,
      costUsd: simulated.costUsd,
      durationMs: Date.now() - started,
      payload: simulated.data,
    },
    resultJson: JSON.stringify(simulated),
  };
}

export function shouldAutoRunMonidTool(prompt: string): boolean {
  const lower = prompt.toLowerCase();
  const triggers = [
    'twitter',
    'x post',
    'x trends',
    'tweet',
    'scrape',
    'company',
    'enrich',
    'defi',
    'yield',
    'stock',
    'quote',
    'douyin',
    'tiktok',
    'search',
    'monid',
    'apify',
    'exa',
    'firecrawl',
    'creator',
    'followers',
    'videos',
    'comments',
    'profile',
    'find ',
    'pull ',
  ];
  return triggers.some((t) => lower.includes(t));
}

export function parseFollowerCapFromPrompt(prompt: string): number | null {
  const match = prompt.match(/(?:under|below|less\s+than|<)\s*(\d+(?:\.\d+)?)\s*(k|m)?\s*(?:followers)?/i);
  if (!match) return null;
  const num = Number(match[1]);
  if (!Number.isFinite(num) || num <= 0) return null;
  const suffix = (match[2] ?? '').toLowerCase();
  if (suffix === 'k') return Math.round(num * 1000);
  if (suffix === 'm') return Math.round(num * 1_000_000);
  return Math.round(num);
}

export function parseNeedsVideosAndComments(prompt: string): {
  wantsVideos: boolean;
  wantsComments: boolean;
} {
  const lower = prompt.toLowerCase();
  const isTikTok = lower.includes('tiktok');
  return {
    wantsVideos: isTikTok && (lower.includes('video') || lower.includes('post') || lower.includes('clip')),
    wantsComments: isTikTok && (lower.includes('comment') || lower.includes('sentiment')),
  };
}

export function selectCreatorsForEnrichment<T extends { handle: string; followers?: number }>(
  profiles: T[],
  maxFollowers: number | null,
  limit = 3,
): T[] {
  const seen = new Set<string>();
  const unique = profiles.filter((p) => {
    const key = p.handle.replace(/^@/, '').toLowerCase();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  if (maxFollowers !== null) {
    const underCap = unique.filter(
      (p) => typeof p.followers === 'number' && p.followers > 0 && p.followers <= maxFollowers,
    );
    if (underCap.length > 0) {
      return underCap
        .sort((a, b) => (b.followers ?? 0) - (a.followers ?? 0))
        .slice(0, limit);
    }
  }
  return unique.slice(0, limit);
}

export function selectVideosForComments<
  T extends { id: string; authorHandle?: string; shareUrl?: string; views?: number; likes?: number; commentsCount?: number },
>(videos: T[], limit = 2): T[] {
  return [...videos]
    .filter((v) => Boolean(v.shareUrl || (v.authorHandle && v.id)))
    .sort((a, b) => {
      const scoreB = (b.commentsCount ?? 0) * 100 + (b.views ?? 0) + (b.likes ?? 0) * 5;
      const scoreA = (a.commentsCount ?? 0) * 100 + (a.views ?? 0) + (a.likes ?? 0) * 5;
      return scoreB - scoreA;
    })
    .slice(0, limit);
}

