import React, { useEffect, useRef, useState } from 'react';
import type { UserProofVideo } from '../data/trickVideos';
import { useLanguage } from '../i18n';
import { VideoEmbedCard } from './VideoEmbedCard';

interface HitTrickVideoOverlayProps {
  skaterName: string;
  trickName: string;
  video: UserProofVideo | null;
  onClose: () => void;
}

const MAX_VIDEO_DURATION_MS = 10000;
const FALLBACK_NO_VIDEO_MS = 3500;

export const HitTrickVideoOverlay: React.FC<HitTrickVideoOverlayProps> = ({
  skaterName,
  trickName,
  video,
  onClose,
}) => {
  const { t } = useLanguage();
  const doneRef = useRef(false);

  const durationMs = (() => {
    if (!video) return FALLBACK_NO_VIDEO_MS;
    if (
      typeof video.start_seconds === 'number' &&
      typeof video.end_seconds === 'number' &&
      video.end_seconds > video.start_seconds
    ) {
      const clipMs = (video.end_seconds - video.start_seconds) * 1000;
      return Math.min(MAX_VIDEO_DURATION_MS, Math.max(2500, clipMs)) + 500;
    }
    return MAX_VIDEO_DURATION_MS;
  })();

  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const start = performance.now();
    let raf = 0;

    const finish = () => {
      if (doneRef.current) return;
      doneRef.current = true;
      onClose();
    };

    const tick = (now: number) => {
      const pct = Math.min(100, ((now - start) / durationMs) * 100);
      setProgress(pct);
      if (pct >= 100) {
        finish();
      } else {
        raf = requestAnimationFrame(tick);
      }
    };

    raf = requestAnimationFrame(tick);
    const hardTimeout = setTimeout(finish, durationMs + 100);

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(hardTimeout);
    };
  }, [durationMs, onClose]);

  return (
    <div className="fixed inset-0 z-[126] bg-black/85 backdrop-blur-[4px] flex items-center justify-center p-4">
      <div className="w-full max-w-[420px] max-h-[90vh] overflow-y-auto bg-card border border-[#A3FF12]/60 rounded-2xl p-4 sm:p-5 flex flex-col gap-3.5 animate-modal-in">
        <div>
          <span className="text-[0.68rem] font-extrabold uppercase tracking-wider text-[#A3FF12]">
            ✓ {t.gamePolish.rollHitLabel}
          </span>
          <h3 className="text-base font-extrabold text-foreground mt-0.5">
            {t.gamePolish.hitVideoTitle(skaterName, trickName)}
          </h3>
        </div>

        {video ? (
          <VideoEmbedCard
            videoUrl={video.video_url}
            platform={video.platform}
            startSeconds={video.start_seconds}
            endSeconds={video.end_seconds}
            compact
            autoplay
            muted
            loop={false}
          />
        ) : (
          <div className="bg-surface2 border border-border rounded-xl p-4 text-center text-xs text-muted-foreground">
            {t.gamePolish.hitVideoUnavailable}
          </div>
        )}

        <div className="w-full h-1.5 rounded-full bg-surface2 overflow-hidden">
          <div
            className="h-full bg-[#A3FF12] transition-none"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </div>
  );
};
