import React from 'react';
import type { UserProofVideo } from '../data/trickVideos';
import { useLanguage } from '../i18n';
import { VideoEmbedCard } from './VideoEmbedCard';

interface HitTrickVideoOverlayProps {
  skaterName: string;
  trickName: string;
  video: UserProofVideo | null;
  onClose: () => void;
}

export const HitTrickVideoOverlay: React.FC<HitTrickVideoOverlayProps> = ({
  skaterName,
  trickName,
  video,
  onClose,
}) => {
  const { t } = useLanguage();

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[126] bg-black/85 backdrop-blur-[4px] flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[420px] max-h-[90vh] overflow-y-auto bg-card border border-[#A3FF12]/60 rounded-2xl p-4 sm:p-5 flex flex-col gap-3.5 animate-modal-in"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="text-[0.68rem] font-extrabold uppercase tracking-wider text-[#A3FF12]">
              ✓ {t.gamePolish.rollHitLabel}
            </span>
            <h3 className="text-base font-extrabold text-foreground mt-0.5">
              {t.gamePolish.hitVideoTitle(skaterName, trickName)}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-2.5 py-1 rounded-lg border border-border text-xs text-muted-foreground hover:text-foreground shrink-0"
          >
            ✕
          </button>
        </div>

        {video ? (
          <VideoEmbedCard
            videoUrl={video.video_url}
            platform={video.platform}
            startSeconds={video.start_seconds}
            endSeconds={video.end_seconds}
            compact
          />
        ) : (
          <div className="bg-surface2 border border-border rounded-xl p-4 text-center text-xs text-muted-foreground">
            {t.gamePolish.hitVideoUnavailable}
          </div>
        )}

        <div className="flex items-center justify-between gap-2 pt-1">
          {video?.video_url ? (
            <a
              href={video.video_url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-semibold text-primary hover:underline"
            >
              {t.gamePolish.hitVideoOpenExternal} ↗
            </a>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-[#A3FF12] text-black text-xs font-extrabold hover:opacity-90"
          >
            {t.gamePolish.hitVideoContinue}
          </button>
        </div>
      </div>
    </div>
  );
};
