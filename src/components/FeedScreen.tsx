import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { TRICKS_DATA, type TrickItem } from '../data/tricks';
import {
  fetchFeedVideos,
  type FeedMode,
  type TrickVideoItem,
  type UserProofVideo,
  type VideoAuthorProfile,
} from '../data/trickVideos';
import { fetchUserDeckState } from '../data/userDeck';
import { getFriendshipsData } from '../social';
import { useLanguage } from '../i18n';
import { TrickVideoCard } from './TrickVideoCard';
import { DeckView } from './DeckView';

const PAGE_SIZE = 20;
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
  const { t } = useLanguage();
  const [mode, setMode] = useState<FeedMode>('all');
  const [items, setItems] = useState<TrickVideoItem[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [friendIds, setFriendIds] = useState<string[]>([]);
  const [friendsLoaded, setFriendsLoaded] = useState(false);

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
      if (viewingUser) {
        setViewingUser(null);
        return true;
      }
      return false;
    });
    return () => onRegisterBackHandler(null);
  }, [onRegisterBackHandler, viewingUser]);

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
    try {
      const res = await fetchFeedVideos({
        mode,
        userId,
        friendIds,
        limit: PAGE_SIZE,
        offset: 0,
      });
      setItems(res.items);
      setHasMore(res.hasMore);
    } catch {
      setErrorMsg(t.feed.loadError);
    } finally {
      setLoading(false);
    }
  }, [mode, userId, friendIds, friendsLoaded, t.feed.loadError]);

  useEffect(() => {
    loadFirstPage();
  }, [loadFirstPage, feedRevision]);

  const handleLoadMore = async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const res = await fetchFeedVideos({
        mode,
        userId,
        friendIds,
        limit: PAGE_SIZE,
        offset: items.length,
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
    } catch {
      setErrorMsg(t.feed.loadError);
    } finally {
      setLoadingMore(false);
    }
  };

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
    return t.friends.deckTitle(viewingUser.username || viewingUser.display_name || t.common.skater);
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

  return (
    <div className="w-full flex flex-col items-center p-6">
      <div className="w-full max-w-[700px] flex items-center justify-between mb-5">
        <button
          onClick={onBack}
          className="px-3.5 py-2 rounded-lg border border-border bg-card text-muted-foreground text-sm hover:border-primary hover:text-primary transition-all"
        >
          ← {t.common.back}
        </button>
        <h2 className="text-xl font-extrabold text-foreground">{t.feed.title}</h2>
        <div className="w-[72px]" />
      </div>

      {/* Tabs: Todos | Amigos */}
      <div className="w-full max-w-[700px] grid grid-cols-2 gap-2 p-1 bg-card border border-border rounded-xl mb-5">
        <button
          type="button"
          onClick={() => setMode('all')}
          className={`py-2 rounded-lg text-sm font-bold transition-all ${
            mode === 'all'
              ? 'bg-primary text-black'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          {t.feed.tabAll}
        </button>
        <button
          type="button"
          onClick={() => setMode('friends')}
          className={`py-2 rounded-lg text-sm font-bold transition-all ${
            mode === 'friends'
              ? 'bg-primary text-black'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          {t.feed.tabFriends}
        </button>
      </div>

      <div className="w-full max-w-[700px] flex flex-col gap-4">
        {errorMsg && (
          <div className="p-4 rounded-xl border border-miss/40 bg-miss/10 text-miss text-sm flex items-center justify-between gap-3">
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={loadFirstPage}
              className="px-3 py-1.5 rounded-lg bg-card border border-border text-foreground text-xs font-bold hover:border-primary"
            >
              {t.feed.retry}
            </button>
          </div>
        )}

        {mode === 'friends' && !userId ? (
          <div className="bg-card border border-border rounded-2xl p-8 text-center flex flex-col items-center gap-3">
            <span className="text-3xl">👥</span>
            <h3 className="text-base font-bold text-foreground">
              {t.feed.emptyFriendsLoggedOutTitle}
            </h3>
            <p className="text-xs text-muted-foreground max-w-md">
              {t.feed.emptyFriendsLoggedOutDesc}
            </p>
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-5 py-2.5 rounded-xl bg-primary text-black text-xs font-bold hover:opacity-90"
            >
              {t.common.signInOrRegister}
            </button>
          </div>
        ) : loading ? (
          <p className="text-center text-muted-foreground text-sm py-10">
            {t.feed.loading}
          </p>
        ) : items.length === 0 ? (
          <div className="bg-card border border-border rounded-2xl p-8 text-center flex flex-col items-center gap-3">
            <span className="text-3xl">🎬</span>
            <h3 className="text-base font-bold text-foreground">
              {mode === 'all'
                ? t.feed.emptyAllTitle
                : friendIds.length === 0
                ? t.feed.emptyFriendsNoFriendsTitle
                : t.feed.emptyFriendsNoVideosTitle}
            </h3>
            <p className="text-xs text-muted-foreground max-w-md">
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
                className="px-5 py-2.5 rounded-xl bg-primary text-black text-xs font-bold hover:opacity-90"
              >
                {t.feed.addFriendsButton}
              </button>
            )}
          </div>
        ) : (
          <>
            {items.map((v) => {
              const trick = trickById.get(v.trick_id);
              return (
                <TrickVideoCard
                  key={v.id}
                  video={v}
                  userId={userId}
                  onOpenAuth={onOpenAuth}
                  trick={trick}
                  onOpenTrickDetail={onOpenTrickDetail}
                  onOpenUserDeck={handleOpenUserDeck}
                  onVideoUpdated={(updated) =>
                    setItems((prev) =>
                      prev.map((item) => (item.id === updated.id ? updated : item))
                    )
                  }
                />
              );
            })}

            {hasMore && (
              <button
                type="button"
                disabled={loadingMore}
                onClick={handleLoadMore}
                className="w-full py-3 rounded-xl border border-border bg-card text-foreground text-sm font-bold hover:border-primary hover:text-primary transition-all disabled:opacity-50"
              >
                {loadingMore ? t.feed.loadingMore : t.feed.loadMore}
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
};
