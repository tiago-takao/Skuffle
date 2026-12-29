import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { TRICKS_DATA, type TrickItem } from '../data/tricks';
import {
  addVideoComment,
  deleteVideoComment,
  fetchFeedVideos,
  markTrickVideosViewed,
  type FeedCursor,
  type FeedMode,
  type TrickVideoItem,
  type UserProofVideo,
  type VideoAuthorProfile,
} from '../data/trickVideos';
import { fetchUserDeckState } from '../data/userDeck';
import { useCommunityLevels } from '../data/communityLevels';
import { getFriendshipsData } from '../social';
import { useLanguage } from '../i18n';
import { ImmersiveFeedCard } from './ImmersiveFeedCard';
import { DeckView } from './DeckView';
import { ReportVideoModal } from './ReportVideoModal';

const PAGE_SIZE = 20;
const FEED_SOUND_PREF_KEY = 'skuffle_feed_sound_enabled';
const trickById = new Map<number, TrickItem>(TRICKS_DATA.map((t) => [t.id, t]));

interface FeedScreenProps {
  onBack: () => void;
  userId: string | null;
  feedRevision: number;
  onOpenAuth: () => void;
  onOpenFriends: () => void;
  onOpenTrickDetail: (trick: TrickItem) => void;
  onRegisterBackHandler?: (fn: (() => boolean) | null) => void;
}

export const FeedScreen: React.FC<FeedScreenProps> = ({
  onBack,
  userId,
  feedRevision,
  onOpenAuth,
  onOpenFriends,
  onOpenTrickDetail,
  onRegisterBackHandler,
}) => {
  const { t, formatDateTime } = useLanguage();
  const { getEffectiveLevel } = useCommunityLevels();
  const [mode, setMode] = useState<FeedMode>('all');
  const [items, setItems] = useState<TrickVideoItem[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [friendIds, setFriendIds] = useState<string[]>([]);
  const [friendsLoaded, setFriendsLoaded] = useState(false);

  const [activeIndex, setActiveIndex] = useState<number | null>(0);
  const [windowCenter, setWindowCenter] = useState<number>(0);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem(FEED_SOUND_PREF_KEY) === '1';
    } catch {
      return false;
    }
  });
  const saveData = useMemo(() => {
    if (typeof navigator === 'undefined') return false;
    const conn = (navigator as unknown as { connection?: { saveData?: boolean } })
      .connection;
    return Boolean(conn?.saveData);
  }, []);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const slideRefs = useRef<Array<HTMLDivElement | null>>([]);
  const snapshotAtRef = useRef<string>(new Date().toISOString());
  const nextCursorRef = useRef<FeedCursor | null>(null);
  const pendingViewsRef = useRef<Set<string>>(new Set());

  const flushViewedVideos = useCallback(() => {
    if (!userId || pendingViewsRef.current.size === 0) return;
    const batch = Array.from(pendingViewsRef.current);
    pendingViewsRef.current.clear();
    markTrickVideosViewed(batch);
  }, [userId]);

  const queueViewedVideo = useCallback(
    (videoId: string) => {
      if (!userId) return;
      pendingViewsRef.current.add(videoId);
    },
    [userId]
  );

  useEffect(() => {
    if (!userId) return;
    const iv = setInterval(flushViewedVideos, 4000);
    const onVisChange = () => {
      if (document.visibilityState === 'hidden') flushViewedVideos();
    };
    document.addEventListener('visibilitychange', onVisChange);
    return () => {
      clearInterval(iv);
      document.removeEventListener('visibilitychange', onVisChange);
      flushViewedVideos();
    };
  }, [userId, flushViewedVideos]);

  // Bottom-half Comments Drawer
  const [commentsVideoId, setCommentsVideoId] = useState<string | null>(null);
  const [commentInput, setCommentInput] = useState('');
  const [commentBusy, setCommentBusy] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);

  // Report Modal
  const [reportingVideo, setReportingVideo] = useState<TrickVideoItem | null>(null);

  // Viewing a skater's deck from @username click
  const [viewingUser, setViewingUser] = useState<VideoAuthorProfile | null>(null);
  const [viewingDeckIds, setViewingDeckIds] = useState<Set<number>>(new Set());
  const [viewingProofVideos, setViewingProofVideos] = useState<Map<number, UserProofVideo>>(
    new Map()
  );
  const [viewingPercentages, setViewingPercentages] = useState<Map<number, number>>(
    new Map()
  );
  const [loadingViewingDeck, setLoadingViewingDeck] = useState(false);
  const [viewingDeckError, setViewingDeckError] = useState<string | null>(null);

  useEffect(() => {
    if (!onRegisterBackHandler) return;
    onRegisterBackHandler(() => {
      if (reportingVideo) {
        setReportingVideo(null);
        return true;
      }
      if (commentsVideoId) {
        setCommentsVideoId(null);
        return true;
      }
      if (viewingUser) {
        setViewingUser(null);
        return true;
      }
      return false;
    });
    return () => onRegisterBackHandler(null);
  }, [onRegisterBackHandler, viewingUser, commentsVideoId, reportingVideo]);

  const toggleFeedSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(FEED_SOUND_PREF_KEY, next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };

  // Load accepted friend IDs when user is logged in
  useEffect(() => {
    let active = true;
    if (!userId) {
      setFriendIds([]);
      setFriendsLoaded(true);
      return;
    }
    setFriendsLoaded(false);
    getFriendshipsData(userId)
      .then((list) => {
        if (!active) return;
        const accepted: string[] = [];
        for (const f of list) {
          if (f.status === 'accepted') {
            const otherId = f.requester_id === userId ? f.addressee_id : f.requester_id;
            accepted.push(otherId);
          }
        }
        setFriendIds(accepted);
        setFriendsLoaded(true);
      })
      .catch(() => {
        if (!active) return;
        setFriendIds([]);
        setFriendsLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [userId]);

  const loadFirstPage = useCallback(async () => {
    if (mode === 'friends' && !userId) {
      setItems([]);
      setHasMore(false);
      setLoading(false);
      setErrorMsg(null);
      return;
    }
    if (mode === 'friends' && !friendsLoaded) {
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setActiveIndex(0);
    setWindowCenter(0);
    snapshotAtRef.current = new Date().toISOString();
    nextCursorRef.current = null;
    try {
      const res = await fetchFeedVideos({
        mode,
        userId,
        friendIds,
        limit: PAGE_SIZE,
        offset: 0,
        snapshotAt: snapshotAtRef.current,
        cursor: null,
      });
      setItems(res.items);
      setHasMore(res.hasMore);
      nextCursorRef.current = res.nextCursor;
      if (containerRef.current) {
        containerRef.current.scrollTop = 0;
      }
    } catch {
      setErrorMsg(t.feed.loadError);
    } finally {
      setLoading(false);
    }
  }, [mode, userId, friendIds, friendsLoaded, t.feed.loadError]);

  useEffect(() => {
    loadFirstPage();
  }, [loadFirstPage, feedRevision]);

  const handleLoadMore = useCallback(async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const res = await fetchFeedVideos({
        mode,
        userId,
        friendIds,
        limit: PAGE_SIZE,
        offset: items.length,
        snapshotAt: snapshotAtRef.current,
        cursor: nextCursorRef.current,
      });
      setItems((prev) => {
        const seen = new Set(prev.map((x) => x.id));
        const merged = [...prev];
        for (const item of res.items) {
          if (!seen.has(item.id)) merged.push(item);
        }
        return merged;
      });
      setHasMore(res.hasMore);
      nextCursorRef.current = res.nextCursor;
    } catch {
      setErrorMsg(t.feed.loadError);
    } finally {
      setLoadingMore(false);
    }
  }, [loadingMore, hasMore, mode, userId, friendIds, items.length, t.feed.loadError]);

  // Strict single-active visibility: if neither slide is >= 60% visible during drag,
  // activeIndex becomes null so the outgoing video pauses & mutes immediately.
  useEffect(() => {
    const root = containerRef.current;
    if (!root || items.length === 0) return;

    const updateVisibility = () => {
      const h = root.clientHeight;
      if (h <= 0) return;
      const top = root.scrollTop;
      const nearest = Math.round(top / h);
      if (nearest < 0 || nearest >= items.length) {
        setActiveIndex(null);
        return;
      }
      const ratio = 1 - Math.abs(top - nearest * h) / h;
      if (ratio >= 0.6) {
        setActiveIndex(nearest);
        setWindowCenter(nearest);
      } else {
        setActiveIndex(null);
      }
    };

    updateVisibility();

    let rafId = 0;
    const onScroll = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(updateVisibility);
    };

    root.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      root.removeEventListener('scroll', onScroll);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [items.length]);

  // Auto-load next page when approaching the end
  useEffect(() => {
    if (
      hasMore &&
      !loadingMore &&
      items.length > 0 &&
      windowCenter >= items.length - 3
    ) {
      handleLoadMore();
    }
  }, [windowCenter, items.length, hasMore, loadingMore, handleLoadMore]);

  const handleOpenUserDeck = async (profile: VideoAuthorProfile) => {
    setViewingUser(profile);
    setViewingDeckIds(new Set());
    setViewingProofVideos(new Map());
    setViewingDeckError(null);
    setLoadingViewingDeck(true);
    try {
      const state = await fetchUserDeckState(profile.id);
      setViewingDeckIds(state.landedIds);
      setViewingProofVideos(state.bestApprovedVideos);
      setViewingPercentages(state.trickPercentages);
    } catch {
      setViewingDeckError(t.deck.loadingDeck);
    } finally {
      setLoadingViewingDeck(false);
    }
  };

  const viewingTitle = useMemo(() => {
    if (!viewingUser) return '';
    return t.friends.deckTitle(
      viewingUser.username || viewingUser.display_name || t.common.skater
    );
  }, [viewingUser, t]);

  if (viewingUser) {
    return (
      <DeckView
        title={viewingTitle}
        subtitle={viewingUser.display_name || undefined}
        landedIds={viewingDeckIds}
        proofVideos={viewingProofVideos}
        trickPercentages={viewingPercentages}
        loading={loadingViewingDeck}
        errorMsg={viewingDeckError}
        readOnly
        onOpenTrickDetail={onOpenTrickDetail}
        onBack={() => setViewingUser(null)}
      />
    );
  }

  const commentsVideo = commentsVideoId
    ? items.find((x) => x.id === commentsVideoId) ?? null
    : null;

  const handleSendComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentsVideo) return;
    if (!userId) {
      onOpenAuth();
      return;
    }
    const clean = commentInput.trim();
    if (!clean) {
      setCommentError(t.proofVideos.commentEmpty);
      return;
    }
    setCommentBusy(true);
    setCommentError(null);
    try {
      const created = await addVideoComment(commentsVideo.id, clean);
      setCommentInput('');
      setItems((prev) =>
        prev.map((item) =>
          item.id === commentsVideo.id
            ? { ...item, comments: [...item.comments, created] }
            : item
        )
      );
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

  const handleDeleteComment = async (videoId: string, commentId: string) => {
    try {
      await deleteVideoComment(commentId);
      setItems((prev) =>
        prev.map((item) =>
          item.id === videoId
            ? { ...item, comments: item.comments.filter((c) => c.id !== commentId) }
            : item
        )
      );
    } catch {
      // ignore
    }
  };

  const reportingTrick = reportingVideo ? trickById.get(reportingVideo.trick_id) : undefined;

  return (
    <div className="relative w-full h-[calc(100dvh-64px-env(safe-area-inset-bottom))] bg-black overflow-hidden">
      {/* Discrete Floating Top Bar: Back + Todos/Amigos */}
      <div className="pointer-events-none absolute top-3 inset-x-0 z-40 px-3 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="pointer-events-auto px-3 py-1.5 rounded-full bg-black/55 backdrop-blur-sm border border-white/20 text-white text-xs font-bold hover:border-primary"
        >
          ← {t.common.back}
        </button>

        <div className="pointer-events-auto flex items-center gap-1 p-1 rounded-full bg-black/55 backdrop-blur-sm border border-white/20">
          <button
            type="button"
            onClick={() => setMode('all')}
            className={`px-3.5 py-1 rounded-full text-xs font-bold transition-all ${
              mode === 'all' ? 'bg-primary text-black' : 'text-white/80 hover:text-white'
            }`}
          >
            {t.feed.tabAll}
          </button>
          <button
            type="button"
            onClick={() => setMode('friends')}
            className={`px-3.5 py-1 rounded-full text-xs font-bold transition-all ${
              mode === 'friends' ? 'bg-primary text-black' : 'text-white/80 hover:text-white'
            }`}
          >
            {t.feed.tabFriends}
          </button>
        </div>

        <div className="w-[60px]" />
      </div>

      {/* Content */}
      {errorMsg && items.length === 0 ? (
        <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center gap-3">
          <p className="text-sm text-miss">{errorMsg}</p>
          <button
            type="button"
            onClick={loadFirstPage}
            className="px-4 py-2 rounded-xl bg-card border border-border text-foreground text-xs font-bold"
          >
            {t.feed.retry}
          </button>
        </div>
      ) : mode === 'friends' && !userId ? (
        <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center gap-3">
          <span className="text-3xl">👥</span>
          <h3 className="text-base font-bold text-white">
            {t.feed.emptyFriendsLoggedOutTitle}
          </h3>
          <p className="text-xs text-white/70 max-w-md">
            {t.feed.emptyFriendsLoggedOutDesc}
          </p>
          <button
            type="button"
            onClick={onOpenAuth}
            className="px-5 py-2.5 rounded-xl bg-primary text-black text-xs font-bold"
          >
            {t.common.signInOrRegister}
          </button>
        </div>
      ) : loading ? (
        <div className="w-full h-full flex items-center justify-center text-sm text-white/75">
          {t.feed.loading}
        </div>
      ) : items.length === 0 ? (
        <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center gap-3">
          <span className="text-3xl">🎬</span>
          <h3 className="text-base font-bold text-white">
            {mode === 'all'
              ? t.feed.emptyAllTitle
              : friendIds.length === 0
                ? t.feed.emptyFriendsNoFriendsTitle
                : t.feed.emptyFriendsNoVideosTitle}
          </h3>
          <p className="text-xs text-white/70 max-w-md">
            {mode === 'all'
              ? t.feed.emptyAllDesc
              : friendIds.length === 0
                ? t.feed.emptyFriendsNoFriendsDesc
                : t.feed.emptyFriendsNoVideosDesc}
          </p>
          {mode === 'friends' && friendIds.length === 0 && (
            <button
              type="button"
              onClick={onOpenFriends}
              className="px-5 py-2.5 rounded-xl bg-primary text-black text-xs font-bold"
            >
              {t.feed.addFriendsButton}
            </button>
          )}
        </div>
      ) : (
        <div
          ref={containerRef}
          className="w-full h-full overflow-y-scroll snap-y snap-mandatory"
        >
          {items.map((v, idx) => (
            <div
              key={v.id}
              data-index={idx}
              ref={(el) => {
                slideRefs.current[idx] = el;
              }}
              className="w-full h-full snap-start snap-always"
            >
              <ImmersiveFeedCard
                video={v}
                trick={trickById.get(v.trick_id)}
                userId={userId}
                isActive={idx === activeIndex}
                shouldMountPlayer={Math.abs(idx - windowCenter) <= 1}
                soundEnabled={soundEnabled}
                saveData={saveData}
                onToggleSound={toggleFeedSound}
                onOpenAuth={onOpenAuth}
                onVideoUpdated={(updated) =>
                  setItems((prev) =>
                    prev.map((item) => (item.id === updated.id ? updated : item))
                  )
                }
                onOpenTrickDetail={onOpenTrickDetail}
                onOpenUserDeck={handleOpenUserDeck}
                onOpenComments={(vid) => {
                  setCommentsVideoId(vid.id);
                  setCommentError(null);
                }}
                onOpenReport={(vid) => setReportingVideo(vid)}
                onViewed={queueViewedVideo}
              />
            </div>
          ))}
        </div>
      )}

      {/* Bottom-half Comments Drawer (does not stop video playback behind it) */}
      {commentsVideo && (
        <div
          onClick={() => setCommentsVideoId(null)}
          className="fixed inset-0 z-[110] bg-black/45 flex items-end justify-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[520px] h-[52dvh] bg-card border-t border-x border-border rounded-t-2xl p-4 flex flex-col gap-3 animate-modal-in"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-extrabold text-foreground">
                {t.immersiveFeed.commentsTitle(commentsVideo.comments.length)}
              </span>
              <button
                type="button"
                onClick={() => setCommentsVideoId(null)}
                className="px-2.5 py-1 rounded-lg border border-border text-xs text-muted-foreground hover:text-foreground"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto flex flex-col gap-2 pr-1">
              {commentsVideo.comments.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-8">
                  {t.proofVideos.commentsCount(0)}
                </p>
              ) : (
                commentsVideo.comments.map((c) => {
                  const handle = c.author?.username
                    ? `@${c.author.username}`
                    : c.author?.display_name || t.common.skater;
                  return (
                    <div
                      key={c.id}
                      className="bg-surface2 border border-border rounded-xl px-3 py-2 flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-[0.68rem] font-bold text-primary">
                          {handle}{' '}
                          <span className="text-muted-foreground font-normal">
                            · {formatDateTime(c.created_at)}
                          </span>
                        </div>
                        <p className="text-xs text-foreground mt-0.5 break-words whitespace-pre-wrap">
                          {c.body}
                        </p>
                      </div>
                      {userId && c.user_id === userId && (
                        <button
                          type="button"
                          onClick={() => handleDeleteComment(commentsVideo.id, c.id)}
                          className="text-[0.68rem] text-muted-foreground hover:text-miss shrink-0"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {commentError && (
              <p className="text-xs text-miss font-semibold">{commentError}</p>
            )}

            <form onSubmit={handleSendComment} className="flex gap-2 pt-1">
              <input
                type="text"
                value={commentInput}
                onChange={(e) => setCommentInput(e.target.value)}
                maxLength={500}
                placeholder={t.proofVideos.commentPlaceholder}
                className="flex-1 px-3 py-2 rounded-xl border border-border bg-surface2 text-foreground text-xs outline-none focus:border-primary"
              />
              <button
                type="submit"
                disabled={commentBusy || !commentInput.trim()}
                className="px-4 py-2 rounded-xl bg-primary text-black text-xs font-extrabold disabled:opacity-40 shrink-0"
              >
                {t.proofVideos.commentSend}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Report Video Modal */}
      <ReportVideoModal
        video={reportingVideo}
        trickName={reportingTrick?.name || (reportingVideo ? `Trick #${reportingVideo.trick_id}` : '')}
        trickStance={reportingTrick?.stance || ''}
        effectiveLevel={reportingTrick ? getEffectiveLevel(reportingTrick) : 1}
        onClose={() => setReportingVideo(null)}
        onReported={({ videoId, autoSuspended }) => {
          if (autoSuspended) {
            setItems((prev) => prev.filter((item) => item.id !== videoId));
          }
        }}
      />
    </div>
  );
};
