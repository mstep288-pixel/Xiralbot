import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildInputFromSchema,
  compactToolResultForModel,
  isAllowedModel,
  isRealApiKey,
  parseFollowerCapFromPrompt,
  parseNeedsVideosAndComments,
  selectCreatorsForEnrichment,
  selectVideosForComments,
  shouldAutoRunMonidTool,
} from './agent-orchestrator';

test('isAllowedModel validates Groq allowlisted models', () => {
  assert.equal(isAllowedModel('openai/gpt-oss-120b'), true);
  assert.equal(isAllowedModel('llama-3.3-70b-versatile'), true);
  assert.equal(isAllowedModel('unknown-model'), false);
});

test('isRealApiKey rejects placeholders and short strings', () => {
  assert.equal(isRealApiKey(undefined), false);
  assert.equal(isRealApiKey('MY_GROQ_API_KEY'), false);
  assert.equal(isRealApiKey('MY_GEMINI_API_KEY'), false);
  assert.equal(isRealApiKey('short'), false);
  assert.equal(isRealApiKey('gsk_1234567890abcdef'), true);
});

test('shouldAutoRunMonidTool detects data and scraping intents', () => {
  assert.equal(shouldAutoRunMonidTool('Search X posts for fast inference'), true);
  assert.equal(shouldAutoRunMonidTool('Find 30 tiktok Nigeria creator talking about JAMB 2027'), true);
  assert.equal(shouldAutoRunMonidTool('Explain recursion simply'), false);
});

test('buildInputFromSchema populates body parameters from prompt', () => {
  const built = buildInputFromSchema(
    {
      input: {
        body: {
          properties: {
            keywords: { type: 'array' },
            maxItems: { type: 'number' },
          },
        },
      },
    },
    'Find 30 tiktok Nigeria creator JAMB 2027',
  );
  assert.ok(Array.isArray(built.keywords));
  assert.equal(built.maxItems, 20);
});

test('compactToolResultForModel truncates oversized inspect enums cleanly', () => {
  const raw = JSON.stringify({
    provider: 'apify',
    endpoint: '/apidojo/tiktok-scraper',
    input: {
      bodyType: 'json',
      body: {
        properties: {
          location: {
            type: 'string',
            enum: Array.from({ length: 100 }, (_, i) => `Country_${i}`),
          },
        },
      },
    },
  });
  const compacted = compactToolResultForModel('monid_inspect', raw) as {
    input?: { bodyProperties?: { location?: { enum?: string[] } } };
  };
  assert.equal(compacted.input?.bodyProperties?.location?.enum?.length, 9);
});

test('parseFollowerCapFromPrompt and creator/video enrichment selectors prioritize matching creators and top videos', () => {
  assert.equal(
    parseFollowerCapFromPrompt('Find 30 tiktok Nigeria creator under 5k followers talking about JAMB'),
    5000,
  );
  assert.deepEqual(
    parseNeedsVideosAndComments('Find 30 tiktok creators and pull out 2 videos and comments'),
    { wantsVideos: true, wantsComments: true },
  );

  const selected = selectCreatorsForEnrichment(
    [
      { handle: 'big_creator', followers: 25000 },
      { handle: 'jamb2027', followers: 577 },
      { handle: 'jamb_ng', followers: 1582 },
      { handle: 'zero_user', followers: 0 },
    ],
    5000,
    2,
  );
  assert.deepEqual(
    selected.map((c) => c.handle),
    ['jamb_ng', 'jamb2027'],
  );

  const topVids = selectVideosForComments(
    [
      { id: '1', authorHandle: 'a', shareUrl: 'https://tiktok.com/@a/video/1', views: 500, commentsCount: 1 },
      { id: '2', authorHandle: 'b', shareUrl: 'https://tiktok.com/@b/video/2', views: 12000, commentsCount: 45 },
    ],
    1,
  );
  assert.equal(topVids[0].id, '2');
});

