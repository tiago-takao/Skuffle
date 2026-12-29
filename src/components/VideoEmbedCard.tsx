import React, { useState } from 'react';
import { Play } from 'lucide-react';
import { getVideoEmbedInfo, type VideoPlatform } from '../data/trickVideos';
import { useLanguage } from '../i18n';

interface VideoEmbedCardProps {
  videoUrl: string;
  platform: VideoPlatform;
  compact?: boolean;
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
}) => {
  const { lang, t } = useLanguage();
  const [isPlaying, setIsPlaying] = useState(false);
  const [embedFailed, setEmbedFailed] = useState(false);
  const { embedUrl, thumbnailUrl, hostname } = getVideoEmbedInfo(videoUrl, platform);
  const platformLabel = t.proofVideos.platformLabels[platform];

  const canEmbed = Boolean(embedUrl) && !embedFailed;
  const playLabel = lang === 'pt' ? 'Assistir vídeo' : 'Play video';

  return (
    <div className="w-full flex flex-col gap-2">
      {canEmbed && embedUrl ? (
        isPlaying ? (
          <div
            className={`w-full overflow-hidden rounded-xl border border-border bg-black ${
              platform === 'youtube'
                ? compact
                  ? 'aspect-video max-h-[240px]'
                  : 'aspect-video'
                : compact
                ? 'h-[360px]'
                : 'h-[440px]'
            }`}
          >
            <iframe
              src={embedUrl}
              title={`${platformLabel} video`}
              className="w-full h-full border-0"
              loading="lazy"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
              onError={() => setEmbedFailed(true)}
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setIsPlaying(true)}
            className={`relative w-full overflow-hidden rounded-xl border border-border bg-black group text-left ${
              platform === 'youtube'
                ? compact
                  ? 'aspect-video max-h-[220px]'
                  : 'aspect-video'
                : compact
                ? 'h-[200px]'
                : 'h-[240px]'
            }`}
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
              className={`absolute inset-0 bg-gradient-to-br ${PLATFORM_COVER_BG[platform]} flex flex-col items-center justify-center gap-2 p-4`}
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
              className={`text-[0.68rem] font-semibold px-2 py-0.5 rounded-full border shrink-0 ${PLATFORM_BADGE_STYLES[platform]}`}
            >
              {platformLabel}
            </span>
            <span className="text-xs text-muted-foreground truncate">{hostname}</span>
          </div>
          <a
            href={videoUrl}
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
            className={`font-semibold px-2 py-0.5 rounded-full border ${PLATFORM_BADGE_STYLES[platform]}`}
          >
            {platformLabel}
          </span>
          <a
            href={videoUrl}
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
