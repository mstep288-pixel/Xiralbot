import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCreatorDossier,
  buildInstagramDirectUrl,
  buildTailoredDmPrompt,
  buildTikTokProfileUrl,
  generateFallbackTailoredDm,
  validateDmRequest,
} from './dm-service';

test('buildCreatorDossier gathers creator videos and comment signals', () => {
  const dossier = buildCreatorDossier(
    {
      id: '1',
      handle: 'jamb2027',
      name: 'Jamb 2027',
      followers: 577,
      bio: 'JAMB exam tips Nigeria',
    },
    [
      {
        id: 'v1',
        authorHandle: 'jamb2027',
        caption: 'JAMB 2027 CBT time management guide',
        views: 14200,
        likes: 1200,
        images: [],
      },
      {
        id: 'v2',
        authorHandle: 'other_user',
        caption: 'Unrelated video',
        views: 500,
        images: [],
      },
    ],
    [{ id: 'c1', authorHandle: 'student_ng', text: 'Very helpful!', sentiment: 'positive' }],
  );

  assert.equal(dossier.topVideos.length, 1);
  assert.equal(dossier.topVideos[0].views, 14200);
  assert.equal(dossier.commentSignals.length, 1);
  const prompt = buildTailoredDmPrompt(dossier, 'Invite to beta test our JAMB prep tool');
  assert.ok(prompt.includes('@jamb2027'));
  assert.ok(prompt.includes('JAMB 2027 CBT time management guide'));
});

test('generateFallbackTailoredDm crafts concise personalized outreach', () => {
  const dm = generateFallbackTailoredDm(
    {
      handle: 'adebayo_prep',
      name: 'Adebayo Prep',
      topVideos: [{ caption: 'JAMB Physics shortcuts', views: 19200 }],
      commentSignals: [],
    },
    'sponsor your next JAMB physics breakdown',
  );
  assert.ok(dm.includes('Hey Adebayo!'));
  assert.ok(dm.includes('JAMB Physics shortcuts'));
  assert.ok(dm.includes('sponsor your next JAMB physics breakdown'));
});

test('validateDmRequest enforces strict platform, handle, and message validation', () => {
  const ok = validateDmRequest({
    platform: 'instagram',
    recipientHandle: '@jamb2027',
    recipientId: '178414001',
    message: 'Hey! Loved your CBT video.',
  });
  assert.equal(ok.valid, true);
  assert.equal(ok.recipientHandle, 'jamb2027');

  const badHandle = validateDmRequest({
    platform: 'tiktok',
    recipientHandle: 'javascript:alert(1)',
    message: 'Hi',
  });
  assert.equal(badHandle.valid, false);
  assert.equal(buildTikTokProfileUrl('@jamb2027'), 'https://www.tiktok.com/@jamb2027');
  assert.equal(buildInstagramDirectUrl('@jamb2027'), 'https://ig.me/m/jamb2027');
});
