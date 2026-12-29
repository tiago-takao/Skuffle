import React, { useCallback, useEffect, useState } from 'react';
import { LEVEL_STYLES, TRICKS_DATA, type TrickItem } from '../data/tricks';
import { useCommunityLevels } from '../data/communityLevels';
import {
  fetchAdminDeckMatchReports,
  resolveDeckMatchReport,
  type AdminDeckMatchReportItem,
} from '../data/deckMatchReports';
import {
  fetchAdminModerationQueue,
  resolveReportedVideo,
  reviewTrickVideo,
  type AdminModerationQueueData,
  type TrickVideoItem,
  type TrickVideoWithReports,
} from '../data/trickVideos';
import { useLanguage } from '../i18n';
import { VideoEmbedCard } from './VideoEmbedCard';
import { SkaterIdentityBadge } from './SkaterIdentityBadge';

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

  const [queue, setQueue] = useState<AdminModerationQueueData>({
    reported: [],
    pendingConsistency: [],
    otherPending: [],
  });
  const [matchReports, setMatchReports] = useState<AdminDeckMatchReportItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [hitsByVideo, setHitsByVideo] = useState<Record<string, number>>({});
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [removeReason, setRemoveReason] = useState('');
  const [removeIsFraud, setRemoveIsFraud] = useState(true);

  const totalCount = (q: AdminModerationQueueData, mrCount: number) =>
    q.reported.length + q.pendingConsistency.length + q.otherPending.length + mrCount;

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [data, mr] = await Promise.all([
        fetchAdminModerationQueue(),
        fetchAdminDeckMatchReports().catch(() => [] as AdminDeckMatchReportItem[]),
      ]);
      setQueue(data);
      setMatchReports(mr);
      onPendingCountChange(totalCount(data, mr.length));
    } catch {
      setErrorMsg(t.deckGame.adminReviewError);
    } finally {
      setLoading(false);
    }
  }, [onPendingCountChange, t.deckGame.adminReviewError]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const removeFromQueueState = (videoId: string) => {
    setQueue((prev) => {
      const next: AdminModerationQueueData = {
        reported: prev.reported.filter((x) => x.id !== videoId),
        pendingConsistency: prev.pendingConsistency.filter((x) => x.id !== videoId),
        otherPending: prev.otherPending.filter((x) => x.id !== videoId),
      };
      onPendingCountChange(totalCount(next, matchReports.length));
      return next;
    });
  };

  const handleResolveMatchReport = async (
    report: AdminDeckMatchReportItem,
    action: 'void' | 'dismiss'
  ) => {
    setBusyId(report.id);
    setErrorMsg(null);
    try {
      await resolveDeckMatchReport(report.id, action);
      setMatchReports((prev) => {
        const next = prev.filter((x) => x.id !== report.id);
        onPendingCountChange(totalCount(queue, next.length));
        return next;
      });
    } catch {
      setErrorMsg(t.deckGame.adminReviewError);
    } finally {
      setBusyId(null);
    }
  };

  const handleKeepReported = async (video: TrickVideoWithReports) => {
    setBusyId(video.id);
    setErrorMsg(null);
    try {
      await resolveReportedVideo({ videoId: video.id, action: 'keep' });
      removeFromQueueState(video.id);
    } catch {
      setErrorMsg(t.deckGame.adminReviewError);
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmRemoveReported = async (video: TrickVideoWithReports) => {
    const clean = removeReason.trim();
    if (!clean) {
      setErrorMsg(t.deckGame.adminRejectReasonRequired);
      return;
    }
    setBusyId(video.id);
    setErrorMsg(null);
    try {
      await resolveReportedVideo({
        videoId: video.id,
        action: 'remove',
        reason: clean,
        isFraud: removeIsFraud,
      });
      setRemovingId(null);
      setRemoveReason('');
      setRemoveIsFraud(true);
      removeFromQueueState(video.id);
    } catch {
      setErrorMsg(t.deckGame.adminReviewError);
    } finally {
      setBusyId(null);
    }
  };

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
      removeFromQueueState(video.id);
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
      removeFromQueueState(video.id);
    } catch {
      setErrorMsg(t.deckGame.adminReviewError);
    } finally {
      setBusyId(null);
    }
  };

  const renderPendingCard = (video: TrickVideoItem) => {
    const trick = trickById.get(video.trick_id);
    const effectiveLevel = trick ? getEffectiveLevel(trick) : 1;
    const lvlStyle = LEVEL_STYLES[effectiveLevel];
    const isBusy = busyId === video.id;
    const isRejecting = rejectingId === video.id;
    const selectedHits = hitsByVideo[video.id] ?? 0;

    return (
      <div
        key={video.id}
        className="bg-card border border-border rounded-2xl p-4 flex flex-col gap-3"
      >
        <div className="flex items-start justify-between gap-2 flex-wrap">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <SkaterIdentityBadge
                username={video.author?.username}
                displayName={video.author?.display_name}
                avatarUrl={video.author?.avatar_url}
                instagramHandle={video.author?.instagram_handle}
                isProfileComplete={video.author?.is_profile_complete}
                size="sm"
              />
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
  };

  const renderReportedCard = (video: TrickVideoWithReports) => {
    const trick = trickById.get(video.trick_id);
    const effectiveLevel = trick ? getEffectiveLevel(trick) : 1;
    const lvlStyle = LEVEL_STYLES[effectiveLevel];
    const isBusy = busyId === video.id;
    const isRemoving = removingId === video.id;
    const isSuspended = video.status === 'suspended';

    return (
      <div
        key={video.id}
        className={`bg-card border rounded-2xl p-4 flex flex-col gap-3 ${
          isSuspended ? 'border-miss/60' : 'border-amber-400/50'
        }`}
      >
        <div className="flex items-start justify-between gap-2 flex-wrap">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <SkaterIdentityBadge
                username={video.author?.username}
                displayName={video.author?.display_name}
                avatarUrl={video.author?.avatar_url}
                instagramHandle={video.author?.instagram_handle}
                isProfileComplete={video.author?.is_profile_complete}
                size="sm"
              />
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
            className={`text-[0.7rem] font-extrabold px-2.5 py-1 rounded-full border ${
              isSuspended
                ? 'border-miss/50 bg-miss/15 text-miss'
                : 'border-amber-400/50 bg-amber-400/15 text-amber-300'
            }`}
          >
            {isSuspended
              ? t.videoReports.adminSuspendedTag
              : t.videoReports.adminReportedTag(video.reports.length)}
          </span>
        </div>

        <VideoEmbedCard
          videoUrl={video.video_url}
          platform={video.platform}
          startSeconds={video.start_seconds}
          endSeconds={video.end_seconds}
          compact
        />

        {video.reports.length > 0 && (
          <div className="bg-surface2 border border-border rounded-xl p-3 flex flex-col gap-1.5">
            <span className="text-[0.7rem] font-bold uppercase tracking-wider text-muted-foreground">
              {t.videoReports.adminReportsListTitle}
            </span>
            {video.reports.map((rep) => (
              <div key={rep.id} className="text-xs text-foreground flex flex-col gap-0.5">
                <div>
                  <span className="font-bold text-primary">
                    {rep.reporter?.username
                      ? `@${rep.reporter.username}`
                      : rep.reporter?.display_name || rep.reporter_id.slice(0, 8)}
                  </span>
                  {': '}
                  <span>{rep.reason}</span>
                </div>
                {rep.details && (
                  <span className="text-[0.7rem] text-muted-foreground pl-2">
                    {rep.details}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}

        {isRemoving ? (
          <div className="flex flex-col gap-2.5 bg-surface2 border border-miss/40 rounded-xl p-3">
            <input
              type="text"
              value={removeReason}
              onChange={(e) => setRemoveReason(e.target.value)}
              placeholder={t.videoReports.adminRemoveReasonPlaceholder}
              maxLength={300}
              className="w-full px-3 py-2 rounded-lg border border-border bg-card text-foreground text-xs outline-none focus:border-miss"
            />
            <label className="flex items-center gap-2 text-xs text-foreground cursor-pointer">
              <input
                type="checkbox"
                checked={removeIsFraud}
                onChange={(e) => setRemoveIsFraud(e.target.checked)}
                className="accent-miss"
              />
              <span>{t.videoReports.adminMarkFraudLabel}</span>
            </label>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  setRemovingId(null);
                  setRemoveReason('');
                }}
                className="px-3 py-1.5 rounded-lg border border-border text-xs text-muted-foreground"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleConfirmRemoveReported(video)}
                className="px-3 py-1.5 rounded-lg bg-miss text-white text-xs font-bold disabled:opacity-50"
              >
                {t.videoReports.adminConfirmRemoveButton}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => {
                setRemovingId(video.id);
                setRemoveReason('');
                setRemoveIsFraud(true);
                setErrorMsg(null);
              }}
              className="px-4 py-2 rounded-lg border border-miss/50 bg-miss/10 text-miss text-xs font-bold hover:bg-miss/20 disabled:opacity-50"
            >
              {t.videoReports.adminRemoveButton}
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => handleKeepReported(video)}
              className="px-4 py-2 rounded-lg bg-hit text-black text-xs font-bold hover:opacity-90 disabled:opacity-50"
            >
              {t.videoReports.adminKeepButton}
            </button>
          </div>
        )}
      </div>
    );
  };

  const renderMatchReportCard = (report: AdminDeckMatchReportItem) => {
    const trick = trickById.get(report.trick_id);
    const isBusy = busyId === report.id;
    const reasonLabel =
      report.reason_code === 'wrong_trick'
        ? t.deckMatchReports.reasonWrongTrick
        : report.reason_code === 'wrong_person'
        ? t.deckMatchReports.reasonWrongPerson
        : t.deckMatchReports.reasonOther;
    const reporterName =
      report.reporter_profile?.display_name ||
      (report.reporter_profile?.username
        ? `@${report.reporter_profile.username}`
        : report.reporter_id.slice(0, 6));

    return (
      <div
        key={report.id}
        className="bg-card border border-amber-400/50 rounded-2xl p-4 flex flex-col gap-3"
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-xs font-extrabold text-amber-300">
            {t.deckMatchReports.adminTurnTrick(
              report.turn_number ?? 0,
              trick?.name || `#${report.trick_id}`
            )}
          </span>
          <span className="text-[0.7rem] text-muted-foreground">
            {formatDateTime(report.created_at)}
          </span>
        </div>

        {report.game && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 bg-surface2 border border-border rounded-xl p-2.5">
            <div className="flex flex-col gap-1">
              <SkaterIdentityBadge
                username={report.host_profile?.username}
                displayName={report.host_profile?.display_name}
                avatarUrl={report.host_profile?.avatar_url}
                instagramHandle={report.host_profile?.instagram_handle}
                isProfileComplete={report.host_profile?.is_profile_complete}
                size="sm"
              />
              {report.game.host_points_before != null &&
                report.game.host_points_after != null && (
                  <span className="text-[0.68rem] text-muted-foreground">
                    {report.game.host_points_before} → {report.game.host_points_after} pts
                  </span>
                )}
            </div>
            <div className="flex flex-col gap-1">
              <SkaterIdentityBadge
                username={report.guest_profile?.username}
                displayName={report.guest_profile?.display_name}
                avatarUrl={report.guest_profile?.avatar_url}
                instagramHandle={report.guest_profile?.instagram_handle}
                isProfileComplete={report.guest_profile?.is_profile_complete}
                size="sm"
              />
              {report.game.guest_points_before != null &&
                report.game.guest_points_after != null && (
                  <span className="text-[0.68rem] text-muted-foreground">
                    {report.game.guest_points_before} → {report.game.guest_points_after} pts
                  </span>
                )}
            </div>
            <div className="sm:col-span-2 text-xs font-bold text-foreground">
              {t.deckMatchReports.adminMatchScore(
                report.game.host_letters,
                report.game.guest_letters
              )}
            </div>
          </div>
        )}

        <VideoEmbedCard
          videoUrl={report.video_url}
          platform={report.video_platform}
          startSeconds={report.video_start_seconds}
          endSeconds={report.video_end_seconds}
          compact
        />

        <div className="bg-surface2 border border-border rounded-xl p-3 flex flex-col gap-1 text-xs">
          <span className="font-semibold text-foreground">
            🚩 {t.deckMatchReports.adminReportedBy(reporterName)}
          </span>
          <span className="text-muted-foreground">
            <strong className="text-foreground">
              {t.deckMatchReports.adminReasonLabel}
            </strong>{' '}
            {reasonLabel}
            {report.details ? ` — "${report.details}"` : ''}
          </span>
          <span className="text-[0.68rem] text-muted-foreground">
            {t.deckMatchReports.adminConfirmVoidHint}
          </span>
        </div>

        <div className="flex items-center justify-end gap-2 flex-wrap">
          <button
            type="button"
            disabled={isBusy}
            onClick={() => handleResolveMatchReport(report, 'dismiss')}
            className="px-4 py-2 rounded-lg border border-border bg-surface2 text-foreground text-xs font-bold hover:border-primary disabled:opacity-50"
          >
            {t.deckMatchReports.adminDismissButton}
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => handleResolveMatchReport(report, 'void')}
            className="px-4 py-2 rounded-lg bg-miss text-white text-xs font-bold hover:opacity-90 disabled:opacity-50"
          >
            {t.deckMatchReports.adminVoidMatchButton}
          </button>
        </div>
      </div>
    );
  };

  const hasAny = totalCount(queue, matchReports.length) > 0;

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

      <div className="w-full max-w-[760px] flex flex-col gap-6">
        {errorMsg && (
          <div className="p-3.5 rounded-xl border border-miss/40 bg-miss/10 text-miss text-sm">
            {errorMsg}
          </div>
        )}

        {loading ? (
          <p className="text-center text-muted-foreground text-sm py-10">
            {t.deckGame.adminLoading}
          </p>
        ) : !hasAny ? (
          <div className="bg-card border border-border rounded-2xl p-8 text-center text-sm text-muted-foreground">
            ✓ {t.deckGame.adminEmpty}
          </div>
        ) : (
          <>
            {matchReports.length > 0 && (
              <div className="flex flex-col gap-3">
                <h3 className="text-xs font-bold uppercase tracking-[0.08em] text-amber-300">
                  {t.deckMatchReports.adminSectionTitle(matchReports.length)}
                </h3>
                {matchReports.map(renderMatchReportCard)}
              </div>
            )}

            {queue.reported.length > 0 && (
              <div className="flex flex-col gap-3">
                <h3 className="text-xs font-bold uppercase tracking-[0.08em] text-miss">
                  {t.videoReports.adminSectionReports(queue.reported.length)}
                </h3>
                {queue.reported.map(renderReportedCard)}
              </div>
            )}

            {queue.pendingConsistency.length > 0 && (
              <div className="flex flex-col gap-3">
                <h3 className="text-xs font-bold uppercase tracking-[0.08em] text-[#A3FF12]">
                  {t.videoReports.adminSectionConsistency(
                    queue.pendingConsistency.length
                  )}
                </h3>
                {queue.pendingConsistency.map(renderPendingCard)}
              </div>
            )}

            {queue.otherPending.length > 0 && (
              <div className="flex flex-col gap-3">
                <h3 className="text-xs font-bold uppercase tracking-[0.08em] text-primary">
                  {t.videoReports.adminSectionOther(queue.otherPending.length)}
                </h3>
                {queue.otherPending.map(renderPendingCard)}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
