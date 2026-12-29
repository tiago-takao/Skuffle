import React, { useEffect, useState } from 'react';
import { Play } from 'lucide-react';
import {
  formatSecondsToTimestamp,
  getVideoEmbedInfo,
  isOpaqueShareUrl,
  resolveShareVideoUrl,
  type VideoPlatform,
} from '../data/trickVideos';
import { useLanguage } from '../i18n';

interface VideoEmbedCardProps {
  videoUrl: string;
  platform: VideoPlatform;
  compact?: boolean;
  startSeconds?: number | null;
  endSeconds?: number | null;
  autoplay?: boolean;
  muted?: boolean;
  loop?: boolean;
  onIframeLoad?: () => void;
}

const PLATFORM_BADGE_STYLES: Record<VideoPlatform, string> = {
  youtube: 'border-red-500/40 bg-red-500/10 text-red-400',
  instagram: 'border-pink-500/40 bg-pink-500/10 text-pink-400',
  tiktok: 'border-cyan-400/40 bg-cyan-400/10 text-cyan-300',
  other: 'border-border bg-surface2 text-muted-foreground',
};

const PLATFORM_COVER_BG: Record<VideoPlatform, string> = {
  youtube: 'from-red-500/20 via-black/70 to-black/90',
  instagram: 'from-pink-500/20 via-purple-500/15 to-black/90',
  tiktok: 'from-cyan-500/20 via-black/75 to-black/90',
  other: 'from-surface2 to-card',
};

export const VideoEmbedCard: React.FC<VideoEmbedCardProps> = ({
  videoUrl,
  platform,
  compact = false,
  startSeconds = null,
  endSeconds = null,
  autoplay = false,
  muted = false,
  loop = true,
  onIframeLoad,
}) => {
  const { lang, t } = useLanguage();
  const [isPlaying, setIsPlaying] = useState(autoplay);
  const [embedFailed, setEmbedFailed] = useState(false);
  const [resolvedUrl, setResolvedUrl] = useState<string>(videoUrl);
  const [resolvedPlatform, setResolvedPlatform] = useState<VideoPlatform>(platform);

  useEffect(() => {
    setResolvedUrl(videoUrl);
    setResolvedPlatform(platform);
    setIsPlaying(autoplay);
    setEmbedFailed(false);

    const initialInfo = getVideoEmbedInfo(videoUrl, platform);
    if (!initialInfo.embedUrl && isOpaqueShareUrl(videoUrl, platform)) {
      let active = true;
      resolveShareVideoUrl(videoUrl).then((res) => {
        if (!active || !res) return;
        setResolvedUrl(res.resolvedUrl);
        setResolvedPlatform(res.platform);
      });
      return () => {
        active = false;
      };
    }
  }, [videoUrl, platform]);

  const {
    embedUrl: baseEmbedUrl,
    thumbnailUrl,
    hostname,
    videoId,
    isVertical,
  } = getVideoEmbedInfo(resolvedUrl, resolvedPlatform);
  const platformLabel = t.proofVideos.platformLabels[resolvedPlatform];

  let finalEmbedUrl = baseEmbedUrl;
  if (finalEmbedUrl && resolvedPlatform === 'youtube') {
    const params = new URLSearchParams();
    params.set('autoplay', '1');
    params.set('playsinline', '1');
    if (muted) {
      params.set('mute', '1');
    }
    if (loop) {
      params.set('loop', '1');
      if (videoId) {
        params.set('playlist', videoId);
      }
    }
    if (typeof startSeconds === 'number' && startSeconds >= 0) {
      params.set('start', String(startSeconds));
    }
    if (typeof endSeconds === 'number' && endSeconds > 0) {
      params.set('end', String(endSeconds));
    }
    finalEmbedUrl = `${finalEmbedUrl}?${params.toString()}`;
  }

  const canEmbed = Boolean(finalEmbedUrl) && !embedFailed;
  const playLabel = lang === 'pt' ? 'Assistir vídeo' : 'Play video';

  const hasTimestamp =
    (typeof startSeconds === 'number' && startSeconds >= 0) ||
    (typeof endSeconds === 'number' && endSeconds > 0);
  const startLabel =
    typeof startSeconds === 'number' && startSeconds >= 0
      ? formatSecondsToTimestamp(startSeconds)
      : '00:00';
  const endLabel =
    typeof endSeconds === 'number' && endSeconds > 0
      ? formatSecondsToTimestamp(endSeconds)
      : null;

  const isVerticalFrame =
    isVertical || resolvedPlatform === 'instagram' || resolvedPlatform === 'tiktok';

  const frameContainerClass = isVerticalFrame
    ? `w-full ${compact ? 'max-w-[340px]' : 'max-w-[380px]'} mx-auto aspect-[9/16] overflow-hidden rounded-xl border border-border bg-black relative`
    : 'w-full aspect-video overflow-hidden rounded-xl border border-border bg-black relative';

  return (
    <div className="w-full flex flex-col gap-2">
      {hasTimestamp && (
        <div className="inline-flex items-center gap-1.5 self-start text-[0.7rem] font-semibold px-2.5 py-0.5 rounded-full border border-amber-400/40 bg-amber-400/10 text-amber-300">
          ⏱️ {t.proofVideos.trickAtTimestamp(startLabel, endLabel)}
        </div>
      )}

      {canEmbed && finalEmbedUrl ? (
        isPlaying ? (
          <div className={frameContainerClass}>
            {resolvedPlatform === 'instagram' ? (
              <iframe
                src={finalEmbedUrl}
                title={`${platformLabel} video`}
                scrolling="no"
                className="w-full border-0 block"
                style={{
                  height: 'calc(100% + 124px)',
                  marginTop: '-54px',
                }}
                loading="lazy"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
                onLoad={() => onIframeLoad?.()}
                onError={() => setEmbedFailed(true)}
              />
            ) : (
              <iframe
                src={finalEmbedUrl}
                title={`${platformLabel} video`}
                scrolling="no"
                className="w-full h-full border-0 block"
                loading="lazy"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
                onLoad={() => onIframeLoad?.()}
                onError={() => setEmbedFailed(true)}
              />
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setIsPlaying(true)}
            className={`${frameContainerClass} group text-left`}
          >
            {thumbnailUrl && (
              <img
                src={thumbnailUrl}
                alt={platformLabel}
                loading="lazy"
                className="absolute inset-0 w-full h-full object-cover opacity-80 group-hover:scale-[1.02] transition-transform duration-200"
              />
            )}
            <div
              className={`absolute inset-0 bg-gradient-to-br ${PLATFORM_COVER_BG[resolvedPlatform]} flex flex-col items-center justify-center gap-2 p-4`}
            >
              <span className="w-12 h-12 rounded-full bg-primary text-black flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform">
                <Play className="w-5 h-5 fill-current ml-0.5" />
              </span>
              <span className="text-xs font-bold text-white drop-shadow">
                {playLabel} · {platformLabel}
              </span>
            </div>
          </button>
        )
      ) : (
        <div className="w-full rounded-xl border border-border bg-card px-3 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`text-[0.68rem] font-semibold px-2 py-0.5 rounded-full border shrink-0 ${PLATFORM_BADGE_STYLES[resolvedPlatform]}`}
            >
              {platformLabel}
            </span>
            <span className="text-xs text-muted-foreground truncate">{hostname}</span>
          </div>
          <a
            href={resolvedUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-semibold text-primary hover:underline shrink-0"
          >
            {t.proofVideos.openExternal(platformLabel)} ↗
          </a>
        </div>
      )}

      {canEmbed && (
        <div className="flex items-center justify-between gap-2 text-[0.72rem]">
          <span
            className={`font-semibold px-2 py-0.5 rounded-full border ${PLATFORM_BADGE_STYLES[resolvedPlatform]}`}
          >
            {platformLabel}
          </span>
          <a
            href={resolvedUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-muted-foreground hover:text-primary hover:underline truncate"
          >
            {t.proofVideos.openExternal(platformLabel)} ↗
          </a>
        </div>
      )}
    </div>
  );
};
