import type { ToolTraceStep } from './monid-catalog';

export interface ExtractedProfile {
  id: string;
  handle: string;
  name: string;
  avatarUrl?: string;
  followers?: number;
  following?: number;
  bio?: string;
  uid?: string;
  secUid?: string;
}

export interface ExtractedMedia {
  id: string;
  authorHandle?: string;
  authorName?: string;
  authorAvatar?: string;
  caption?: string;
  coverUrl?: string;
  playUrl?: string;
  shareUrl?: string;
  images: string[];
  views?: number;
  likes?: number;
  commentsCount?: number;
}

export interface ExtractedComment {
  id: string;
  authorHandle: string;
  authorAvatar?: string;
  text: string;
  likes?: number;
  replies?: number;
  sentiment?: string;
}

export interface ExtractedMediaBundle {
  profiles: ExtractedProfile[];
  videos: ExtractedMedia[];
  comments: ExtractedComment[];
}

export function pickRenderableImageUrl(value: unknown): string | undefined {
  if (!value) return undefined;
  if (typeof value === 'string') {
    return value.startsWith('http') ? value : undefined;
  }
  if (Array.isArray(value)) {
    const urls = value.filter((u): u is string => typeof u === 'string' && u.startsWith('http'));
    if (urls.length === 0) return undefined;
    const nonHeic = urls.find((u) => !u.includes('.heic'));
    return nonHeic ?? urls[0];
  }
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    if (Array.isArray(obj.url_list)) {
      return pickRenderableImageUrl(obj.url_list);
    }
    if (typeof obj.url === 'string' && obj.url.startsWith('http')) {
      return obj.url;
    }
  }
  return undefined;
}

function isVideoStreamUrl(url: string): boolean {
  const clean = url.split('?')[0].toLowerCase();
  return !clean.endsWith('.mp3') && !clean.endsWith('.m4a') && !clean.endsWith('.aac') && !clean.endsWith('.wav');
}

function pickPlayableVideoUrl(videoObj: unknown): string | undefined {
  if (!videoObj || typeof videoObj !== 'object') return undefined;
  const v = videoObj as Record<string, unknown>;
  const candidates = [
    v.play_addr,
    v.download_addr,
    v.playAddr,
    v.downloadAddr,
    v.playUrl,
    v.videoUrl,
    v.url,
  ];
  for (const c of candidates) {
    if (typeof c === 'string' && c.startsWith('http') && isVideoStreamUrl(c)) return c;
    if (c && typeof c === 'object') {
      const rec = c as Record<string, unknown>;
      if (Array.isArray(rec.url_list)) {
        const first = rec.url_list.find(
          (u): u is string => typeof u === 'string' && u.startsWith('http') && isVideoStreamUrl(u),
        );
        if (first) return first;
      }
    }
  }
  return undefined;
}

function toNum(val: unknown): number | undefined {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim() && !Number.isNaN(Number(val))) {
    return Number(val);
  }
  return undefined;
}

export function formatCompactCount(n: number | undefined): string {
  if (n === undefined) return '';
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
}

export function extractMediaFromTrace(trace: ToolTraceStep[]): ExtractedMediaBundle {
  const profilesMap = new Map<string, ExtractedProfile>();
  const videosMap = new Map<string, ExtractedMedia>();
  const commentsMap = new Map<string, ExtractedComment>();

  const addProfile = (raw: Record<string, unknown>) => {
    const handle = String(
      raw.unique_id ?? raw.uniqueId ?? raw.username ?? raw.handle ?? raw.screen_name ?? '',
    ).replace(/^@/, '');
    const name = String(raw.nickname ?? raw.name ?? raw.displayName ?? handle);
    const uid = raw.uid ? String(raw.uid) : raw.id ? String(raw.id) : undefined;
    const id = handle || uid || name;
    if (!id) return;

    const avatarUrl =
      pickRenderableImageUrl(raw.avatar_medium) ??
      pickRenderableImageUrl(raw.avatar_larger) ??
      pickRenderableImageUrl(raw.avatar_300x300) ??
      pickRenderableImageUrl(raw.avatar_168x168) ??
      pickRenderableImageUrl(raw.avatar_thumb) ??
      pickRenderableImageUrl(raw.avatarUrl) ??
      pickRenderableImageUrl(raw.avatar);

    const bio =
      typeof raw.signature === 'string' && raw.signature
        ? raw.signature
        : typeof raw.search_user_desc === 'string' && raw.search_user_desc
          ? raw.search_user_desc
          : typeof raw.bio === 'string' && raw.bio
            ? raw.bio
            : undefined;

    const existing = profilesMap.get(id);
    if (existing) {
      profilesMap.set(id, {
        ...existing,
        avatarUrl: existing.avatarUrl ?? avatarUrl,
        followers: existing.followers ?? toNum(raw.follower_count ?? raw.fans ?? raw.followers),
        following: existing.following ?? toNum(raw.following_count ?? raw.following),
        bio: existing.bio ?? bio,
      });
      return;
    }

    profilesMap.set(id, {
      id,
      handle: handle || id,
      name: name || id,
      avatarUrl,
      followers: toNum(raw.follower_count ?? raw.fans ?? raw.followers),
      following: toNum(raw.following_count ?? raw.following),
      bio,
      uid,
      secUid: typeof raw.sec_uid === 'string' ? raw.sec_uid : undefined,
    });
  };

  const addComment = (raw: unknown, idx: number) => {
    if (typeof raw === 'string') {
      const key = `str-${idx}-${raw.slice(0, 24)}`;
      if (!commentsMap.has(key)) {
        commentsMap.set(key, {
          id: key,
          authorHandle: 'commenter',
          text: raw,
        });
      }
      return;
    }
    if (!raw || typeof raw !== 'object') return;
    const rec = raw as Record<string, unknown>;
    const userObj = (rec.user && typeof rec.user === 'object' ? rec.user : rec) as Record<
      string,
      unknown
    >;
    const text = String(rec.text ?? rec.content ?? rec.comment ?? '').trim();
    if (!text) return;

    const authorHandle = String(
      userObj.unique_id ??
        userObj.uniqueId ??
        userObj.nickname ??
        rec.user ??
        rec.author ??
        'user',
    ).replace(/^@/, '');

    const id = String(rec.cid ?? rec.id ?? `${authorHandle}-${idx}-${text.slice(0, 20)}`);
    if (commentsMap.has(id)) return;

    commentsMap.set(id, {
      id,
      authorHandle,
      authorAvatar:
        pickRenderableImageUrl(userObj.avatar_thumb) ??
        pickRenderableImageUrl(userObj.avatar_medium) ??
        pickRenderableImageUrl(userObj.avatarUrl),
      text,
      likes: toNum(rec.digg_count ?? rec.likes ?? rec.likeCount),
      replies: toNum(rec.reply_comment_total ?? rec.replyCount),
      sentiment: typeof rec.sentiment === 'string' ? rec.sentiment : undefined,
    });
  };

  const addVideoOrPost = (raw: Record<string, unknown>, idx: number) => {
    const authorObj =
      (raw.author && typeof raw.author === 'object'
        ? raw.author
        : raw.authorMeta && typeof raw.authorMeta === 'object'
          ? raw.authorMeta
          : raw.channel && typeof raw.channel === 'object'
            ? raw.channel
            : null) as Record<string, unknown> | null;

    if (authorObj) addProfile(authorObj);

    const videoObj =
      raw.video && typeof raw.video === 'object'
        ? (raw.video as Record<string, unknown>)
        : raw.videoMeta && typeof raw.videoMeta === 'object'
          ? (raw.videoMeta as Record<string, unknown>)
          : null;

    const statsObj =
      raw.statistics && typeof raw.statistics === 'object'
        ? (raw.statistics as Record<string, unknown>)
        : raw;

    const awemeId = raw.aweme_id ?? raw.id;
    const authorHandle = String(
      authorObj?.unique_id ??
        authorObj?.uniqueId ??
        authorObj?.username ??
        authorObj?.name ??
        raw.creator ??
        raw.handle ??
        '',
    ).replace(/^@/, '');

    const images: string[] = [];
    const imgPost = raw.image_post_info as { images?: Array<{ display_image?: unknown }> } | undefined;
    if (Array.isArray(imgPost?.images)) {
      for (const img of imgPost.images) {
        const u = pickRenderableImageUrl(img.display_image);
        if (u) images.push(u);
      }
    }
    if (Array.isArray(raw.images)) {
      for (const img of raw.images) {
        const u = pickRenderableImageUrl(img);
        if (u) images.push(u);
      }
    }

    const coverUrl =
      pickRenderableImageUrl(videoObj?.cover) ??
      pickRenderableImageUrl(videoObj?.origin_cover) ??
      pickRenderableImageUrl(videoObj?.dynamic_cover) ??
      pickRenderableImageUrl(videoObj?.coverUrl) ??
      pickRenderableImageUrl(videoObj?.thumbnail) ??
      pickRenderableImageUrl(raw.coverUrl) ??
      pickRenderableImageUrl(raw.thumbnail) ??
      images[0];

    const playUrl = raw.image_post_info
      ? undefined
      : (pickPlayableVideoUrl(videoObj) ?? pickPlayableVideoUrl(raw));

    const shareUrl =
      (typeof raw.share_url === 'string' && raw.share_url) ||
      (typeof raw.postPage === 'string' && raw.postPage) ||
      (typeof raw.webVideoUrl === 'string' && raw.webVideoUrl) ||
      (typeof raw.videoUrl === 'string' && raw.videoUrl) ||
      (typeof raw.url === 'string' && raw.url) ||
      (awemeId && authorHandle
        ? `https://www.tiktok.com/@${authorHandle}/video/${String(awemeId)}`
        : undefined);

    const caption =
      typeof raw.desc === 'string'
        ? raw.desc
        : typeof raw.caption === 'string'
          ? raw.caption
          : typeof raw.title === 'string'
            ? raw.title
            : typeof raw.text === 'string'
              ? raw.text
              : undefined;

    if (!coverUrl && !playUrl && images.length === 0 && !caption) return;

    const id = String(awemeId ?? shareUrl ?? `vid-${idx}`);
    if (videosMap.has(id)) return;

    videosMap.set(id, {
      id,
      authorHandle: authorHandle || undefined,
      authorName: authorObj
        ? String(authorObj.nickname ?? authorObj.name ?? authorHandle)
        : undefined,
      authorAvatar: authorObj
        ? pickRenderableImageUrl(authorObj.avatar_thumb) ??
          pickRenderableImageUrl(authorObj.avatar_medium) ??
          pickRenderableImageUrl(authorObj.avatarUrl) ??
          pickRenderableImageUrl(authorObj.avatar)
        : undefined,
      caption,
      coverUrl,
      playUrl,
      shareUrl,
      images,
      views: toNum(statsObj.play_count ?? statsObj.playCount ?? raw.views),
      likes: toNum(statsObj.digg_count ?? statsObj.diggCount ?? raw.likes),
      commentsCount: toNum(
        statsObj.comment_count ??
          statsObj.commentCount ??
          raw.commentsCount ??
          (typeof raw.comments === 'number' ? raw.comments : undefined),
      ),
    });

    if (Array.isArray(raw.topComments)) {
      raw.topComments.forEach((c, cIdx) => addComment(c, cIdx));
    }
  };

  for (const step of trace) {
    if (step.phase !== 'run' || !step.payload) continue;
    const payload = step.payload;

    const visitObject = (obj: unknown) => {
      if (!obj || typeof obj !== 'object') return;
      if (Array.isArray(obj)) {
        obj.forEach((item, idx) => {
          if (!item || typeof item !== 'object') return;
          const rec = item as Record<string, unknown>;
          if (
            rec.aweme_id ||
            rec.video ||
            rec.videoMeta ||
            rec.caption ||
            rec.desc ||
            rec.title ||
            rec.playUrl
          ) {
            addVideoOrPost(rec, idx);
          } else if (rec.unique_id !== undefined || rec.follower_count !== undefined) {
            addProfile(rec);
          } else if (rec.cid !== undefined || (rec.text && (rec.digg_count !== undefined || rec.user))) {
            addComment(rec, idx);
          }
        });
        return;
      }

      const rec = obj as Record<string, unknown>;
      if (Array.isArray(rec.user_list)) {
        rec.user_list.forEach((u) => {
          if (u && typeof u === 'object') {
            const entry = u as Record<string, unknown>;
            if (entry.user_info && typeof entry.user_info === 'object') {
              addProfile(entry.user_info as Record<string, unknown>);
            } else {
              addProfile(entry);
            }
          }
        });
      }
      if (Array.isArray(rec.users)) {
        rec.users.forEach((u) => {
          if (u && typeof u === 'object') addProfile(u as Record<string, unknown>);
        });
      }
      if (rec.user_info && typeof rec.user_info === 'object') {
        addProfile(rec.user_info as Record<string, unknown>);
      }
      if (rec.user && typeof rec.user === 'object') {
        addProfile(rec.user as Record<string, unknown>);
      }
      if (rec.unique_id !== undefined || rec.follower_count !== undefined) {
        addProfile(rec);
      }

      const videoArrays = [rec.aweme_list, rec.videos, rec.posts, rec.items, rec.data];
      for (const arr of videoArrays) {
        if (Array.isArray(arr)) {
          arr.forEach((v, idx) => {
            if (v && typeof v === 'object') addVideoOrPost(v as Record<string, unknown>, idx);
          });
        }
      }

      if (Array.isArray(rec.comments)) {
        rec.comments.forEach((c, idx) => addComment(c, idx));
      }
      if (rec.aweme_detail && typeof rec.aweme_detail === 'object') {
        addVideoOrPost(rec.aweme_detail as Record<string, unknown>, 0);
      }
      if (rec.data && typeof rec.data === 'object' && !Array.isArray(rec.data)) {
        visitObject(rec.data);
      }
      if (rec.output && typeof rec.output === 'object') {
        visitObject(rec.output);
      }
    };

    visitObject(payload);
  }

  return {
    profiles: Array.from(profilesMap.values()),
    videos: Array.from(videosMap.values()),
    comments: Array.from(commentsMap.values()),
  };
}
