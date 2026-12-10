export type MonidCategory = 'All' | 'Social' | 'Web' | 'Enrich' | 'Finance' | 'Media';

export interface MonidEndpoint {
  id: string;
  provider: string;
  endpoint: string;
  name: string;
  category: Exclude<MonidCategory, 'All'>;
  summary: string;
  priceUsd: number;
  unit: string;
  noMarkup: boolean;
  keywords: string[];
  inputSchema: Record<string, { type: string; required?: boolean; default?: unknown; description: string }>;
  sampleInput: Record<string, unknown>;
}

export interface ToolTraceStep {
  id: string;
  phase: 'discover' | 'inspect' | 'run';
  title: string;
  provider?: string;
  endpoint?: string;
  costUsd?: number;
  durationMs: number;
  payload: unknown;
}

export interface AgentMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  model?: string;
  durationMs?: number;
  totalCostUsd?: number;
  trace?: ToolTraceStep[];
  createdAt: number;
}

export interface SavedRun {
  id: string;
  title: string;
  model: string;
  totalCostUsd: number;
  durationMs: number;
  toolCount: number;
  createdAt: number;
  messages: AgentMessage[];
}

export const MONID_CATALOG: MonidEndpoint[] = [
  {
    id: 'apify-tweet-scraper',
    provider: 'apify',
    endpoint: '/apidojo/tweet-scraper',
    name: 'X / Tweet Search',
    category: 'Social',
    summary: 'Live posts, engagement counts, and author metrics from X.',
    priceUsd: 0.002,
    unit: 'per 10 posts',
    noMarkup: true,
    keywords: ['x', 'twitter', 'tweet', 'posts', 'social', 'trends', 'ai', 'sentiment'],
    inputSchema: {
      searchTerms: { type: 'string[]', required: true, description: 'Keywords or hashtags to search' },
      maxItems: { type: 'number', default: 5, description: 'Maximum posts to return' },
    },
    sampleInput: { searchTerms: ['fast AI inference'], maxItems: 5 },
  },
  {
    id: 'exa-neural-search',
    provider: 'exa',
    endpoint: '/search',
    name: 'Exa Neural Search',
    category: 'Web',
    summary: 'Semantic web search with clean extracted highlights.',
    priceUsd: 0.003,
    unit: 'per call',
    noMarkup: true,
    keywords: ['web', 'search', 'exa', 'research', 'articles', 'news', 'inference', 'fast'],
    inputSchema: {
      query: { type: 'string', required: true, description: 'Natural language search query' },
      numResults: { type: 'number', default: 5, description: 'Result count (1-20)' },
    },
    sampleInput: { query: 'OpenClaw autonomous agent architecture', numResults: 5 },
  },
  {
    id: 'firecrawl-scrape',
    provider: 'firecrawl',
    endpoint: '/v1/scrape',
    name: 'Firecrawl Scrape',
    category: 'Web',
    summary: 'Convert any webpage into clean structured Markdown.',
    priceUsd: 0.001,
    unit: 'per page',
    noMarkup: true,
    keywords: ['scrape', 'crawl', 'markdown', 'url', 'website', 'extract', 'page'],
    inputSchema: {
      url: { type: 'string', required: true, description: 'Target HTTPS URL to extract' },
      formats: { type: 'string[]', default: ['markdown'], description: 'Output formats' },
    },
    sampleInput: { url: 'https://monid.ai/SKILL.md', formats: ['markdown'] },
  },
  {
    id: 'pdl-company-enrich',
    provider: 'peopledatalabs',
    endpoint: '/v5/company/enrich',
    name: 'Company Intelligence',
    category: 'Enrich',
    summary: 'Firmographics, headcount, funding, and tech stack by domain.',
    priceUsd: 0.015,
    unit: 'per match',
    noMarkup: true,
    keywords: ['company', 'enrich', 'intel', 'domain', 'firmographics', 'funding', 'startup', 'groq'],
    inputSchema: {
      website: { type: 'string', required: true, description: 'Company domain (e.g. groq.com)' },
    },
    sampleInput: { website: 'groq.com' },
  },
  {
    id: 'apollo-people-match',
    provider: 'apollo',
    endpoint: '/v1/people/match',
    name: 'Contact Enrichment',
    category: 'Enrich',
    summary: 'Verified role, title, and social profile from name or email.',
    priceUsd: 0.01,
    unit: 'per lookup',
    noMarkup: true,
    keywords: ['people', 'person', 'contact', 'email', 'linkedin', 'profile', 'verify'],
    inputSchema: {
      email: { type: 'string', required: false, description: 'Work email address' },
      domain: { type: 'string', required: false, description: 'Company domain' },
    },
    sampleInput: { domain: 'monid.ai' },
  },
  {
    id: 'defillama-yields',
    provider: 'defillama',
    endpoint: '/pools',
    name: 'DeFi Yield Pools',
    category: 'Finance',
    summary: 'Live APY, TVL, and protocol liquidity across chains.',
    priceUsd: 0.0005,
    unit: 'per call',
    noMarkup: true,
    keywords: ['defi', 'yield', 'apy', 'tvl', 'crypto', 'on-chain', 'stablecoin', 'pools'],
    inputSchema: {
      chain: { type: 'string', default: 'Base', description: 'Blockchain network filter' },
      minTvl: { type: 'number', default: 1000000, description: 'Minimum TVL in USD' },
    },
    sampleInput: { chain: 'Base', minTvl: 1000000 },
  },
  {
    id: 'blockrun-equities',
    provider: 'blockrun',
    endpoint: '/v1/markets/quote',
    name: 'Market Quotes',
    category: 'Finance',
    summary: 'Real-time equities, derivatives, and order book snapshots.',
    priceUsd: 0.002,
    unit: 'per ticker',
    noMarkup: true,
    keywords: ['stock', 'market', 'price', 'quote', 'ticker', 'finance', 'nvda', 'equity'],
    inputSchema: {
      symbol: { type: 'string', required: true, description: 'Equity or crypto symbol' },
    },
    sampleInput: { symbol: 'NVDA' },
  },
  {
    id: 'apify-tiktok-scraper',
    provider: 'apify',
    endpoint: '/apidojo/tiktok-scraper',
    name: 'TikTok Search & Posts',
    category: 'Social',
    summary: 'Search TikTok videos, creators, follower counts, engagement stats, and hashtags.',
    priceUsd: 0.003,
    unit: 'per 10 posts',
    noMarkup: true,
    keywords: ['tiktok', 'creator', 'video', 'videos', 'followers', 'search', 'hashtag', 'nigeria', 'jamb', 'viral', 'social'],
    inputSchema: {
      keywords: { type: 'string[]', required: true, description: 'Search phrases or hashtags' },
      maxItems: { type: 'number', default: 20, description: 'Maximum videos to return' },
    },
    sampleInput: { keywords: ['JAMB 2027 Nigeria'], maxItems: 20 },
  },
  {
    id: 'apify-tiktok-comments',
    provider: 'apify',
    endpoint: '/scraptik/tiktok-comments-scraper-api',
    name: 'TikTok Comments',
    category: 'Social',
    summary: 'Extract TikTok comment streams, sentiment signals, and threaded replies from videos.',
    priceUsd: 0.002,
    unit: 'per call',
    noMarkup: true,
    keywords: ['tiktok', 'comments', 'comment', 'sentiment', 'replies', 'discussion'],
    inputSchema: {
      videoUrl: { type: 'string', required: true, description: 'TikTok video URL or aweme ID' },
      count: { type: 'number', default: 30, description: 'Max comments to fetch' },
    },
    sampleInput: { videoUrl: 'https://www.tiktok.com/@creator/video/7400000000000000000', count: 30 },
  },
  {
    id: 'scrapecreators-tiktok-search-users',
    provider: 'scrapecreators',
    endpoint: '/tiktok/search-users',
    name: 'TikTok User Search',
    category: 'Social',
    summary: 'Search public TikTok creator accounts with follower counts, bios, and avatars.',
    priceUsd: 0.00188,
    unit: 'per call',
    noMarkup: true,
    keywords: ['tiktok', 'creator', 'creators', 'users', 'search', 'followers', 'profile', 'nigeria', 'jamb'],
    inputSchema: {
      query: { type: 'string', required: true, description: 'Creator search query' },
    },
    sampleInput: { query: 'JAMB 2027 Nigeria' },
  },
  {
    id: 'scrapecreators-tiktok-profile-videos',
    provider: 'scrapecreators',
    endpoint: '/tiktok/profile-videos',
    name: 'TikTok Profile Videos',
    category: 'Social',
    summary: 'List public videos of a TikTok creator with captions, stats, cover pics, and media URLs.',
    priceUsd: 0.00188,
    unit: 'per call',
    noMarkup: true,
    keywords: ['tiktok', 'profile', 'videos', 'posts', 'creator', 'handle', 'user_id'],
    inputSchema: {
      user_id: { type: 'string', required: false, description: 'Creator uid (fastest)' },
      handle: { type: 'string', required: false, description: 'TikTok handle without @' },
    },
    sampleInput: { handle: 'jambprep_ng' },
  },
  {
    id: 'scrapecreators-tiktok-video-comments',
    provider: 'scrapecreators',
    endpoint: '/tiktok/video-comments',
    name: 'TikTok Video Comments',
    category: 'Social',
    summary: 'List comments on a TikTok video or photo post with author handles and like counts.',
    priceUsd: 0.00188,
    unit: 'per call',
    noMarkup: true,
    keywords: ['tiktok', 'comments', 'comment', 'sentiment', 'video', 'replies'],
    inputSchema: {
      url: { type: 'string', required: true, description: 'Public TikTok video URL' },
    },
    sampleInput: { url: 'https://www.tiktok.com/@jambprep_ng/video/7400000000000000001' },
  },
  {
    id: 'litescrape-tiktok-profile',
    provider: 'litescrape',
    endpoint: '/tiktok/profile',
    name: 'TikTok Profile',
    category: 'Social',
    summary: 'Get public TikTok profile fields, bio, and follower counts by handle.',
    priceUsd: 0.00015,
    unit: 'per call',
    noMarkup: true,
    keywords: ['tiktok', 'profile', 'handle', 'followers', 'bio', 'creator'],
    inputSchema: {
      username: { type: 'string', required: true, description: 'TikTok handle without @' },
    },
    sampleInput: { username: 'jambprep_ng' },
  },
  {
    id: 'minimax-image-gen',
    provider: 'minimax',
    endpoint: '/v1/image/generate',
    name: 'Visual Synthesis',
    category: 'Media',
    summary: 'High-resolution image generation from concise text prompts.',
    priceUsd: 0.025,
    unit: 'per image',
    noMarkup: false,
    keywords: ['image', 'generate', 'art', 'visual', 'render', 'media', 'photo'],
    inputSchema: {
      prompt: { type: 'string', required: true, description: 'Visual prompt' },
      aspect_ratio: { type: 'string', default: '16:9', description: 'Output frame ratio' },
    },
    sampleInput: { prompt: 'Minimalist obsidian hardware node', aspect_ratio: '16:9' },
  },
  {
    id: 'elevenlabs-speech',
    provider: 'elevenlabs',
    endpoint: '/v1/text-to-speech',
    name: 'Neural Speech',
    category: 'Media',
    summary: 'Low-latency expressive voice synthesis for agent responses.',
    priceUsd: 0.008,
    unit: 'per 1k chars',
    noMarkup: true,
    keywords: ['voice', 'speech', 'audio', 'tts', 'sound', 'media'],
    inputSchema: {
      text: { type: 'string', required: true, description: 'Spoken script text' },
      voice_id: { type: 'string', default: 'aria', description: 'Voice profile' },
    },
    sampleInput: { text: 'Monid Claw ready.', voice_id: 'aria' },
  },
];

export interface DiscoveryResult {
  endpoint: MonidEndpoint;
  score: number;
}

export function discoverEndpoints(query: string, limit = 4): DiscoveryResult[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    return MONID_CATALOG.slice(0, limit).map((endpoint, idx) => ({
      endpoint,
      score: Number((0.92 - idx * 0.05).toFixed(2)),
    }));
  }

  const tokens = normalized
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 1 || t === 'x');

  const scored = MONID_CATALOG.map((endpoint) => {
    let hits = 0;
    const haystack = `${endpoint.name} ${endpoint.provider} ${endpoint.endpoint} ${endpoint.summary} ${endpoint.category}`.toLowerCase();
    for (const token of tokens) {
      if (endpoint.keywords.some((k) => k === token)) {
        hits += 3.0;
      } else if (endpoint.keywords.some((k) => k.includes(token))) {
        hits += 2.0;
      } else if (haystack.includes(token)) {
        hits += 1.0;
      }
    }
    const rawScore = tokens.length === 0 ? 0.5 : Math.min(0.98, 0.22 + hits / (tokens.length * 2.5));
    return {
      endpoint,
      score: Number(rawScore.toFixed(2)),
    };
  });

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.max(1, Math.min(limit, MONID_CATALOG.length)));
}

export function inspectEndpoint(provider: string, endpointPath: string): MonidEndpoint | null {
  return (
    MONID_CATALOG.find(
      (item) =>
        item.provider.toLowerCase() === provider.toLowerCase() &&
        item.endpoint.toLowerCase() === endpointPath.toLowerCase(),
    ) ?? null
  );
}

export function filterCatalog(
  endpoints: MonidEndpoint[],
  category: MonidCategory,
  searchQuery: string,
): MonidEndpoint[] {
  const q = searchQuery.trim().toLowerCase();
  return endpoints.filter((item) => {
    const matchesCategory = category === 'All' || item.category === category;
    if (!matchesCategory) return false;
    if (!q) return true;
    const text = `${item.name} ${item.provider} ${item.endpoint} ${item.summary} ${item.keywords.join(' ')}`.toLowerCase();
    return text.includes(q);
  });
}

export function simulateEndpointRun(
  provider: string,
  endpointPath: string,
  input: Record<string, unknown>,
): { status: 'succeeded'; costUsd: number; provider: string; endpoint: string; data: unknown } {
  const found = inspectEndpoint(provider, endpointPath);
  const costUsd = found ? found.priceUsd : 0.002;

  switch (found?.id) {
    case 'apify-tiktok-scraper': {
      const kw = Array.isArray(input.keywords)
        ? input.keywords.join(', ')
        : typeof input.keyword === 'string'
          ? input.keyword
          : 'JAMB 2027 Nigeria';
      return {
        status: 'succeeded',
        costUsd,
        provider,
        endpoint: endpointPath,
        data: {
          query: kw,
          videos: [
            {
              creator: '@naija_study_hub',
              followers: 3420,
              region: 'NG',
              caption: `JAMB 2027 Use of English & CBT timing hacks (${kw})`,
              views: 28400,
              likes: 3120,
              commentsCount: 184,
              topComments: ['This helped my mock score jump!', 'Please drop Biology syllabus next'],
            },
            {
              creator: '@adebayo_prep',
              followers: 1890,
              region: 'NG',
              caption: 'JAMB 2027 registration portal updates & subject combos',
              views: 19200,
              likes: 1640,
              commentsCount: 92,
              topComments: ['When is form closing?', 'Clear explanation, thank you'],
            },
          ],
        },
      };
    }
    case 'scrapecreators-tiktok-search-users': {
      const q = typeof input.query === 'string' && input.query ? input.query : 'JAMB 2027';
      return {
        status: 'succeeded',
        costUsd,
        provider,
        endpoint: endpointPath,
        data: {
          query: q,
          users: [
            {
              uid: '7310001',
              unique_id: 'naija_study_hub',
              nickname: 'Naija Study Hub',
              follower_count: 3420,
              following_count: 180,
              signature: 'JAMB 2027 CBT prep & daily past questions (Nigeria)',
            },
            {
              uid: '7310002',
              unique_id: 'adebayo_prep',
              nickname: 'Adebayo Prep NG',
              follower_count: 1890,
              following_count: 95,
              signature: 'UTME & JAMB 2027 updates from Lagos',
            },
          ],
        },
      };
    }
    case 'scrapecreators-tiktok-profile-videos': {
      const handle =
        typeof input.handle === 'string' && input.handle ? input.handle.replace(/^@/, '') : 'naija_study_hub';
      return {
        status: 'succeeded',
        costUsd,
        provider,
        endpoint: endpointPath,
        data: {
          aweme_list: [
            {
              aweme_id: '7400000000000000001',
              desc: 'JAMB 2027 Use of English & CBT timing strategy',
              share_url: `https://www.tiktok.com/@${handle}/video/7400000000000000001`,
              author: { unique_id: handle, nickname: handle, follower_count: 3420 },
              statistics: { play_count: 28400, digg_count: 3120, comment_count: 184 },
            },
            {
              aweme_id: '7400000000000000002',
              desc: 'Top 5 JAMB 2027 syllabus changes candidates miss',
              share_url: `https://www.tiktok.com/@${handle}/video/7400000000000000002`,
              author: { unique_id: handle, nickname: handle, follower_count: 3420 },
              statistics: { play_count: 19200, digg_count: 1640, comment_count: 92 },
            },
          ],
        },
      };
    }
    case 'scrapecreators-tiktok-video-comments':
    case 'apify-tiktok-comments': {
      return {
        status: 'succeeded',
        costUsd,
        provider,
        endpoint: endpointPath,
        data: {
          videoUrl: input.url ?? input.videoUrl ?? '',
          comments: [
            {
              cid: 'c-101',
              user: { unique_id: 'chidi_ok' },
              text: 'Finally someone broke down JAMB 2027 CBT rules clearly.',
              digg_count: 142,
              sentiment: 'positive',
            },
            {
              cid: 'c-102',
              user: { unique_id: 'zainab_m' },
              text: 'Worried about physics cut-off marks this year.',
              digg_count: 68,
              sentiment: 'anxious',
            },
          ],
        },
      };
    }
    case 'litescrape-tiktok-profile': {
      return {
        status: 'succeeded',
        costUsd,
        provider,
        endpoint: endpointPath,
        data: {
          unique_id: input.username ?? 'jambprep_ng',
          nickname: 'JAMB Prep NG',
          follower_count: 3420,
          following_count: 215,
          signature: 'JAMB 2027 tutorials & exam news',
        },
      };
    }
    case 'apify-tweet-scraper': {
      const terms = Array.isArray(input.searchTerms) ? input.searchTerms.join(', ') : 'AI';
      return {
        status: 'succeeded',
        costUsd,
        provider,
        endpoint: endpointPath,
        data: {
          query: terms,
          items: [
            { handle: '@inference_lab', text: `Sub-100ms token latency changes agent UX from async waiting to real-time flow (${terms}).`, likes: 1420, reposts: 318 },
            { handle: '@openclaw_dev', text: 'Routing tool discovery through Monid keeps context windows tiny and deterministic.', likes: 890, reposts: 164 },
            { handle: '@systems_craft', text: 'gpt-oss-120b on LPU hardware hits instant tool-call roundtrips.', likes: 612, reposts: 97 },
          ],
        },
      };
    }
    case 'pdl-company-enrich': {
      const website = typeof input.website === 'string' && input.website ? input.website : 'groq.com';
      return {
        status: 'succeeded',
        costUsd,
        provider,
        endpoint: endpointPath,
        data: {
          domain: website,
          name: website.split('.')[0].toUpperCase(),
          sector: 'AI Hardware & Inference Infrastructure',
          headquarters: 'Mountain View, CA',
          employeesRange: '250-500',
          stack: ['LPU Architecture', 'OpenAI-Compatible API', 'Kubernetes'],
        },
      };
    }
    case 'defillama-yields': {
      const chain = typeof input.chain === 'string' && input.chain ? input.chain : 'Base';
      return {
        status: 'succeeded',
        costUsd,
        provider,
        endpoint: endpointPath,
        data: {
          chain,
          pools: [
            { protocol: 'Aave V3', symbol: 'USDC', apy: 6.42, tvlUsd: 148200000 },
            { protocol: 'Morpho Blue', symbol: 'USDC', apy: 8.15, tvlUsd: 64500000 },
            { protocol: 'Aerodrome', symbol: 'WETH-USDC', apy: 14.8, tvlUsd: 42900000 },
          ],
        },
      };
    }
    case 'firecrawl-scrape': {
      const url = typeof input.url === 'string' && input.url ? input.url : 'https://monid.ai/SKILL.md';
      return {
        status: 'succeeded',
        costUsd,
        provider,
        endpoint: endpointPath,
        data: {
          url,
          title: 'Monid Agent Skill Specification',
          excerpt: 'Discover, inspect, and execute paid data endpoints via one key and pay-per-call balance.',
          wordCount: 412,
        },
      };
    }
    default: {
      return {
        status: 'succeeded',
        costUsd,
        provider,
        endpoint: endpointPath,
        data: {
          query: input,
          summary: `Executed ${provider}${endpointPath} cleanly.`,
          records: [
            { title: 'Structured Endpoint Output', relevance: 0.96, source: provider },
            { title: 'Secondary Verified Signal', relevance: 0.89, source: provider },
          ],
        },
      };
    }
  }
}

export function formatUsd(amount: number): string {
  if (amount === 0) return '$0.00';
  if (amount < 0.01) return `$${amount.toFixed(4)}`;
  return `$${amount.toFixed(3)}`;
}
