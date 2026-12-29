import React, { useState } from 'react';
import { LEVEL_STYLES, type TrickItem } from '../data/tricks';
import { useCommunityLevels } from '../data/communityLevels';
import {
  addVideoComment,
  deleteVideoComment,
  reportVideoContent,
  toggleVideoLike,
  type TrickVideoItem,
  type VideoAuthorProfile,
} from '../data/trickVideos';
import { useLanguage } from '../i18n';
import { VideoEmbedCard } from './VideoEmbedCard';
import { SkaterIdentityBadge } from './SkaterIdentityBadge';
import { ReportVideoModal } from './ReportVideoModal';
import { TRICKS_DATA } from '../data/tricks';

interface TrickVideoCardProps {
  video: TrickVideoItem;
  userId: string | null;
  onOpenAuth: () => void;
  onVideoUpdated: (updated: TrickVideoItem) => void;
  trick?: TrickItem;
  onOpenTrickDetail?: (trick: TrickItem) => void;
  onOpenUserDeck?: (profile: VideoAuthorProfile) => void;
}

export const TrickVideoCard: React.FC<TrickVideoCardProps> = ({
  video,
  userId,
  onOpenAuth,
  onVideoUpdated,
  trick,
  onOpenTrickDetail,
  onOpenUserDeck,
}) => {
  const { t, formatDateTime, getLevelName } = useLanguage();
  const { getEffectiveLevel } = useCommunityLevels();
  const isLoggedIn = Boolean(userId);

  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentInput, setCommentInput] = useState('');
  const [commentBusy, setCommentBusy] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);

  const [reportingTarget, setReportingTarget] = useState<{
    type: 'video' | 'comment';
    videoId?: string;
    commentId?: string;
  } | null>(null);
  const [showVideoReportModal, setShowVideoReportModal] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportFeedback, setReportFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  const authorProfile: VideoAuthorProfile = video.author ?? {
    id: video.user_id,
    username: null,
    display_name: null,
    avatar_url: null,
    instagram_handle: null,
    is_profile_complete: false,
  };
  const resolvedTrick = trick || TRICKS_DATA.find((item) => item.id === video.trick_id);

  const handleToggleLike = async () => {
    if (!isLoggedIn) {
      onOpenAuth();
      return;
    }
    const prevLiked = video.liked_by_me;
    const optimistic: TrickVideoItem = {
      ...video,
      liked_by_me: !prevLiked,
      likes_count: Math.max(0, video.likes_count + (prevLiked ? -1 : 1)),
    };
    onVideoUpdated(optimistic);

    try {
      await toggleVideoLike(video.id, prevLiked);
    } catch {
      onVideoUpdated(video);
    }
  };

  const handleAddComment = async () => {
    if (!isLoggedIn) {
      onOpenAuth();
      return;
    }
    const text = commentInput.trim();
    if (!text) {
      setCommentError(t.proofVideos.commentEmpty);
      return;
    }

    setCommentBusy(true);
    setCommentError(null);
    try {
      const created = await addVideoComment(video.id, text);
      setCommentInput('');
      onVideoUpdated({
        ...video,
        comments: [...video.comments, created],
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setCommentError(
        msg === 'DAILY_COMMENT_LIMIT_REACHED'
          ? t.proofVideos.commentDailyLimit
          : t.proofVideos.commentError
      );
    } finally {
      setCommentBusy(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    try {
      await deleteVideoComment(commentId);
      onVideoUpdated({
        ...video,
        comments: video.comments.filter((c) => c.id !== commentId),
      });
    } catch {
      // ignore
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportingTarget) return;
    if (!isLoggedIn) {
      onOpenAuth();
      return;
    }
    try {
      await reportVideoContent({
        targetType: reportingTarget.type,
        videoId: reportingTarget.videoId,
        commentId: reportingTarget.commentId,
        reason: reportReason,
      });
      setReportFeedback({ type: 'ok', text: t.proofVideos.reportSent });
      setReportReason('');
      setTimeout(() => {
        setReportingTarget(null);
        setReportFeedback(null);
      }, 1400);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setReportFeedback({
        type: 'err',
        text:
          msg === 'DAILY_CONTENT_REPORT_LIMIT_REACHED'
            ? t.proofVideos.reportDailyLimit
            : t.proofVideos.reportError,
      });
    }
  };

  const effectiveLevel = trick ? getEffectiveLevel(trick) : null;
  const lvlStyle = effectiveLevel ? LEVEL_STYLES[effectiveLevel] : null;

  return (
    <div className="bg-surface2 border border-border rounded-xl p-3.5 flex flex-col gap-3">
      {/* Top row: Skater identity (avatar + @user + @IG) + date + report */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-wrap">
          <SkaterIdentityBadge
            username={authorProfile.username}
            displayName={authorProfile.display_name}
            avatarUrl={authorProfile.avatar_url}
            instagramHandle={authorProfile.instagram_handle}
            isProfileComplete={authorProfile.is_profile_complete}
            beatTiago={authorProfile.beat_tiago}
            size="sm"
            onClickUser={onOpenUserDeck ? () => onOpenUserDeck(authorProfile) : undefined}
          />
          <span className="text-[0.68rem] text-muted-foreground shrink-0">
            · {formatDateTime(video.created_at)}
          </span>
        </div>
        {isLoggedIn && userId !== video.user_id && (
          <button
            type="button"
            onClick={() => setShowVideoReportModal(true)}
            className="text-[0.68rem] text-muted-foreground hover:text-miss underline shrink-0"
          >
            {t.videoReports.reportButton}
          </button>
        )}
      </div>

      <ReportVideoModal
        video={showVideoReportModal ? video : null}
        trickName={resolvedTrick?.name || `Trick #${video.trick_id}`}
        trickStance={resolvedTrick?.stance || ''}
        effectiveLevel={resolvedTrick ? getEffectiveLevel(resolvedTrick) : 1}
        onClose={() => setShowVideoReportModal(false)}
      />

      {/* Optional Trick Info Header (used in Feed) */}
      {trick && effectiveLevel && lvlStyle && (
        <button
          type="button"
          onClick={() => onOpenTrickDetail?.(trick)}
          className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-border bg-card hover:border-primary transition-all text-left"
        >
          <div className="flex flex-col min-w-0 gap-0.5">
            <span className="text-sm font-bold text-foreground truncate">
              {trick.name}
            </span>
            <div className="flex items-center gap-1.5 flex-wrap text-[0.68rem]">
              <span className={`font-semibold ${lvlStyle.text}`}>
                {effectiveLevel}. {getLevelName(effectiveLevel)}
              </span>
              <span className="text-muted-foreground">
                · {t.stances[trick.stance]}
              </span>
            </div>
          </div>
          <span className="text-xs font-semibold text-primary shrink-0">→</span>
        </button>
      )}

      {/* Inline Report Form */}
      {reportingTarget && (
        <form
          onSubmit={handleSubmitReport}
          className="bg-card border border-border rounded-xl p-3 flex flex-col gap-2"
        >
          <input
            type="text"
            value={reportReason}
            onChange={(e) => setReportReason(e.target.value)}
            placeholder={t.proofVideos.reportReasonPlaceholder}
            maxLength={500}
            className="w-full px-3 py-1.5 rounded-lg border border-border bg-surface2 text-foreground text-xs outline-none focus:border-primary"
          />
          {reportFeedback && (
            <div
              className={`text-xs ${
                reportFeedback.type === 'ok' ? 'text-hit' : 'text-miss'
              }`}
            >
              {reportFeedback.text}
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setReportingTarget(null);
                setReportFeedback(null);
              }}
              className="px-3 py-1 rounded border border-border text-xs text-muted-foreground"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              className="px-3 py-1 rounded bg-primary text-black text-xs font-bold"
            >
              {t.gosOnline.send}
            </button>
          </div>
        </form>
      )}

      <VideoEmbedCard
        videoUrl={video.video_url}
        platform={video.platform}
        startSeconds={video.start_seconds}
        endSeconds={video.end_seconds}
        compact
      />

      {/* Like & Comments Bar */}
      <div className="flex items-center gap-3 flex-wrap pt-1 border-t border-border/60">
        <button
          type="button"
          onClick={handleToggleLike}
          className={`px-2.5 py-1 rounded-lg border text-xs font-semibold transition-all ${
            video.liked_by_me
              ? 'border-primary bg-primary/15 text-primary'
              : 'border-border bg-card text-muted-foreground hover:text-foreground'
          }`}
        >
          ♥ {t.proofVideos.likesCount(video.likes_count)}
        </button>

        <button
          type="button"
          onClick={() => setCommentsOpen((prev) => !prev)}
          className="px-2.5 py-1 rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground text-xs font-semibold"
        >
          💬 {t.proofVideos.commentsCount(video.comments.length)}
        </button>
      </div>

      {/* Comments Section */}
      {commentsOpen && (
        <div className="flex flex-col gap-2 pt-1">
          {video.comments.map((c) => {
            const cAuthor = c.author?.username
              ? `@${c.author.username}`
              : c.author?.display_name || t.common.skater;
            const isMine = Boolean(userId && c.user_id === userId);
            return (
              <div
                key={c.id}
                className="bg-card border border-border/70 rounded-lg px-2.5 py-2 flex items-start justify-between gap-2"
              >
                <div className="flex flex-col gap-0.5 min-w-0">
                  <div className="flex items-center gap-1.5 text-[0.68rem]">
                    <span className="font-bold text-foreground">{cAuthor}</span>
                    <span className="text-muted-foreground">
                      · {formatDateTime(c.created_at)}
                    </span>
                  </div>
                  <p className="text-xs text-foreground break-words">{c.body}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {isMine ? (
                    <button
                      type="button"
                      onClick={() => handleDeleteComment(c.id)}
                      className="text-[0.65rem] text-miss hover:underline"
                    >
                      {t.proofVideos.commentDelete}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        if (!isLoggedIn) {
                          onOpenAuth();
                          return;
                        }
                        setReportingTarget({ type: 'comment', commentId: c.id });
                        setReportFeedback(null);
                      }}
                      className="text-[0.65rem] text-muted-foreground hover:text-miss hover:underline"
                    >
                      {t.proofVideos.reportComment}
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {isLoggedIn ? (
            <div className="flex flex-col gap-1.5">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={commentInput}
                  onChange={(e) => setCommentInput(e.target.value)}
                  placeholder={t.proofVideos.commentPlaceholder}
                  maxLength={500}
                  className="flex-1 px-2.5 py-1.5 rounded-lg border border-border bg-card text-foreground text-xs outline-none focus:border-primary"
                />
                <button
                  type="button"
                  disabled={commentBusy}
                  onClick={handleAddComment}
                  className="px-3 py-1.5 rounded-lg bg-primary text-black text-xs font-bold disabled:opacity-50"
                >
                  {t.proofVideos.commentSend}
                </button>
              </div>
              {commentError && (
                <span className="text-[0.7rem] text-miss">{commentError}</span>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="text-left text-xs text-primary hover:underline"
            >
              {t.proofVideos.loginToInteract}
            </button>
          )}
        </div>
      )}
    </div>
  );
};
