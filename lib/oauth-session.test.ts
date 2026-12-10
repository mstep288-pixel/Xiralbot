import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOAuthAuthorizeUrl,
  getOAuthCallbackUrl,
  isSocialProvider,
  signSessionValue,
  verifySignedValue,
} from './oauth-session';

test('isSocialProvider validates instagram and tiktok only', () => {
  assert.equal(isSocialProvider('instagram'), true);
  assert.equal(isSocialProvider('tiktok'), true);
  assert.equal(isSocialProvider('facebook'), false);
  assert.equal(isSocialProvider(null), false);
});

test('signSessionValue and verifySignedValue verify intact tokens and reject tampering', () => {
  const signed = signSessionValue('sid_abc123');
  assert.equal(verifySignedValue(signed), 'sid_abc123');
  assert.equal(verifySignedValue(`${signed}x`), null);
  assert.equal(verifySignedValue('unsigned'), null);
});

test('getOAuthCallbackUrl uses APP_URL and builds provider callback path', () => {
  const prev = process.env.APP_URL;
  process.env.APP_URL = 'https://ais-dev-test.run.app/';
  assert.equal(
    getOAuthCallbackUrl('instagram'),
    'https://ais-dev-test.run.app/api/oauth/callback/instagram',
  );
  assert.equal(
    getOAuthCallbackUrl('tiktok'),
    'https://ais-dev-test.run.app/api/oauth/callback/tiktok',
  );
  process.env.APP_URL = prev;
});

test('buildOAuthAuthorizeUrl constructs provider-specific OAuth URLs', () => {
  const prevApp = process.env.APP_URL;
  const prevIgId = process.env.INSTAGRAM_CLIENT_ID;
  process.env.APP_URL = 'https://ais-dev-test.run.app';
  process.env.INSTAGRAM_CLIENT_ID = 'ig_client_123456';

  const igUrl = new URL(buildOAuthAuthorizeUrl('instagram', 'state_xyz'));
  assert.equal(igUrl.origin, 'https://www.instagram.com');
  assert.equal(igUrl.searchParams.get('client_id'), 'ig_client_123456');
  assert.equal(igUrl.searchParams.get('state'), 'state_xyz');
  assert.ok(igUrl.searchParams.get('scope')?.includes('instagram_business_manage_messages'));

  process.env.APP_URL = prevApp;
  process.env.INSTAGRAM_CLIENT_ID = prevIgId;
});
