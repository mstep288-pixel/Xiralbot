import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MONID_CATALOG,
  discoverEndpoints,
  inspectEndpoint,
  filterCatalog,
  simulateEndpointRun,
  formatUsd,
} from './monid-catalog';

test('discoverEndpoints ranks matching social endpoints highest', () => {
  const results = discoverEndpoints('twitter posts AI', 3);
  assert.equal(results.length, 3);
  assert.equal(results[0].endpoint.provider, 'apify');
  assert.equal(results[0].endpoint.endpoint, '/apidojo/tweet-scraper');
  assert.ok(results[0].score >= results[1].score);

  const xQuery = discoverEndpoints('Discover and run an X posts search for fast AI inference.', 3);
  assert.equal(xQuery[0].endpoint.provider, 'apify');
});

test('inspectEndpoint locates endpoint case-insensitively and returns null for unknown', () => {
  const found = inspectEndpoint('EXA', '/search');
  assert.ok(found);
  assert.equal(found.name, 'Exa Neural Search');

  const missing = inspectEndpoint('unknown', '/none');
  assert.equal(missing, null);
});

test('filterCatalog filters by category and search term cleanly', () => {
  const financeOnly = filterCatalog(MONID_CATALOG, 'Finance', '');
  assert.ok(financeOnly.length >= 2);
  assert.ok(financeOnly.every((e) => e.category === 'Finance'));

  const defiSearch = filterCatalog(MONID_CATALOG, 'Finance', 'yield');
  assert.equal(defiSearch.length, 1);
  assert.equal(defiSearch[0].provider, 'defillama');
});

test('simulateEndpointRun returns structured output and exact catalog price', () => {
  const res = simulateEndpointRun('defillama', '/pools', { chain: 'Base' });
  assert.equal(res.status, 'succeeded');
  assert.equal(res.costUsd, 0.0005);
  assert.equal((res.data as { chain: string }).chain, 'Base');
});

test('formatUsd formats sub-cent amounts without truncation', () => {
  assert.equal(formatUsd(0.0005), '$0.0005');
  assert.equal(formatUsd(0.015), '$0.015');
  assert.equal(formatUsd(0), '$0.00');
});
