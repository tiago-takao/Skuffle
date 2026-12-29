import React, { useCallback, useEffect, useState } from 'react';
import { LEVEL_STYLES, TRICKS_DATA, type TrickItem } from '../data/tricks';
import { useCommunityLevels } from '../data/communityLevels';
import {
  fetchPendingValidationVideos,
  reviewTrickVideo,
  type TrickVideoItem,
} from '../data/trickVideos';
import { useLanguage } from '../i18n';
import { VideoEmbedCard } from './VideoEmbedCard';

const trickById = new Map<number, TrickItem>(TRICKS_DATA.map((t) => [t.id, t]));

interface AdminValidationQueueProps {
  onBack: () => void;
  onPendingCountChange: (count: number) => void;
}

export const AdminValidationQueue: React.FC<AdminValidationQueueProps> = ({
  onBack,
  onPendingCountChange,
}) => {
  const { t, formatDateTime, getLevelName } = useLanguage();
  const { getEffectiveLevel } = useCommunityLevels();

  const [items, setItems] = useState<TrickVideoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [hitsByVideo, setHitsByVideo] = useState<Record<string, number>>({});
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const list = await fetchPendingValidationVideos();
      setItems(list);
      onPendingCountChange(list.length);
    } catch {
      setErrorMsg(t.deckGame.adminReviewError);
    } finally {
      setLoading(false);
    }
  }, [onPendingCountChange, t.deckGame.adminReviewError]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const handleApprove = async (video: TrickVideoItem) => {
    setBusyId(video.id);
    setErrorMsg(null);
    try {
      const hits =
        video.video_type === 'consistency' ? hitsByVideo[video.id] ?? 0 : undefined;
      await reviewTrickVideo({
        videoId: video.id,
        decision: 'approved',
        hits,
      });
      setItems((prev) => {
        const next = prev.filter((x) => x.id !== video.id);
        onPendingCountChange(next.length);
        return next;
      });
    } catch {
      setErrorMsg(t.deckGame.adminReviewError);
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmReject = async (video: TrickVideoItem) => {
    const clean = rejectReason.trim();
    if (!clean) {
      setErrorMsg(t.deckGame.adminRejectReasonRequired);
      return;
    }
    setBusyId(video.id);
    setErrorMsg(null);
    try {
      await reviewTrickVideo({
        videoId: video.id,
        decision: 'rejected',
        reason: clean,
      });
      setRejectingId(null);
      setRejectReason('');
      setItems((prev) => {
        const next = prev.filter((x) => x.id !== video.id);
        onPendingCountChange(next.length);
        return next;
      });
    } catch {
      setErrorMsg(t.deckGame.adminReviewError);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="w-full flex flex-col items-center p-6">
      <div className="w-full max-w-[760px] flex items-center justify-between mb-6">
        <button
          onClick={onBack}
          className="px-3.5 py-2 rounded-lg border border-border bg-card text-muted-foreground text-sm hover:border-primary hover:text-primary transition-all"
        >
          ← {t.common.back}
        </button>
        <h2 className="text-xl font-extrabold text-foreground">
          {t.deckGame.adminTitle}
        </h2>
        <div className="w-[72px]" />
      </div>

      <div className="w-full max-w-[760px] flex flex-col gap-4">
        {errorMsg && (
          <div className="p-3.5 rounded-xl border border-miss/40 bg-miss/10 text-miss text-sm">
            {errorMsg}
          </div>
        )}

        {loading ? (
          <p className="text-center text-muted-foreground text-sm py-10">
            {t.deckGame.adminLoading}
          </p>
        ) : items.length === 0 ? (
          <div className="bg-card border border-border rounded-2xl p-8 text-center text-sm text-muted-foreground">
            ✓ {t.deckGame.adminEmpty}
          </div>
        ) : (
          items.map((video) => {
            const trick = trickById.get(video.trick_id);
            const effectiveLevel = trick ? getEffectiveLevel(trick) : 1;
            const lvlStyle = LEVEL_STYLES[effectiveLevel];
            const authorHandle = video.author?.username
              ? `@${video.author.username}`
              : video.author?.display_name || video.user_id.slice(0, 8);
            const isBusy = busyId === video.id;
            const isRejecting = rejectingId === video.id;
            const selectedHits = hitsByVideo[video.id] ?? 0;

            return (
              <div
                key={video.id}
                className="bg-card border border-border rounded-2xl p-4 flex flex-col gap-3"
              >
                <div className="flex items-start justify-between gap-2 flex-wrap">
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold text-primary">
                        {authorHandle}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        · {formatDateTime(video.created_at)}
                      </span>
                    </div>
                    {trick && (
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-base font-extrabold text-foreground">
                          {trick.name}
                        </span>
                        <span className={`text-xs font-semibold ${lvlStyle.text}`}>
                          {effectiveLevel}. {getLevelName(effectiveLevel)}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          · {t.stances[trick.stance]}
                        </span>
                      </div>
                    )}
                  </div>
                  <span
                    className={`text-[0.7rem] font-bold px-2.5 py-1 rounded-full border ${
                      video.video_type === 'consistency'
                        ? 'border-[#A3FF12]/50 bg-[#A3FF12]/10 text-[#A3FF12]'
                        : 'border-primary/40 bg-primary/10 text-primary'
                    }`}
                  >
                    {video.video_type === 'consistency'
                      ? t.deckGame.adminTypeConsistency
                      : t.deckGame.adminTypeProof}
                  </span>
                </div>

                <VideoEmbedCard
                  videoUrl={video.video_url}
                  platform={video.platform}
                  startSeconds={video.start_seconds}
                  endSeconds={video.end_seconds}
                  compact
                />

                {video.video_type === 'consistency' && (
                  <div className="flex items-center gap-2 flex-wrap bg-surface2 border border-border rounded-xl p-3">
                    <span className="text-xs font-semibold text-foreground">
                      {t.deckGame.adminHitsLabel}
                    </span>
                    <div className="flex items-center gap-1 flex-wrap">
                      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() =>
                            setHitsByVideo((prev) => ({ ...prev, [video.id]: n }))
                          }
                          className={`w-7 h-7 rounded-lg text-xs font-bold border transition-all ${
                            selectedHits === n
                              ? 'bg-[#A3FF12] text-black border-[#A3FF12]'
                              : 'bg-card text-muted-foreground border-border hover:text-foreground'
                          }`}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {isRejecting ? (
                  <div className="flex flex-col gap-2 bg-surface2 border border-miss/40 rounded-xl p-3">
                    <input
                      type="text"
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      placeholder={t.deckGame.adminRejectPlaceholder}
                      maxLength={300}
                      className="w-full px-3 py-2 rounded-lg border border-border bg-card text-foreground text-xs outline-none focus:border-miss"
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setRejectingId(null);
                          setRejectReason('');
                        }}
                        className="px-3 py-1.5 rounded-lg border border-border text-xs text-muted-foreground"
                      >
                        {t.common.cancel}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleConfirmReject(video)}
                        className="px-3 py-1.5 rounded-lg bg-miss text-white text-xs font-bold disabled:opacity-50"
                      >
                        {t.deckGame.adminConfirmReject}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setRejectingId(video.id);
                        setRejectReason('');
                        setErrorMsg(null);
                      }}
                      className="px-4 py-2 rounded-lg border border-miss/50 bg-miss/10 text-miss text-xs font-bold hover:bg-miss/20 disabled:opacity-50"
                    >
                      {t.deckGame.adminReject}
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleApprove(video)}
                      className="px-4 py-2 rounded-lg bg-hit text-black text-xs font-bold hover:opacity-90 disabled:opacity-50"
                    >
                      {t.deckGame.adminApprove}
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
