import React, { useState } from 'react';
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

export const VideoEmbedCard: React.FC<VideoEmbedCardProps> = ({
  videoUrl,
  platform,
  compact = false,
}) => {
  const { t } = useLanguage();
  const [embedFailed, setEmbedFailed] = useState(false);
  const { embedUrl, hostname } = getVideoEmbedInfo(videoUrl, platform);
  const platformLabel = t.proofVideos.platformLabels[platform];

  const showIframe = Boolean(embedUrl) && !embedFailed;

  return (
    <div className="w-full flex flex-col gap-2">
      {showIframe && embedUrl ? (
        <div
          className={`w-full overflow-hidden rounded-xl border border-border bg-black ${
            platform === 'youtube'
              ? compact
                ? 'aspect-video max-h-[220px]'
                : 'aspect-video'
              : compact
              ? 'h-[320px]'
              : 'h-[400px]'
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

      {showIframe && (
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
