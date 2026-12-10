import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractMediaFromTrace,
  formatCompactCount,
  pickRenderableImageUrl,
} from './media-extractor';
import type { ToolTraceStep } from './monid-catalog';

test('pickRenderableImageUrl skips .heic when .jpeg is available in url_list', () => {
  const url = pickRenderableImageUrl({
    url_list: [
      'https://cdn.example.com/avatar.heic?x=1',
      'https://cdn.example.com/avatar.jpeg?x=2',
    ],
  });
  assert.equal(url, 'https://cdn.example.com/avatar.jpeg?x=2');
});

test('extractMediaFromTrace extracts profiles, videos with cover/playUrl, and comments', () => {
  const trace: ToolTraceStep[] = [
    {
      id: 's1',
      phase: 'run',
      title: 'Run scrapecreators/tiktok/search-users',
      durationMs: 200,
      payload: {
        users: [
          {
            uid: '101',
            unique_id: 'jamb2027',
            nickname: 'Jamb 2027',
            follower_count: 577,
            avatar_medium: {
              url_list: [
                'https://cdn.example.com/a.heic',
                'https://cdn.example.com/a.jpeg',
              ],
            },
          },
        ],
      },
    },
    {
      id: 's2',
      phase: 'run',
      title: 'Run scrapecreators/tiktok/profile-videos',
      durationMs: 300,
      payload: {
        aweme_list: [
          {
            aweme_id: '999888',
            desc: 'JAMB 2027 CBT tips',
            author: { unique_id: 'jamb2027', nickname: 'Jamb 2027' },
            video: {
              cover: { url_list: ['https://cdn.example.com/cover.jpeg'] },
              play_addr: { url_list: ['https://cdn.example.com/video.mp4'] },
            },
            statistics: { play_count: 14200, digg_count: 1200, comment_count: 45 },
          },
        ],
      },
    },
    {
      id: 's3',
      phase: 'run',
      title: 'Run scrapecreators/tiktok/video-comments',
      durationMs: 150,
      payload: {
        comments: [
          {
            cid: 'c1',
            text: 'Super helpful breakdown!',
            digg_count: 42,
            user: { unique_id: 'student_ng' },
          },
        ],
      },
    },
  ];

  const extracted = extractMediaFromTrace(trace);
  assert.equal(extracted.profiles.length, 1);
  assert.equal(extracted.profiles[0].avatarUrl, 'https://cdn.example.com/a.jpeg');
  assert.equal(extracted.profiles[0].followers, 577);

  assert.equal(extracted.videos.length, 1);
  assert.equal(extracted.videos[0].coverUrl, 'https://cdn.example.com/cover.jpeg');
  assert.equal(extracted.videos[0].playUrl, 'https://cdn.example.com/video.mp4');
  assert.equal(extracted.videos[0].views, 14200);

  assert.equal(extracted.comments.length, 1);
  assert.equal(extracted.comments[0].authorHandle, 'student_ng');
  assert.equal(extracted.comments[0].likes, 42);
});

test('formatCompactCount formats thousands and millions cleanly', () => {
  assert.equal(formatCompactCount(577), '577');
  assert.equal(formatCompactCount(14200), '14.2k');
  assert.equal(formatCompactCount(2500000), '2.5M');
});

test('extractMediaFromTrace unwraps output arrays with channel, thumbnail, and numeric comments', () => {
  const trace: ToolTraceStep[] = [
    {
      id: 's-apidojo',
      phase: 'run',
      title: 'Run apify/apidojo/tiktok-scraper',
      durationMs: 900,
      payload: [
        {
          id: '7411111',
          title: 'JAMB 2027 physics focus areas',
          postPage: 'https://www.tiktok.com/@tutor_ng/video/7411111',
          channel: {
            username: 'tutor_ng',
            name: 'Tutor NG',
            avatar: 'https://cdn.example.com/tutor.jpeg',
            followers: 2400,
          },
          video: {
            thumbnail: 'https://cdn.example.com/thumb.jpeg',
            url: 'https://cdn.example.com/clip.mp4',
          },
          views: 8400,
          likes: 520,
          comments: 31,
        },
      ],
    },
  ];

  const extracted = extractMediaFromTrace(trace);
  assert.equal(extracted.profiles.length, 1);
  assert.equal(extracted.profiles[0].handle, 'tutor_ng');
  assert.equal(extracted.profiles[0].followers, 2400);
  assert.equal(extracted.videos.length, 1);
  assert.equal(extracted.videos[0].coverUrl, 'https://cdn.example.com/thumb.jpeg');
  assert.equal(extracted.videos[0].playUrl, 'https://cdn.example.com/clip.mp4');
  assert.equal(extracted.videos[0].commentsCount, 31);
});

test('extractMediaFromTrace handles TikTok search-users user_list and filters mp3 audio on photo posts', () => {
  const trace: ToolTraceStep[] = [
    {
      id: 's-su',
      phase: 'run',
      title: 'Run scrapecreators/tiktok/search-users',
      durationMs: 400,
      payload: {
        user_list: [
          {
            user_info: {
              uid: '7296',
              unique_id: 'jamb2027',
              nickname: 'Jamb 2027',
              follower_count: 577,
              avatar_thumb: {
                url_list: [
                  'https://cdn.example.com/av.heic',
                  'https://cdn.example.com/av.jpeg',
                ],
              },
            },
          },
        ],
      },
    },
    {
      id: 's-pv',
      phase: 'run',
      title: 'Run scrapecreators/tiktok/profile-videos',
      durationMs: 350,
      payload: {
        aweme_list: [
          {
            aweme_id: '7627',
            desc: 'JAMB slip photo post',
            url: 'https://www.tiktok.com/@jamb2027/photo/7627',
            image_post_info: {
              images: [
                {
                  display_image: {
                    url_list: ['https://cdn.example.com/slide1.webp'],
                  },
                },
              ],
            },
            video: {
              cover: { url_list: ['https://cdn.example.com/cover.webp'] },
              play_addr: { url_list: ['https://cdn.example.com/audio.mp3'] },
            },
            statistics: { play_count: 5211, digg_count: 54, comment_count: 1 },
          },
        ],
      },
    },
  ];

  const extracted = extractMediaFromTrace(trace);
  assert.equal(extracted.profiles.length, 1);
  assert.equal(extracted.profiles[0].handle, 'jamb2027');
  assert.equal(extracted.profiles[0].avatarUrl, 'https://cdn.example.com/av.jpeg');
  assert.equal(extracted.videos.length, 1);
  assert.equal(extracted.videos[0].images[0], 'https://cdn.example.com/slide1.webp');
  assert.equal(extracted.videos[0].playUrl, undefined);
});


