import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { supabase } from '../supabase';
import {
  LEVELS,
  TRICKS_DATA,
  type TrickItem,
  type TrickLevel,
} from './tricks';

export interface LevelOverrideInfo {
  trickId: number;
  originalLevel: TrickLevel;
  effectiveLevel: TrickLevel;
  winningVotes: number;
}

type VoteCountMap = Record<TrickLevel, number>;

const emptyVoteCounts = (): VoteCountMap => ({
  1: 0,
  2: 0,
  3: 0,
  4: 0,
  5: 0,
  6: 0,
  7: 0,
  8: 0,
  9: 0,
  10: 0,
});

interface CommunityLevelsContextValue {
  overrides: Map<number, LevelOverrideInfo>;
  effectiveLevelMap: Map<number, TrickLevel>;
  tricksByEffectiveLevel: Record<TrickLevel, TrickItem[]>;
  getEffectiveLevel: (trick: TrickItem) => TrickLevel;
  getOverrideInfo: (trick: TrickItem) => {
    isCommunitySet: boolean;
    effectiveLevel: TrickLevel;
    winningVotes: number;
  };
  getVoteCounts: (trickId: number) => VoteCountMap;
  getUserVote: (trickId: number) => TrickLevel | null;
  castVote: (trickId: number, votedLevel: TrickLevel) => Promise<void>;
  refreshCommunityLevels: () => Promise<void>;
}

const CommunityLevelsContext = createContext<CommunityLevelsContextValue | null>(null);

export const CommunityLevelsProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [overrides, setOverrides] = useState<Map<number, LevelOverrideInfo>>(() => new Map());
  const [voteCountsByTrick, setVoteCountsByTrick] = useState<Map<number, VoteCountMap>>(
    () => new Map()
  );
  const [userVotes, setUserVotes] = useState<Map<number, TrickLevel>>(() => new Map());
  const [userId, setUserId] = useState<string | null>(null);

  const loadPublicCommunityData = useCallback(async () => {
    const [overridesRes, countsRes] = await Promise.all([
      supabase
        .from('trick_level_overrides')
        .select('trick_id, original_level, effective_level, winning_votes'),
      supabase
        .from('trick_level_vote_counts')
        .select('trick_id, voted_level, vote_count'),
    ]);

    if (!overridesRes.error && overridesRes.data) {
      const nextOverrides = new Map<number, LevelOverrideInfo>();
      for (const row of overridesRes.data as Array<{
        trick_id: number;
        original_level: number;
        effective_level: number;
        winning_votes: number;
      }>) {
        nextOverrides.set(row.trick_id, {
          trickId: row.trick_id,
          originalLevel: row.original_level as TrickLevel,
          effectiveLevel: row.effective_level as TrickLevel,
          winningVotes: row.winning_votes,
        });
      }
      setOverrides(nextOverrides);
    }

    if (!countsRes.error && countsRes.data) {
      const nextCounts = new Map<number, VoteCountMap>();
      for (const row of countsRes.data as Array<{
        trick_id: number;
        voted_level: number;
        vote_count: number;
      }>) {
        let map = nextCounts.get(row.trick_id);
        if (!map) {
          map = emptyVoteCounts();
          nextCounts.set(row.trick_id, map);
        }
        const lvl = row.voted_level as TrickLevel;
        if (lvl >= 1 && lvl <= 10) {
          map[lvl] = row.vote_count;
        }
      }
      setVoteCountsByTrick(nextCounts);
    }
  }, []);

  const loadUserVotes = useCallback(async (uid: string | null) => {
    if (!uid) {
      setUserVotes(new Map());
      return;
    }
    const { data, error } = await supabase
      .from('trick_level_votes')
      .select('trick_id, voted_level')
      .eq('user_id', uid);

    if (!error && data) {
      const next = new Map<number, TrickLevel>();
      for (const row of data as Array<{ trick_id: number; voted_level: number }>) {
        next.set(row.trick_id, row.voted_level as TrickLevel);
      }
      setUserVotes(next);
    }
  }, []);

  useEffect(() => {
    loadPublicCommunityData().catch(() => {});

    supabase.auth.getUser().then((res: { data: { user: { id: string } | null } }) => {
      const uid = res.data.user?.id ?? null;
      setUserId(uid);
      loadUserVotes(uid).catch(() => {});
    });

    const { data: authSub } = supabase.auth.onAuthStateChange(
      (_event: string, session: { user?: { id: string } | null } | null) => {
        const uid = session?.user?.id ?? null;
        setUserId(uid);
        loadUserVotes(uid).catch(() => {});
      }
    );

    return () => {
      authSub.subscription.unsubscribe();
    };
  }, [loadPublicCommunityData, loadUserVotes]);

  const effectiveLevelMap = useMemo(() => {
    const map = new Map<number, TrickLevel>();
    for (const [trickId, info] of overrides.entries()) {
      map.set(trickId, info.effectiveLevel);
    }
    return map;
  }, [overrides]);

  const getEffectiveLevel = useCallback(
    (trick: TrickItem): TrickLevel => {
      return effectiveLevelMap.get(trick.id) ?? trick.level;
    },
    [effectiveLevelMap]
  );

  const getOverrideInfo = useCallback(
    (trick: TrickItem) => {
      const info = overrides.get(trick.id);
      if (info && info.effectiveLevel !== trick.level) {
        return {
          isCommunitySet: true,
          effectiveLevel: info.effectiveLevel,
          winningVotes: info.winningVotes,
        };
      }
      return {
        isCommunitySet: false,
        effectiveLevel: trick.level,
        winningVotes: 0,
      };
    },
    [overrides]
  );

  const getVoteCounts = useCallback(
    (trickId: number): VoteCountMap => {
      return voteCountsByTrick.get(trickId) ?? emptyVoteCounts();
    },
    [voteCountsByTrick]
  );

  const getUserVote = useCallback(
    (trickId: number): TrickLevel | null => {
      return userVotes.get(trickId) ?? null;
    },
    [userVotes]
  );

  const tricksByEffectiveLevel = useMemo(() => {
    const grouped: Record<TrickLevel, TrickItem[]> = {
      1: [],
      2: [],
      3: [],
      4: [],
      5: [],
      6: [],
      7: [],
      8: [],
      9: [],
      10: [],
    };
    for (const trick of TRICKS_DATA) {
      const lvl = effectiveLevelMap.get(trick.id) ?? trick.level;
      if (LEVELS.includes(lvl)) {
        grouped[lvl].push(trick);
      }
    }
    return grouped;
  }, [effectiveLevelMap]);

  const castVote = useCallback(
    async (trickId: number, votedLevel: TrickLevel) => {
      let currentUid = userId;
      if (!currentUid) {
        const { data } = await supabase.auth.getUser();
        currentUid = data.user?.id ?? null;
      }
      if (!currentUid) {
        throw new Error('AUTH_REQUIRED');
      }

      const { error } = await supabase
        .from('trick_level_votes')
        .upsert(
          {
            trick_id: trickId,
            user_id: currentUid,
            voted_level: votedLevel,
          },
          { onConflict: 'trick_id,user_id' }
        );

      if (error) {
        throw error;
      }

      setUserVotes((prev) => {
        const next = new Map(prev);
        next.set(trickId, votedLevel);
        return next;
      });

      const [overrideRes, countsRes] = await Promise.all([
        supabase
          .from('trick_level_overrides')
          .select('trick_id, original_level, effective_level, winning_votes')
          .eq('trick_id', trickId)
          .maybeSingle(),
        supabase
          .from('trick_level_vote_counts')
          .select('voted_level, vote_count')
          .eq('trick_id', trickId),
      ]);

      if (!overrideRes.error) {
        setOverrides((prev) => {
          const next = new Map(prev);
          if (overrideRes.data) {
            const row = overrideRes.data as {
              trick_id: number;
              original_level: number;
              effective_level: number;
              winning_votes: number;
            };
            next.set(trickId, {
              trickId: row.trick_id,
              originalLevel: row.original_level as TrickLevel,
              effectiveLevel: row.effective_level as TrickLevel,
              winningVotes: row.winning_votes,
            });
          } else {
            next.delete(trickId);
          }
          return next;
        });
      }

      if (!countsRes.error && countsRes.data) {
        const map = emptyVoteCounts();
        for (const row of countsRes.data as Array<{
          voted_level: number;
          vote_count: number;
        }>) {
          const lvl = row.voted_level as TrickLevel;
          if (lvl >= 1 && lvl <= 10) {
            map[lvl] = row.vote_count;
          }
        }
        setVoteCountsByTrick((prev) => {
          const next = new Map(prev);
          next.set(trickId, map);
          return next;
        });
      }
    },
    [userId]
  );

  const value = useMemo<CommunityLevelsContextValue>(
    () => ({
      overrides,
      effectiveLevelMap,
      tricksByEffectiveLevel,
      getEffectiveLevel,
      getOverrideInfo,
      getVoteCounts,
      getUserVote,
      castVote,
      refreshCommunityLevels: loadPublicCommunityData,
    }),
    [
      overrides,
      effectiveLevelMap,
      tricksByEffectiveLevel,
      getEffectiveLevel,
      getOverrideInfo,
      getVoteCounts,
      getUserVote,
      castVote,
      loadPublicCommunityData,
    ]
  );

  return (
    <CommunityLevelsContext.Provider value={value}>
      {children}
    </CommunityLevelsContext.Provider>
  );
};

export function useCommunityLevels(): CommunityLevelsContextValue {
  const ctx = useContext(CommunityLevelsContext);
  if (!ctx) {
    throw new Error('useCommunityLevels must be used within CommunityLevelsProvider');
  }
  return ctx;
}
