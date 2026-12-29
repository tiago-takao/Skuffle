import React, { useEffect, useRef, useState } from 'react';
import type { DeckMatchReportStatus } from '../data/deckMatchReports';
import type { UserProofVideo } from '../data/trickVideos';
import { useLanguage } from '../i18n';
import { VideoEmbedCard } from './VideoEmbedCard';

interface HitTrickVideoOverlayProps {
  skaterName: string;
  trickName: string;
  video: UserProofVideo | null;
  canReport?: boolean;
  reportedStatus?: DeckMatchReportStatus | null;
  onReportClick?: () => void;
  onClose: () => void;
}

const MAX_VIDEO_DURATION_MS = 10000;
const FALLBACK_NO_VIDEO_MS = 3500;
const VIDEO_LOAD_TIMEOUT_MS = 3000;

export const HitTrickVideoOverlay: React.FC<HitTrickVideoOverlayProps> = ({
  skaterName,
  trickName,
  video,
  canReport = false,
  reportedStatus = null,
  onReportClick,
  onClose,
}) => {
  const { t } = useLanguage();
  const doneRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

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
  const [videoLoaded, setVideoLoaded] = useState(false);
  const [videoTimedOut, setVideoTimedOut] = useState(false);

  const finish = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    onCloseRef.current();
  };

  useEffect(() => {
    if (!video) return;
    const loadTimer = setTimeout(() => {
      setVideoTimedOut((prev) => (videoLoaded ? prev : true));
    }, VIDEO_LOAD_TIMEOUT_MS);
    return () => clearTimeout(loadTimer);
  }, [video, videoLoaded]);

  useEffect(() => {
    const start = performance.now();
    let raf = 0;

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
  }, [durationMs]);

  const showVideo = Boolean(video) && !videoTimedOut;

  return (
    <div
      onClick={finish}
      className="fixed inset-0 z-[126] bg-black/85 backdrop-blur-[4px] flex items-center justify-center p-4 cursor-pointer"
    >
      <div className="w-full max-w-[420px] max-h-[90vh] overflow-y-auto bg-card border border-[#A3FF12]/60 rounded-2xl p-4 sm:p-5 flex flex-col gap-3.5 animate-modal-in">
        <div>
          <span className="text-[0.68rem] font-extrabold uppercase tracking-wider text-[#A3FF12]">
            ✓ {t.gamePolish.rollHitLabel}
          </span>
          <h3 className="text-base font-extrabold text-foreground mt-0.5">
            {t.gamePolish.hitVideoTitle(skaterName, trickName)}
          </h3>
        </div>

        {showVideo && video ? (
          <div className="relative">
            {!videoLoaded && (
              <div className="absolute inset-0 z-10 rounded-xl bg-surface2/90 flex items-center justify-center text-xs font-semibold text-muted-foreground">
                {t.deckBattle.loading}
              </div>
            )}
            <VideoEmbedCard
              videoUrl={video.video_url}
              platform={video.platform}
              startSeconds={video.start_seconds}
              endSeconds={video.end_seconds}
              compact
              autoplay
              muted
              loop={false}
              onIframeLoad={() => setVideoLoaded(true)}
            />
          </div>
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

        <div className="flex items-center justify-between gap-2 text-[0.68rem] text-muted-foreground">
          <span>{t.gamePolish.skipAnimation}</span>
          {canReport && video && (
            reportedStatus ? (
              <span className="text-[0.65rem] font-semibold px-2 py-0.5 rounded-full border border-border bg-surface2 text-muted-foreground">
                🚩{' '}
                {reportedStatus === 'pending'
                  ? t.deckMatchReports.statusPending
                  : reportedStatus === 'voided'
                  ? t.deckMatchReports.statusVoided
                  : t.deckMatchReports.statusDismissed}
              </span>
            ) : onReportClick ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onReportClick();
                  finish();
                }}
                className="text-[0.68rem] font-semibold text-muted-foreground hover:text-miss underline"
              >
                🚩 {t.deckMatchReports.reportButton}
              </button>
            ) : null
          )}
        </div>
      </div>
    </div>
  );
};
