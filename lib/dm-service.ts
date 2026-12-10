import type { ExtractedComment, ExtractedMedia, ExtractedProfile } from './media-extractor';
import type { SocialProvider } from './oauth-session';

export interface CreatorDossier {
  handle: string;
  name: string;
  followers?: number;
  bio?: string;
  topVideos: Array<{ caption: string; views?: number; likes?: number }>;
  commentSignals: Array<{ author: string; text: string; sentiment?: string }>;
}

export function buildCreatorDossier(
  profile: ExtractedProfile,
  videos: ExtractedMedia[] = [],
  comments: ExtractedComment[] = [],
): CreatorDossier {
  const cleanHandle = profile.handle.replace(/^@/, '');
  const creatorVideos = videos
    .filter((v) => !v.authorHandle || v.authorHandle.replace(/^@/, '').toLowerCase() === cleanHandle.toLowerCase())
    .slice(0, 3)
    .map((v) => ({
      caption: (v.caption ?? '').slice(0, 140),
      views: v.views,
      likes: v.likes,
    }));

  return {
    handle: cleanHandle,
    name: profile.name || cleanHandle,
    followers: profile.followers,
    bio: profile.bio?.slice(0, 160),
    topVideos: creatorVideos,
    commentSignals: comments.slice(0, 4).map((c) => ({
      author: c.authorHandle,
      text: c.text.slice(0, 120),
      sentiment: c.sentiment,
    })),
  };
}

export function buildTailoredDmPrompt(dossier: CreatorDossier, goal?: string): string {
  const contextParts: string[] = [
    `Creator: @${dossier.handle} (${dossier.name})${dossier.followers !== undefined ? `, ${dossier.followers} followers` : ''}`,
  ];
  if (dossier.bio) contextParts.push(`Bio: ${dossier.bio}`);
  if (dossier.topVideos.length > 0) {
    contextParts.push(
      `Recent videos:\n${dossier.topVideos
        .map((v, i) => `${i + 1}. "${v.caption}" (${v.views ?? '?'} views)`)
        .join('\n')}`,
    );
  }
  if (dossier.commentSignals.length > 0) {
    contextParts.push(
      `Audience comments:\n${dossier.commentSignals
        .map((c) => `- @${c.author}: "${c.text}"${c.sentiment ? ` [${c.sentiment}]` : ''}`)
        .join('\n')}`,
    );
  }

  return `Write ONE direct, natural, personalized DM to @${dossier.handle}.
Context:
${contextParts.join('\n')}
Outreach goal: ${goal?.trim() || 'Introduce a collaboration / partnership tailored to their content and audience.'}

Rules:
- Under 300 characters so it reads cleanly in Instagram/TikTok DMs.
- Reference something specific from their bio, recent video topic, or audience questions/sentiment.
- Sound human and concise — zero corporate fluff, no hashtags, no emojis overload, no subject line.
- Return ONLY the message text.`;
}

export function generateFallbackTailoredDm(dossier: CreatorDossier, goal?: string): string {
  const firstName = (dossier.name || dossier.handle).split(/\s+/)[0].replace(/^@/, '');
  const videoRef = dossier.topVideos[0]?.caption
    ? `your post on "${dossier.topVideos[0].caption.slice(0, 48).trim()}"`
    : 'your recent posts';
  const goalLine = goal?.trim()
    ? goal.trim()
    : 'would love to explore a quick creator collab tailored for your audience';
  return `Hey ${firstName}! Caught ${videoRef} — love how your community engages in the comments. Reaching out because we ${goalLine}. Open to chatting?`;
}

export function validateDmRequest(input: unknown): {
  valid: boolean;
  error?: string;
  platform?: SocialProvider;
  recipientHandle?: string;
  recipientId?: string;
  message?: string;
} {
  if (!input || typeof input !== 'object') {
    return { valid: false, error: 'Invalid request body.' };
  }
  const rec = input as Record<string, unknown>;
  const platform = rec.platform;
  if (platform !== 'instagram' && platform !== 'tiktok') {
    return { valid: false, error: 'Platform must be instagram or tiktok.' };
  }
  const rawHandle = typeof rec.recipientHandle === 'string' ? rec.recipientHandle.trim().replace(/^@/, '') : '';
  if (!rawHandle || !/^[a-zA-Z0-9._-]{1,64}$/.test(rawHandle)) {
    return { valid: false, error: 'Valid recipient handle is required.' };
  }
  const message = typeof rec.message === 'string' ? rec.message.trim() : '';
  if (!message || message.length > 1000) {
    return { valid: false, error: 'Message must be between 1 and 1000 characters.' };
  }
  const recipientId =
    typeof rec.recipientId === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(rec.recipientId.trim())
      ? rec.recipientId.trim()
      : undefined;

  return {
    valid: true,
    platform,
    recipientHandle: rawHandle,
    recipientId,
    message,
  };
}

export function buildTikTokProfileUrl(handle: string): string {
  const clean = handle.trim().replace(/^@/, '').replace(/[^a-zA-Z0-9._-]/g, '');
  return `https://www.tiktok.com/@${clean}`;
}

export function buildInstagramDirectUrl(handle?: string): string {
  const clean = (handle ?? '').trim().replace(/^@/, '').replace(/[^a-zA-Z0-9._-]/g, '');
  return clean ? `https://ig.me/m/${clean}` : 'https://www.instagram.com/direct/inbox/';
}
