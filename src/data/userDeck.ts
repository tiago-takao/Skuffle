import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../supabase';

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

export async function fetchUserLandedTricks(userId: string): Promise<Set<number>> {
  const { data, error } = await supabase
    .from('user_tricks')
    .select('trick_id')
    .eq('user_id', userId)
    .eq('landed', true);

  if (error) throw error;
  const ids = new Set<number>();
  for (const row of (data as { trick_id: number }[]) || []) {
    ids.add(row.trick_id);
  }
  return ids;
}

export function useUserDeck() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [landedIds, setLandedIds] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(true);
  const [busyTrickId, setBusyTrickId] = useState<number | null>(null);
  const [deckError, setDeckError] = useState<string | null>(null);

  const loadDeck = useCallback(async (uid: string) => {
    setLoading(true);
    setDeckError(null);
    try {
      const ids = await fetchUserLandedTricks(uid);
      setLandedIds(ids);
    } catch (err) {
      setDeckError(formatSupabaseError(err));
      setLandedIds(new Set());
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

  const toggleTrick = useCallback(
    async (trickId: number) => {
      if (!user) return;
      const currentlyLanded = landedIds.has(trickId);
      setBusyTrickId(trickId);
      setDeckError(null);

      // Optimistic update
      setLandedIds((prev) => {
        const next = new Set(prev);
        if (currentlyLanded) next.delete(trickId);
        else next.add(trickId);
        return next;
      });

      try {
        if (currentlyLanded) {
          const { error } = await supabase
            .from('user_tricks')
            .delete()
            .eq('user_id', user.id)
            .eq('trick_id', trickId);
          if (error) throw error;
        } else {
          const { error } = await supabase
            .from('user_tricks')
            .upsert(
              { user_id: user.id, trick_id: trickId, landed: true },
              { onConflict: 'user_id,trick_id' }
            );
          if (error) throw error;
        }
      } catch (err) {
        // Revert optimistic update on failure
        setLandedIds((prev) => {
          const next = new Set(prev);
          if (currentlyLanded) next.add(trickId);
          else next.delete(trickId);
          return next;
        });
        setDeckError(formatSupabaseError(err));
      } finally {
        setBusyTrickId(null);
      }
    },
    [user, landedIds]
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
      setLandedIds((prev) => {
        const next = new Set(prev);
        for (const id of trickIds) next.add(id);
        return next;
      });
    },
    [user]
  );

  return {
    user,
    landedIds,
    loading,
    busyTrickId,
    deckError,
    clearDeckError: () => setDeckError(null),
    isLanded,
    toggleTrick,
    markTricksLanded,
    refreshDeck,
  };
}
