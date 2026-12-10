'use client';

import { useState } from 'react';
import {
  ExternalLink,
  Eye,
  Heart,
  Images,
  MessageCircle,
  Play,
  Send,
  User,
  Video,
} from 'lucide-react';
import CreatorDmComposer from './CreatorDmComposer';
import {
  extractMediaFromTrace,
  formatCompactCount,
  type ExtractedMedia,
  type ExtractedProfile,
} from '@/lib/media-extractor';
import type { ToolTraceStep } from '@/lib/monid-catalog';

interface RichMediaResultViewProps {
  trace: ToolTraceStep[];
  model?: string;
  isLoading?: boolean;
  onPullVideos?: (profile: ExtractedProfile) => void;
  onPullComments?: (video: ExtractedMedia) => void;
}

function AvatarThumb({
  url,
  name,
  sizeClass = 'h-10 w-10',
}: {
  url?: string;
  name: string;
  sizeClass?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!url || failed) {
    const initial = name.replace(/^@/, '').slice(0, 1).toUpperCase();
    return (
      <div
        className={`${sizeClass} shrink-0 rounded-full border border-zinc-800 bg-zinc-900 flex items-center justify-center text-xs font-medium text-zinc-400`}
        aria-hidden="true"
      >
        {initial || <User className="h-4 w-4 text-zinc-500" />}
      </div>
    );
  }

  return (
    <img
      src={url}
      alt={name}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${sizeClass} shrink-0 rounded-full border border-zinc-800 bg-zinc-900 object-cover`}
    />
  );
}

function SlideThumb({
  imgUrl,
  idx,
  active,
  onSelect,
}: {
  imgUrl: string;
  idx: number;
  active: boolean;
  onSelect: () => void;
}) {
  const [broken, setBroken] = useState(false);
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-label={`View slide ${idx + 1}`}
      className={`h-10 w-8 shrink-0 overflow-hidden rounded border transition-colors cursor-pointer flex items-center justify-center bg-zinc-950 ${
        active ? 'border-amber-400' : 'border-zinc-800 opacity-70 hover:opacity-100'
      }`}
    >
      {broken ? (
        <Images className="h-3.5 w-3.5 text-zinc-600" />
      ) : (
        <img
          src={imgUrl}
          alt={`Slide ${idx + 1}`}
          referrerPolicy="no-referrer"
          onError={() => setBroken(true)}
          className="h-full w-full object-cover"
        />
      )}
    </button>
  );
}

function VideoMediaCard({
  video,
  isLoading,
  onPullComments,
}: {
  video: ExtractedMedia;
  isLoading?: boolean;
  onPullComments?: (video: ExtractedMedia) => void;
}) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const [coverError, setCoverError] = useState(false);
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);

  const displayedImage =
    video.images.length > 0 ? video.images[activeSlideIdx] ?? video.coverUrl : video.coverUrl;
  const canPlayInline = Boolean(video.playUrl) && !videoError;

  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-zinc-800/90 bg-[#111114]">
      <div className="relative aspect-[4/5] w-full bg-[#09090B] overflow-hidden">
        {isPlaying && canPlayInline ? (
          <video
            src={video.playUrl}
            poster={displayedImage}
            controls
            autoPlay
            playsInline
            preload="metadata"
            onError={() => {
              setVideoError(true);
              setIsPlaying(false);
            }}
            className="h-full w-full object-cover"
          />
        ) : displayedImage && !coverError ? (
          <img
            src={displayedImage}
            alt={video.caption || video.authorHandle || 'TikTok media'}
            referrerPolicy="no-referrer"
            onError={() => setCoverError(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 px-4 text-center bg-zinc-950">
            <Video className="h-7 w-7 text-zinc-700" />
            {video.authorHandle && (
              <span className="font-[family-name:var(--font-mono)] text-[11px] text-zinc-500">
                @{video.authorHandle}
              </span>
            )}
          </div>
        )}

        {!isPlaying && canPlayInline && (
          <button
            type="button"
            onClick={() => setIsPlaying(true)}
            aria-label={`Play video by ${video.authorHandle || 'creator'}`}
            className="absolute inset-0 flex items-center justify-center bg-black/25 hover:bg-black/40 transition-colors cursor-pointer group"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-zinc-950/80 text-zinc-50 group-hover:border-amber-400/70 group-hover:text-amber-300 transition-colors">
              <Play className="h-4 w-4 fill-current translate-x-0.5" />
            </span>
          </button>
        )}

        {video.images.length > 1 && (
          <div className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-md bg-zinc-950/80 px-2 py-0.5 font-[family-name:var(--font-mono)] text-[10px] text-zinc-200 tabular-nums border border-zinc-800">
            <Images className="h-3 w-3 text-amber-400" />
            <span>
              {activeSlideIdx + 1}/{video.images.length}
            </span>
          </div>
        )}
      </div>

      {video.images.length > 1 && (
        <div className="flex items-center gap-1.5 overflow-x-auto border-t border-zinc-800/80 bg-[#0D0D10] px-2.5 py-2">
          {video.images.slice(0, 6).map((imgUrl, idx) => (
            <SlideThumb
              key={`${video.id}-img-${idx}`}
              imgUrl={imgUrl}
              idx={idx}
              active={activeSlideIdx === idx}
              onSelect={() => {
                setCoverError(false);
                setIsPlaying(false);
                setActiveSlideIdx(idx);
              }}
            />
          ))}
        </div>
      )}

      <div className="flex flex-1 flex-col justify-between gap-3 p-3">
        <div className="space-y-1.5">
          {(video.authorHandle || video.authorName) && (
            <div className="flex items-center gap-2 min-w-0">
              <AvatarThumb
                url={video.authorAvatar}
                name={video.authorHandle || video.authorName || 'creator'}
                sizeClass="h-5 w-5"
              />
              <span className="truncate font-[family-name:var(--font-mono)] text-[11px] text-zinc-300">
                @{video.authorHandle || video.authorName}
              </span>
            </div>
          )}

          {video.caption && (
            <p className="text-xs leading-relaxed text-zinc-200 line-clamp-2">{video.caption}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/70 pt-2.5">
          <div className="flex items-center gap-3 font-[family-name:var(--font-mono)] text-[11px] text-zinc-400 tabular-nums">
            {video.views !== undefined && (
              <span className="inline-flex items-center gap-1">
                <Eye className="h-3 w-3 text-zinc-500" />
                {formatCompactCount(video.views)}
              </span>
            )}
            {video.likes !== undefined && (
              <span className="inline-flex items-center gap-1">
                <Heart className="h-3 w-3 text-zinc-500" />
                {formatCompactCount(video.likes)}
              </span>
            )}
            {video.commentsCount !== undefined && (
              <span className="inline-flex items-center gap-1">
                <MessageCircle className="h-3 w-3 text-zinc-500" />
                {formatCompactCount(video.commentsCount)}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {video.shareUrl && (
              <a
                href={video.shareUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Open source video"
                className="inline-flex items-center gap-1 rounded-md border border-zinc-800 px-2 py-1 text-[11px] font-medium text-zinc-400 hover:border-zinc-700 hover:text-zinc-100 transition-colors"
              >
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
            {onPullComments && (video.shareUrl || video.id) && (
              <button
                type="button"
                disabled={isLoading}
                onClick={() => onPullComments(video)}
                className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-900/70 px-2 py-1 text-[11px] font-medium text-zinc-300 hover:border-amber-500/40 hover:text-amber-300 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <MessageCircle className="h-3 w-3" />
                <span>Comments</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function RichMediaResultView({
  trace,
  model,
  isLoading,
  onPullVideos,
  onPullComments,
}: RichMediaResultViewProps) {
  const [selectedDmProfile, setSelectedDmProfile] = useState<ExtractedProfile | null>(null);
  const { profiles, videos, comments } = extractMediaFromTrace(trace);

  if (profiles.length === 0 && videos.length === 0 && comments.length === 0) {
    return null;
  }

  return (
    <div className="space-y-4 py-1" data-testid="rich-media-results">
      {profiles.length > 0 && (
        <section aria-label="Creator profiles" className="space-y-2">
          <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-zinc-500">
            <span>Profiles</span>
            <span className="font-[family-name:var(--font-mono)] tabular-nums">
              {profiles.length}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {profiles.slice(0, 12).map((profile) => (
              <div
                key={profile.id}
                className="flex items-start justify-between gap-3 rounded-xl border border-zinc-800/90 bg-[#111114] p-3"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <AvatarThumb url={profile.avatarUrl} name={profile.name || profile.handle} />
                  <div className="min-w-0 space-y-0.5">
                    <div className="truncate text-xs font-medium text-zinc-100">
                      {profile.name || profile.handle}
                    </div>
                    <div className="flex items-center gap-1.5 font-[family-name:var(--font-mono)] text-[11px] text-zinc-400 tabular-nums">
                      <span className="truncate">@{profile.handle}</span>
                      {profile.followers !== undefined && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="shrink-0 text-amber-400">
                            {formatCompactCount(profile.followers)}
                          </span>
                        </>
                      )}
                    </div>
                    {profile.bio && (
                      <p className="text-[11px] leading-snug text-zinc-500 line-clamp-2">
                        {profile.bio}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {onPullVideos && (
                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={() => onPullVideos(profile)}
                      className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900/70 px-2.5 py-1.5 text-[11px] font-medium text-zinc-300 hover:border-amber-500/40 hover:text-amber-300 disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      <Video className="h-3 w-3" />
                      <span>Videos</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedDmProfile((prev) => (prev?.id === profile.id ? null : profile))
                    }
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors cursor-pointer ${
                      selectedDmProfile?.id === profile.id
                        ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
                        : 'border-zinc-800 bg-zinc-900/70 text-zinc-300 hover:border-amber-500/40 hover:text-amber-300'
                    }`}
                  >
                    <Send className="h-3 w-3" />
                    <span>DM</span>
                  </button>
                </div>
              </div>
            ))}
          </div>

          {selectedDmProfile && (
            <CreatorDmComposer
              key={selectedDmProfile.id}
              profile={selectedDmProfile}
              videos={videos}
              comments={comments}
              model={model}
              onClose={() => setSelectedDmProfile(null)}
            />
          )}
        </section>
      )}

      {videos.length > 0 && (
        <section aria-label="Videos and photos" className="space-y-2">
          <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-zinc-500">
            <span>Videos &amp; Pics</span>
            <span className="font-[family-name:var(--font-mono)] tabular-nums">
              {videos.length}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {videos.slice(0, 8).map((video) => (
              <VideoMediaCard
                key={video.id}
                video={video}
                isLoading={isLoading}
                onPullComments={onPullComments}
              />
            ))}
          </div>
        </section>
      )}

      {comments.length > 0 && (
        <section aria-label="Comments" className="space-y-2">
          <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-zinc-500">
            <span>Comments</span>
            <span className="font-[family-name:var(--font-mono)] tabular-nums">
              {comments.length}
            </span>
          </div>

          <div className="divide-y divide-zinc-800/70 rounded-xl border border-zinc-800/90 bg-[#111114]">
            {comments.slice(0, 12).map((comment) => (
              <div key={comment.id} className="flex items-start gap-2.5 px-3 py-2.5">
                <AvatarThumb
                  url={comment.authorAvatar}
                  name={comment.authorHandle}
                  sizeClass="h-6 w-6"
                />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0 font-[family-name:var(--font-mono)] text-[11px]">
                      <span className="truncate text-zinc-300">@{comment.authorHandle}</span>
                      {comment.sentiment && (
                        <>
                          <span aria-hidden="true" className="text-zinc-600">
                            ·
                          </span>
                          <span
                            className={
                              comment.sentiment.toLowerCase().includes('pos')
                                ? 'text-emerald-400'
                                : comment.sentiment.toLowerCase().includes('neg') ||
                                    comment.sentiment.toLowerCase().includes('anx')
                                  ? 'text-amber-400'
                                  : 'text-zinc-400'
                            }
                          >
                            {comment.sentiment}
                          </span>
                        </>
                      )}
                    </div>
                    {comment.likes !== undefined && (
                      <span className="shrink-0 inline-flex items-center gap-1 font-[family-name:var(--font-mono)] text-[10px] text-zinc-500 tabular-nums">
                        <Heart className="h-2.5 w-2.5" />
                        {formatCompactCount(comment.likes)}
                      </span>
                    )}
                  </div>
                  <p className="text-xs leading-relaxed text-zinc-200">{comment.text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
