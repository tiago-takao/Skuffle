import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../supabase';
import {
  deleteMyTrickVideo,
  fetchUserProofVideos,
  upsertMyTrickVideo,
  type UserProofVideo,
} from './trickVideos';

export interface AuthUser {
  id: string;
  email?: string;
}

const formatSupabaseError = (err: unknown): string => {
  if (err && typeof err === 'object' && 'message' in err) {
    return String((err as { message: unknown }).message);
  }
  return 'Erro ao sincronizar Meu Deck com o Supabase.';
};

export interface UserDeckSnapshot {
  landedIds: Set<number>;
  unverifiedIds: Set<number>;
  proofVideos: Map<number, UserProofVideo>;
}

export async function fetchUserDeckState(userId: string): Promise<UserDeckSnapshot> {
  const [tricksRes, videosMap] = await Promise.all([
    supabase
      .from('user_tricks')
      .select('trick_id')
      .eq('user_id', userId)
      .eq('landed', true),
    fetchUserProofVideos(userId),
  ]);

  if (tricksRes.error) throw tricksRes.error;

  const landedIds = new Set<number>();
  for (const trickId of videosMap.keys()) {
    landedIds.add(trickId);
  }

  const unverifiedIds = new Set<number>();
  for (const row of (tricksRes.data as { trick_id: number }[]) || []) {
    if (!videosMap.has(row.trick_id)) {
      unverifiedIds.add(row.trick_id);
    }
  }

  return { landedIds, unverifiedIds, proofVideos: videosMap };
}

export async function fetchUserLandedTricks(userId: string): Promise<Set<number>> {
  const state = await fetchUserDeckState(userId);
  return state.landedIds;
}

export function useUserDeck() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [landedIds, setLandedIds] = useState<Set<number>>(new Set());
  const [unverifiedIds, setUnverifiedIds] = useState<Set<number>>(new Set());
  const [proofVideos, setProofVideos] = useState<Map<number, UserProofVideo>>(new Map());
  const [loading, setLoading] = useState(true);
  const [busyTrickId, setBusyTrickId] = useState<number | null>(null);
  const [deckError, setDeckError] = useState<string | null>(null);

  const loadDeck = useCallback(async (uid: string) => {
    setLoading(true);
    setDeckError(null);
    try {
      const state = await fetchUserDeckState(uid);
      setLandedIds(state.landedIds);
      setUnverifiedIds(state.unverifiedIds);
      setProofVideos(state.proofVideos);
    } catch (err) {
      setDeckError(formatSupabaseError(err));
      setLandedIds(new Set());
      setUnverifiedIds(new Set());
      setProofVideos(new Map());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    supabase.auth
      .getUser()
      .then(({ data }: { data: { user: AuthUser | null } }) => {
        if (!mounted) return;
        const u = data.user ?? null;
        setUser(u);
        if (u) {
          loadDeck(u.id);
        } else {
          setLandedIds(new Set());
          setUnverifiedIds(new Set());
          setProofVideos(new Map());
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!mounted) return;
        setDeckError(formatSupabaseError(err));
        setLoading(false);
      });

    const { data: subscription } = supabase.auth.onAuthStateChange(
      (_event: string, session: { user: AuthUser | null } | null) => {
        if (!mounted) return;
        const u = session?.user ?? null;
        setUser(u);
        if (u) {
          loadDeck(u.id);
        } else {
          setLandedIds(new Set());
          setUnverifiedIds(new Set());
          setProofVideos(new Map());
          setDeckError(null);
          setLoading(false);
        }
      }
    );

    return () => {
      mounted = false;
      subscription.subscription.unsubscribe();
    };
  }, [loadDeck]);

  const isLanded = useCallback(
    (trickId: number): boolean => landedIds.has(trickId),
    [landedIds]
  );

  const saveProofVideo = useCallback(
    async (trickId: number, rawUrl: string): Promise<UserProofVideo> => {
      if (!user) throw new Error('AUTH_REQUIRED');
      setBusyTrickId(trickId);
      setDeckError(null);
      try {
        const saved = await upsertMyTrickVideo(trickId, rawUrl);
        setProofVideos((prev) => {
          const next = new Map(prev);
          next.set(trickId, saved);
          return next;
        });
        setLandedIds((prev) => {
          const next = new Set(prev);
          next.add(trickId);
          return next;
        });
        setUnverifiedIds((prev) => {
          if (!prev.has(trickId)) return prev;
          const next = new Set(prev);
          next.delete(trickId);
          return next;
        });
        return saved;
      } finally {
        setBusyTrickId(null);
      }
    },
    [user]
  );

  const removeProofVideo = useCallback(
    async (trickId: number): Promise<void> => {
      if (!user) throw new Error('AUTH_REQUIRED');
      setBusyTrickId(trickId);
      setDeckError(null);
      try {
        await deleteMyTrickVideo(trickId);
        setProofVideos((prev) => {
          const next = new Map(prev);
          next.delete(trickId);
          return next;
        });
        setLandedIds((prev) => {
          const next = new Set(prev);
          next.delete(trickId);
          return next;
        });
        setUnverifiedIds((prev) => {
          if (!prev.has(trickId)) return prev;
          const next = new Set(prev);
          next.delete(trickId);
          return next;
        });
      } catch (err) {
        setDeckError(formatSupabaseError(err));
        throw err;
      } finally {
        setBusyTrickId(null);
      }
    },
    [user]
  );

  const toggleTrick = useCallback(
    async (trickId: number): Promise<'NEEDS_PROOF' | 'REMOVED'> => {
      if (!user) return 'NEEDS_PROOF';
      if (!proofVideos.has(trickId)) {
        return 'NEEDS_PROOF';
      }
      await removeProofVideo(trickId);
      return 'REMOVED';
    },
    [user, proofVideos, removeProofVideo]
  );

  const refreshDeck = useCallback(() => {
    if (user) return loadDeck(user.id);
    return Promise.resolve();
  }, [user, loadDeck]);

  const markTricksLanded = useCallback(
    async (trickIds: number[]) => {
      if (!user || trickIds.length === 0) return;
      setDeckError(null);
      const rows = trickIds.map((trick_id) => ({
        user_id: user.id,
        trick_id,
        landed: true,
      }));
      const { error } = await supabase
        .from('user_tricks')
        .upsert(rows, { onConflict: 'user_id,trick_id' });
      if (error) {
        setDeckError(formatSupabaseError(error));
        throw error;
      }
      // Tricks without proof video go to unverifiedIds and do NOT count as landed until a link is added.
      setUnverifiedIds((prev) => {
        const next = new Set(prev);
        for (const id of trickIds) {
          if (!proofVideos.has(id)) next.add(id);
        }
        return next;
      });
    },
    [user, proofVideos]
  );

  return {
    user,
    landedIds,
    unverifiedIds,
    proofVideos,
    loading,
    busyTrickId,
    deckError,
    clearDeckError: () => setDeckError(null),
    isLanded,
    toggleTrick,
    saveProofVideo,
    removeProofVideo,
    markTricksLanded,
    refreshDeck,
  };
}
