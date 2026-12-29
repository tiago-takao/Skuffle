import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../supabase';
import type { TrickItem, TrickLevel } from './tricks';
import {
  deleteMyTrickVideo,
  fetchIsAdmin,
  fetchUserAllVideos,
  isVideoCounting,
  submitTrickVideo,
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
  consistencyVideos: Map<number, UserProofVideo>;
  bestApprovedVideos: Map<number, UserProofVideo>;
  trickPercentages: Map<number, number>;
}

export async function fetchUserDeckState(userId: string): Promise<UserDeckSnapshot> {
  const [tricksRes, allVideos] = await Promise.all([
    supabase
      .from('user_tricks')
      .select('trick_id, landed, proof_status, effective_pct')
      .eq('user_id', userId)
      .eq('landed', true),
    fetchUserAllVideos(userId),
  ]);

  if (tricksRes.error) throw tricksRes.error;

  const proofVideos = new Map<number, UserProofVideo>();
  const consistencyVideos = new Map<number, UserProofVideo>();
  const bestApprovedVideos = new Map<number, UserProofVideo>();
  const bestApprovedPct = new Map<number, number>();
  const anyVideoTricks = new Set<number>();

  for (const v of allVideos) {
    anyVideoTricks.add(v.trick_id);
    if (v.video_type === 'proof' && !proofVideos.has(v.trick_id)) {
      proofVideos.set(v.trick_id, v);
    }
    if (v.video_type === 'consistency' && !consistencyVideos.has(v.trick_id)) {
      consistencyVideos.set(v.trick_id, v);
    }
    if (isVideoCounting(v.status)) {
      const pct =
        v.video_type === 'consistency'
          ? Math.max(10, (v.consistency_hits ?? 0) * 10)
          : 10;
      const curBest = bestApprovedPct.get(v.trick_id) ?? 0;
      if (!bestApprovedVideos.has(v.trick_id) || pct > curBest) {
        bestApprovedVideos.set(v.trick_id, v);
        bestApprovedPct.set(v.trick_id, pct);
      }
    }
  }

  const landedIds = new Set<number>();
  const trickPercentages = new Map<number, number>();
  for (const [trickId, pct] of bestApprovedPct.entries()) {
    landedIds.add(trickId);
    trickPercentages.set(trickId, pct);
  }

  const unverifiedIds = new Set<number>();
  for (const row of (tricksRes.data as Array<{
    trick_id: number;
    proof_status: string | null;
    effective_pct?: number;
  }>) || []) {
    if (landedIds.has(row.trick_id)) {
      if (typeof row.effective_pct === 'number' && row.effective_pct >= 10) {
        trickPercentages.set(
          row.trick_id,
          Math.max(trickPercentages.get(row.trick_id) ?? 10, row.effective_pct)
        );
      }
    } else if (!anyVideoTricks.has(row.trick_id)) {
      unverifiedIds.add(row.trick_id);
    }
  }

  return {
    landedIds,
    unverifiedIds,
    proofVideos,
    consistencyVideos,
    bestApprovedVideos,
    trickPercentages,
  };
}

export async function fetchUserLandedTricks(userId: string): Promise<Set<number>> {
  const state = await fetchUserDeckState(userId);
  return state.landedIds;
}

export function useUserDeck() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [landedIds, setLandedIds] = useState<Set<number>>(new Set());
  const [unverifiedIds, setUnverifiedIds] = useState<Set<number>>(new Set());
  const [proofVideos, setProofVideos] = useState<Map<number, UserProofVideo>>(new Map());
  const [consistencyVideos, setConsistencyVideos] = useState<Map<number, UserProofVideo>>(
    new Map()
  );
  const [bestApprovedVideos, setBestApprovedVideos] = useState<Map<number, UserProofVideo>>(
    new Map()
  );
  const [trickPercentages, setTrickPercentages] = useState<Map<number, number>>(new Map());
  const [loading, setLoading] = useState(true);
  const [busyTrickId, setBusyTrickId] = useState<number | null>(null);
  const [deckError, setDeckError] = useState<string | null>(null);

  const resetDeckState = useCallback(() => {
    setIsAdmin(false);
    setLandedIds(new Set());
    setUnverifiedIds(new Set());
    setProofVideos(new Map());
    setConsistencyVideos(new Map());
    setBestApprovedVideos(new Map());
    setTrickPercentages(new Map());
  }, []);

  const loadDeck = useCallback(
    async (uid: string) => {
      setLoading(true);
      setDeckError(null);
      try {
        const [state, adminFlag] = await Promise.all([
          fetchUserDeckState(uid),
          fetchIsAdmin(uid),
        ]);
        setIsAdmin(adminFlag);
        setLandedIds(state.landedIds);
        setUnverifiedIds(state.unverifiedIds);
        setProofVideos(state.proofVideos);
        setConsistencyVideos(state.consistencyVideos);
        setBestApprovedVideos(state.bestApprovedVideos);
        setTrickPercentages(state.trickPercentages);
      } catch (err) {
        setDeckError(formatSupabaseError(err));
        resetDeckState();
      } finally {
        setLoading(false);
      }
    },
    [resetDeckState]
  );

  useEffect(() => {
    let mounted = true;

    supabase.auth
      .getSession()
      .then(({ data }: { data: { session: { user: AuthUser | null } | null } }) => {
        if (!mounted) return;
        const u = data.session?.user ?? null;
        setUser(u);
        setAuthReady(true);
        if (u) {
          loadDeck(u.id);
          // Validação em segundo plano com o servidor sem travar a abertura
          supabase.auth
            .getUser()
            .then(({ data: userData, error: userErr }: { data: { user: AuthUser | null }; error: unknown }) => {
              if (!mounted) return;
              if (userErr || !userData.user) {
                setUser(null);
                resetDeckState();
                setLoading(false);
              }
            })
            .catch(() => {});
        } else {
          resetDeckState();
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!mounted) return;
        setDeckError(formatSupabaseError(err));
        setAuthReady(true);
        setLoading(false);
      });

    const { data: subscription } = supabase.auth.onAuthStateChange(
      (_event: string, session: { user: AuthUser | null } | null) => {
        if (!mounted) return;
        const u = session?.user ?? null;
        setUser(u);
        setAuthReady(true);
        if (u) {
          loadDeck(u.id);
        } else {
          resetDeckState();
          setDeckError(null);
          setLoading(false);
        }
      }
    );

    return () => {
      mounted = false;
      subscription.subscription.unsubscribe();
    };
  }, [loadDeck, resetDeckState]);

  const isLanded = useCallback(
    (trickId: number): boolean => landedIds.has(trickId),
    [landedIds]
  );

  const saveProofVideo = useCallback(
    async (
      trick: TrickItem,
      effectiveLevel: TrickLevel,
      rawUrl: string,
      startSeconds?: number | null,
      endSeconds?: number | null
    ): Promise<UserProofVideo> => {
      if (!user) throw new Error('AUTH_REQUIRED');
      setBusyTrickId(trick.id);
      setDeckError(null);
      try {
        const saved = await submitTrickVideo({
          trick,
          effectiveLevel,
          rawUrl,
          videoType: 'proof',
          startSeconds,
          endSeconds,
        });
        await loadDeck(user.id);
        return saved;
      } finally {
        setBusyTrickId(null);
      }
    },
    [user, loadDeck]
  );

  const saveConsistencyVideo = useCallback(
    async (
      trick: TrickItem,
      effectiveLevel: TrickLevel,
      rawUrl: string,
      startSeconds?: number | null,
      endSeconds?: number | null
    ): Promise<UserProofVideo> => {
      if (!user) throw new Error('AUTH_REQUIRED');
      setBusyTrickId(trick.id);
      setDeckError(null);
      try {
        const saved = await submitTrickVideo({
          trick,
          effectiveLevel,
          rawUrl,
          videoType: 'consistency',
          startSeconds,
          endSeconds,
        });
        await loadDeck(user.id);
        return saved;
      } finally {
        setBusyTrickId(null);
      }
    },
    [user, loadDeck]
  );

  const removeProofVideo = useCallback(
    async (trickId: number): Promise<void> => {
      if (!user) throw new Error('AUTH_REQUIRED');
      setBusyTrickId(trickId);
      setDeckError(null);
      try {
        await deleteMyTrickVideo(trickId, 'proof');
        await loadDeck(user.id);
      } catch (err) {
        setDeckError(formatSupabaseError(err));
        throw err;
      } finally {
        setBusyTrickId(null);
      }
    },
    [user, loadDeck]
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
      setUnverifiedIds((prev) => {
        const next = new Set(prev);
        for (const id of trickIds) {
          if (!landedIds.has(id)) next.add(id);
        }
        return next;
      });
    },
    [user, landedIds]
  );

  return {
    user,
    authReady,
    isAdmin,
    landedIds,
    unverifiedIds,
    proofVideos,
    consistencyVideos,
    bestApprovedVideos,
    trickPercentages,
    loading,
    busyTrickId,
    deckError,
    clearDeckError: () => setDeckError(null),
    isLanded,
    toggleTrick,
    saveProofVideo,
    saveConsistencyVideo,
    removeProofVideo,
    markTricksLanded,
    refreshDeck,
  };
}
