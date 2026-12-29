import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../supabase';
import { LEVEL_STYLES, TRICKS_DATA, type TrickItem } from '../data/tricks';
import { useCommunityLevels } from '../data/communityLevels';
import {
  cancelDeckGameInvite,
  claimDeckGameTimeout,
  copyDeckGameTrick,
  createDeckGameInvite,
  fetchDeckGameById,
  fetchDeckGameLeaderboard,
  fetchDeckGameMessages,
  fetchDeckGameTurns,
  fetchFriendsApprovedTrickCounts,
  finishDeckGamePresentation,
  forfeitDeckGame,
  listMyDeckGames,
  playDeckGameRps,
  pullDeckGameTrick,
  respondDeckGameInvite,
  sendDeckGameMessage,
  type DeckGameMessageRecord,
  type DeckGameRatingRecord,
  type DeckGameRecord,
  type DeckGameTurnRecord,
  type RpsChoice,
} from '../data/deckGame';
import { fetchUserTrickBestVideo, type UserProofVideo } from '../data/trickVideos';
import { getFriendshipsData, type ProfileItem } from '../social';
import { getOrCreateGameInvite, type GameInviteRow } from '../data/gameInvites';
import { useLanguage } from '../i18n';
import { InviteShareBox } from './InviteShareBox';
import { SkaterIdentityBadge } from './SkaterIdentityBadge';
import { SoundToggleButton } from './SoundToggleButton';
import { RpsBattleAnimation } from './RpsBattleAnimation';
import { TurnBanner } from './TurnBanner';
import { RollRevealModal } from './RollRevealModal';
import { HitTrickVideoOverlay } from './HitTrickVideoOverlay';
import { MiracleDefenseOverlay } from './MiracleDefenseOverlay';
import { GameResultCard } from './GameResultCard';
import { GameChatDrawer } from './GameChatDrawer';
import { ChallengeTiagoCard } from './ChallengeTiagoCard';
import {
  fetchWeeklyConsistencyRanking,
  fetchWeeklyTricksRanking,
  type WeeklyConsistencyRankRow,
  type WeeklyTricksRankRow,
} from '../data/campaign';
import {
  UNPROVEN_DEFENSE_CHANCE_BY_LEVEL,
  WEEKLY_CONSISTENCY_MIN_TRICKS,
} from '../config/campaignConfig';
import {
  canReportMatchWithinWindow,
  fetchMyDeckMatchReports,
  type DeckMatchReportRecord,
} from '../data/deckMatchReports';
import {
  DeckMatchReportModal,
  type DeckMatchReportTarget,
} from './DeckMatchReportModal';
import {
  playChatMessage,
  playLetterReceived,
  unlockGameAudio,
} from '../utils/gameSounds';

const SKATE = ['S', 'K', 'A', 'T', 'E'] as const;
const trickById = new Map<number, TrickItem>(TRICKS_DATA.map((t) => [t.id, t]));

const playerLabel = (
  profile?: ProfileItem,
  fallbackId?: string,
  defaultSkater = 'Skater'
): string => {
  if (profile?.username) return `@${profile.username}`;
  if (profile?.display_name) return profile.display_name;
  return fallbackId ? fallbackId.slice(0, 8) : defaultSkater;
};

const formatCountdown = (
  deadlineIso: string | null,
  nowMs: number
): { label: string; expired: boolean } => {
  if (!deadlineIso) return { label: '02:00', expired: false };
  const diff = Math.max(0, Math.floor((new Date(deadlineIso).getTime() - nowMs) / 1000));
  const mins = Math.floor(diff / 60);
  const secs = diff % 60;
  return {
    label: `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`,
    expired: diff <= 0,
  };
};

interface DeckGameScreenProps {
  onBack: () => void;
  userId: string | null;
  landedIds: Set<number>;
  trickPercentages: Map<number, number>;
  initialGameId?: string | null;
  isProfileComplete?: boolean;
  onOpenCompleteProfile?: () => void;
  onOpenAuth: () => void;
  onGoToDeck: () => void;
  onRegisterBackHandler?: (fn: (() => boolean) | null) => void;
  embedded?: boolean;
  controlledTab?: 'battles' | 'ranking' | 'history';
  onInMatchChange?: (inMatch: boolean) => void;
}

export const DeckGameScreen: React.FC<DeckGameScreenProps> = ({
  onBack,
  userId,
  landedIds,
  trickPercentages,
  initialGameId = null,
  isProfileComplete = true,
  onOpenCompleteProfile,
  onOpenAuth,
  onGoToDeck,
  onRegisterBackHandler,
  embedded = false,
  controlledTab,
  onInMatchChange,
}) => {
  const { t, formatDateTime, getLevelName } = useLanguage();
  const { getEffectiveLevel } = useCommunityLevels();

  const [tab, setTab] = useState<'battles' | 'ranking' | 'history'>(
    controlledTab || 'battles'
  );
  useEffect(() => {
    if (controlledTab) setTab(controlledTab);
  }, [controlledTab]);

  const [games, setGames] = useState<DeckGameRecord[]>([]);
  const [friends, setFriends] = useState<ProfileItem[]>([]);
  const [friendDeckCounts, setFriendDeckCounts] = useState<Map<string, number>>(new Map());
  const [leaderboard, setLeaderboard] = useState<DeckGameRatingRecord[]>([]);
  const [rankingSubTab, setRankingSubTab] = useState<
    'overall' | 'weekly-tricks' | 'weekly-consistency'
  >('overall');
  const [weekOffset, setWeekOffset] = useState<0 | -1>(0);
  const [weeklyTricksRank, setWeeklyTricksRank] = useState<WeeklyTricksRankRow[]>([]);
  const [weeklyConsistencyRank, setWeeklyConsistencyRank] = useState<
    WeeklyConsistencyRankRow[]
  >([]);
  const [loadingWeekly, setLoadingWeekly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const [selectedGameId, setSelectedGameId] = useState<string | null>(initialGameId || null);
  const [activeGame, setActiveGame] = useState<DeckGameRecord | null>(null);
  const inMatch = Boolean(selectedGameId && activeGame);
  useEffect(() => {
    onInMatchChange?.(inMatch);
  }, [inMatch, onInMatchChange]);
  const [turns, setTurns] = useState<DeckGameTurnRecord[]>([]);
  const [actionBusy, setActionBusy] = useState(false);
  const [rollingBanner, setRollingBanner] = useState<string | null>(null);
  const [deckSearch, setDeckSearch] = useState('');
  const [showForfeitConfirm, setShowForfeitConfirm] = useState(false);
  const [expandedHistoryTurns, setExpandedHistoryTurns] = useState<
    Record<string, DeckGameTurnRecord[]>
  >({});
  const [inviteLinksByGame, setInviteLinksByGame] = useState<Record<string, GameInviteRow>>({});
  const [openShareGameId, setOpenShareGameId] = useState<string | null>(null);

  const [messages, setMessages] = useState<DeckGameMessageRecord[]>([]);
  const [chatOpen, setChatOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const chatOpenRef = useRef(false);
  chatOpenRef.current = chatOpen;

  const [rpsAnim, setRpsAnim] = useState<{
    myChoice: RpsChoice;
    oppChoice: RpsChoice;
    outcome: 'win' | 'lose' | 'tie';
  } | null>(null);
  const [turnBanner, setTurnBanner] = useState<{
    message: string;
    isMyTurn: boolean;
  } | null>(null);
  const [rollAnim, setRollAnim] = useState<{
    title: string;
    trickName: string;
    chancePct: number;
    targetRoll: number;
    hit: boolean;
    skaterId: string;
    skaterName: string;
    trickId: number;
    turnId: string;
    turnNumber: number;
    withoutProof?: boolean;
    level?: number;
  } | null>(null);
  const [hitVideoOverlay, setHitVideoOverlay] = useState<{
    skaterId: string;
    skaterName: string;
    trickId: number;
    trickName: string;
    turnId: string;
    turnNumber: number;
    video: UserProofVideo | null;
  } | null>(null);
  const [myMatchReports, setMyMatchReports] = useState<DeckMatchReportRecord[]>([]);
  const [reportTarget, setReportTarget] = useState<DeckMatchReportTarget | null>(null);
  const [reportToast, setReportToast] = useState<string | null>(null);
  const [miracleOverlay, setMiracleOverlay] = useState<{
    skaterName: string;
    trickName: string;
    level: number;
    chancePct: number;
  } | null>(null);
  const [hostShake, setHostShake] = useState(false);
  const [guestShake, setGuestShake] = useState(false);
  const [hostPopIdx, setHostPopIdx] = useState<number | null>(null);
  const [guestPopIdx, setGuestPopIdx] = useState<number | null>(null);
  const [revealedLettersOverride, setRevealedLettersOverride] = useState<{
    host: number;
    guest: number;
  } | null>(null);
  const pendingLetterRef = useRef<{
    hostLetters: number | null;
    guestLetters: number | null;
  } | null>(null);

  const prevSnapshotRef = useRef<{
    gameId: string;
    status: string;
    rpsRound: number;
    turnKey: string;
    hostLetters: number;
    guestLetters: number;
    turnsSig: string;
  } | null>(null);
  const prefetchedVideoRef = useRef<{
    key: string;
    promise: Promise<UserProofVideo | null>;
  } | null>(null);
  const prevPresentationUntilRef = useRef<string | null>(null);

  useEffect(() => {
    if (!rollAnim || !rollAnim.hit || rollAnim.withoutProof) {
      prefetchedVideoRef.current = null;
      return;
    }
    const key = `${rollAnim.skaterId}:${rollAnim.trickId}`;
    if (prefetchedVideoRef.current?.key === key) return;
    prefetchedVideoRef.current = {
      key,
      promise: fetchUserTrickBestVideo(rollAnim.skaterId, rollAnim.trickId).catch(
        () => null
      ),
    };
  }, [rollAnim]);

  useEffect(() => {
    const curr = activeGame?.presentation_until ?? null;
    const prev = prevPresentationUntilRef.current;
    prevPresentationUntilRef.current = curr;
    if (prev !== null && curr === null && activeGame?.status === 'active') {
      setHitVideoOverlay(null);
      setMiracleOverlay(null);
    }
  }, [activeGame?.status, activeGame?.presentation_until]);

  useEffect(() => {
    if (initialGameId) {
      setSelectedGameId(initialGameId);
    }
  }, [initialGameId]);

  useEffect(() => {
    if (!activeGame || activeGame.status !== 'waiting' || activeGame.host_id !== userId) return;
    if (inviteLinksByGame[activeGame.id]) return;
    let cancelled = false;
    getOrCreateGameInvite('deck_battle', activeGame.id)
      .then((inv) => {
        if (!cancelled) {
          setInviteLinksByGame((prev) => ({ ...prev, [activeGame.id]: inv }));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeGame, userId, inviteLinksByGame]);

  useEffect(() => {
    const iv = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(iv);
  }, []);

  useEffect(() => {
    if (!onRegisterBackHandler) return;
    onRegisterBackHandler(() => {
      if (showForfeitConfirm) {
        setShowForfeitConfirm(false);
        return true;
      }
      if (selectedGameId) {
        setSelectedGameId(null);
        setActiveGame(null);
        setTurns([]);
        return true;
      }
      return false;
    });
    return () => onRegisterBackHandler(null);
  }, [onRegisterBackHandler, selectedGameId, showForfeitConfirm]);

  const loadLobby = useCallback(async () => {
    if (!userId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const [gList, fList, lb, mrList] = await Promise.all([
        listMyDeckGames(userId),
        getFriendshipsData(userId),
        fetchDeckGameLeaderboard(),
        fetchMyDeckMatchReports(userId),
      ]);
      setGames(gList);
      setLeaderboard(lb);
      setMyMatchReports(mrList);
      const accepted: ProfileItem[] = [];
      for (const f of fList) {
        if (f.status === 'accepted' && f.profile) {
          accepted.push(f.profile);
        }
      }
      setFriends(accepted);
      if (accepted.length > 0) {
        const countsMap = await fetchFriendsApprovedTrickCounts(accepted.map((x) => x.id));
        setFriendDeckCounts(countsMap);
      } else {
        setFriendDeckCounts(new Map());
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t.deckBattle.loading);
    } finally {
      setLoading(false);
    }
  }, [userId, t.deckBattle.loading]);

  useEffect(() => {
    loadLobby();
  }, [loadLobby]);

  useEffect(() => {
    if (tab !== 'ranking' || rankingSubTab === 'overall') return;
    let active = true;
    setLoadingWeekly(true);
    if (rankingSubTab === 'weekly-tricks') {
      fetchWeeklyTricksRanking(weekOffset)
        .then((rows) => {
          if (active) setWeeklyTricksRank(rows);
        })
        .catch(() => {})
        .finally(() => {
          if (active) setLoadingWeekly(false);
        });
    } else {
      fetchWeeklyConsistencyRanking(weekOffset)
        .then((rows) => {
          if (active) setWeeklyConsistencyRank(rows);
        })
        .catch(() => {})
        .finally(() => {
          if (active) setLoadingWeekly(false);
        });
    }
    return () => {
      active = false;
    };
  }, [tab, rankingSubTab, weekOffset]);

  // Realtime for lobby
  useEffect(() => {
    if (!userId) return;
    const ch = supabase
      .channel(`deck-games-lobby-${userId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'deck_games' },
        () => {
          loadLobby();
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [userId, loadLobby]);

  const refreshSelectedGame = useCallback(async (gameId: string) => {
    const [g, tList, mList] = await Promise.all([
      fetchDeckGameById(gameId),
      fetchDeckGameTurns(gameId),
      fetchDeckGameMessages(gameId),
    ]);
    if (g) setActiveGame(g);
    setTurns(tList);
    setMessages(mList);
  }, []);

  // Realtime for active battle + chat
  useEffect(() => {
    if (!selectedGameId) {
      prevSnapshotRef.current = null;
      setMessages([]);
      setUnreadCount(0);
      return;
    }
    refreshSelectedGame(selectedGameId).catch(() => {});

    const ch = supabase
      .channel(`deck-game-${selectedGameId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'deck_games',
          filter: `id=eq.${selectedGameId}`,
        },
        () => {
          refreshSelectedGame(selectedGameId).catch(() => {});
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'deck_game_turns',
          filter: `game_id=eq.${selectedGameId}`,
        },
        () => {
          refreshSelectedGame(selectedGameId).catch(() => {});
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'deck_game_messages',
          filter: `game_id=eq.${selectedGameId}`,
        },
        (payload: { new: DeckGameMessageRecord }) => {
          const msg = payload.new;
          setMessages((prev) =>
            prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]
          );
          if (msg.sender_id !== userId) {
            playChatMessage();
            if (!chatOpenRef.current) {
              setUnreadCount((c) => c + 1);
            }
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(ch);
    };
  }, [selectedGameId, refreshSelectedGame, userId]);

  // Detect live state transitions for RPS, Turn Banner, Roll Reveal, and Letters
  useEffect(() => {
    if (!activeGame || !userId) return;
    const isHost = activeGame.host_id === userId;
    const hostName = playerLabel(activeGame.host_profile, activeGame.host_id, t.common.skater);
    const guestName = playerLabel(activeGame.guest_profile, activeGame.guest_id, t.common.skater);
    const turnKey = `${activeGame.turn_user_id || ''}:${activeGame.turn_phase}`;
    const lastTurn = turns.length > 0 ? turns[turns.length - 1] : null;
    const turnsSig = lastTurn
      ? `${lastTurn.id}:${lastTurn.setter_roll}:${lastTurn.copier_roll ?? ''}`
      : '';

    const prev = prevSnapshotRef.current;
    if (!prev || prev.gameId !== activeGame.id) {
      pendingLetterRef.current = null;
      setRevealedLettersOverride(null);
      prevSnapshotRef.current = {
        gameId: activeGame.id,
        status: activeGame.status,
        rpsRound: activeGame.rps_round,
        turnKey,
        hostLetters: activeGame.host_letters,
        guestLetters: activeGame.guest_letters,
        turnsSig,
      };
      return;
    }

    const hasNewRollReveal = Boolean(
      turnsSig &&
        turnsSig !== prev.turnsSig &&
        lastTurn &&
        !lastTurn.is_auto_pass &&
        lastTurn.trick_id > 0
    );

    // 1. RPS reveal (tie or win)
    if (
      prev.status === 'rps' &&
      (activeGame.status === 'active' || activeGame.rps_round > prev.rpsRound) &&
      activeGame.last_rps_host &&
      activeGame.last_rps_guest
    ) {
      const myChoice = isHost ? activeGame.last_rps_host : activeGame.last_rps_guest;
      const oppChoice = isHost ? activeGame.last_rps_guest : activeGame.last_rps_host;
      const outcome: 'win' | 'lose' | 'tie' =
        activeGame.status === 'rps'
          ? 'tie'
          : activeGame.setter_id === userId
            ? 'win'
            : 'lose';
      setRpsAnim({ myChoice, oppChoice, outcome });
    }

    // 2. Letter received (deferred until RollRevealModal reveals when a roll is active)
    const hostGotLetter = activeGame.host_letters > prev.hostLetters;
    const guestGotLetter = activeGame.guest_letters > prev.guestLetters;
    if (hostGotLetter || guestGotLetter) {
      if (hasNewRollReveal || rollAnim) {
        pendingLetterRef.current = {
          hostLetters: hostGotLetter ? activeGame.host_letters : null,
          guestLetters: guestGotLetter ? activeGame.guest_letters : null,
        };
        setRevealedLettersOverride((curr) => ({
          host: curr?.host ?? prev.hostLetters,
          guest: curr?.guest ?? prev.guestLetters,
        }));
      } else {
        if (hostGotLetter) {
          playLetterReceived();
          setHostPopIdx(activeGame.host_letters - 1);
          setHostShake(true);
          setTimeout(() => setHostShake(false), 500);
          setTimeout(() => setHostPopIdx(null), 650);
        }
        if (guestGotLetter) {
          playLetterReceived();
          setGuestPopIdx(activeGame.guest_letters - 1);
          setGuestShake(true);
          setTimeout(() => setGuestShake(false), 500);
          setTimeout(() => setGuestPopIdx(null), 650);
        }
      }
    }

    // 3. Roll reveal on new setter or copier roll
    if (hasNewRollReveal && lastTurn) {
      const trickName = trickById.get(lastTurn.trick_id)?.name || `#${lastTurn.trick_id}`;
      const isCopyEvent = lastTurn.copier_roll !== null;
      if (isCopyEvent) {
        const skaterName = lastTurn.copier_id === activeGame.host_id ? hostName : guestName;
        const trItem = trickById.get(lastTurn.trick_id);
        const effLevel =
          lastTurn.trick_effective_level ?? (trItem ? getEffectiveLevel(trItem) : 1);
        setRollAnim({
          title: t.gamePolish.rollTitleCopy(skaterName),
          trickName,
          chancePct: Number(lastTurn.copier_pct ?? 0),
          targetRoll: Number(lastTurn.copier_roll ?? 100),
          hit: Boolean(lastTurn.copier_hit),
          skaterId: lastTurn.copier_id,
          skaterName,
          trickId: lastTurn.trick_id,
          turnId: lastTurn.id,
          turnNumber: lastTurn.turn_number,
          withoutProof: Boolean(lastTurn.copier_without_proof),
          level: effLevel,
        });
      } else {
        const skaterName = lastTurn.setter_id === activeGame.host_id ? hostName : guestName;
        setRollAnim({
          title: t.gamePolish.rollTitlePull(skaterName),
          trickName,
          chancePct: lastTurn.setter_pct,
          targetRoll: lastTurn.setter_roll,
          hit: lastTurn.setter_hit,
          skaterId: lastTurn.setter_id,
          skaterName,
          trickId: lastTurn.trick_id,
          turnId: lastTurn.id,
          turnNumber: lastTurn.turn_number,
        });
      }
    }

    // 4. Turn banner on turn/phase change while active
    if (activeGame.status === 'active' && (turnKey !== prev.turnKey || prev.status !== 'active')) {
      const isMyTurn = activeGame.turn_user_id === userId;
      const turnOwnerName =
        activeGame.turn_user_id === activeGame.host_id ? hostName : guestName;
      const message = isMyTurn
        ? activeGame.turn_phase === 'set'
          ? t.gamePolish.turnBannerYourSet
          : t.gamePolish.turnBannerYourCopy
        : t.gamePolish.turnBannerOtherTurn(turnOwnerName);
      setTurnBanner({ message, isMyTurn });
    }

    prevSnapshotRef.current = {
      gameId: activeGame.id,
      status: activeGame.status,
      rpsRound: activeGame.rps_round,
      turnKey,
      hostLetters: activeGame.host_letters,
      guestLetters: activeGame.guest_letters,
      turnsSig,
    };
  }, [activeGame, turns, userId, t]);

  const hasMinDeck = landedIds.size >= 10;

  const burnedTrickIds = useMemo(() => {
    const set = new Set<number>();
    for (const turn of turns) {
      if (turn.setter_hit && !turn.is_auto_pass && turn.trick_id > 0) {
        set.add(turn.trick_id);
      }
    }
    return set;
  }, [turns]);

  const approvedDeckTricks = useMemo(() => {
    const q = deckSearch.trim().toLowerCase();
    return TRICKS_DATA.filter((tr) => {
      if (!landedIds.has(tr.id)) return false;
      if (q && !tr.name.toLowerCase().includes(q)) return false;
      return true;
    }).sort((a, b) => {
      const aBurned = burnedTrickIds.has(a.id) ? 1 : 0;
      const bBurned = burnedTrickIds.has(b.id) ? 1 : 0;
      return aBurned - bBurned;
    });
  }, [landedIds, deckSearch, burnedTrickIds]);

  const formatBattleError = (msg: string) => {
    if (msg.includes('MIN_10_TRICKS_REQUIRED') && !msg.includes('OPPONENT_')) {
      return t.deckBattle.needMinTenTricksDesc(landedIds.size);
    }
    if (msg.includes('OPPONENT_MIN_10_TRICKS_REQUIRED')) {
      return t.deckBattle.opponentMinTenTricksError;
    }
    if (msg.includes('TRICK_ALREADY_USED')) {
      return t.deckBattle.trickAlreadyUsedError;
    }
    return msg;
  };

  const handleChallenge = async (friendId: string) => {
    if (!hasMinDeck) {
      setErrorMsg(t.deckBattle.needMinTenTricksDesc(landedIds.size));
      return;
    }
    setActionBusy(true);
    setErrorMsg(null);
    try {
      const created = await createDeckGameInvite(friendId);
      setGames((prev) => [created, ...prev]);
      setSelectedGameId(created.id);
      setActiveGame(created);
      try {
        const inv = await getOrCreateGameInvite('deck_battle', created.id);
        setInviteLinksByGame((prev) => ({ ...prev, [created.id]: inv }));
      } catch {
        // Non-blocking: invite link can be generated on demand
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setErrorMsg(formatBattleError(msg));
    } finally {
      setActionBusy(false);
    }
  };

  const handleRespond = async (gameId: string, accept: boolean) => {
    if (accept && !hasMinDeck) {
      setErrorMsg(t.deckBattle.needMinTenTricksDesc(landedIds.size));
      return;
    }
    setActionBusy(true);
    setErrorMsg(null);
    try {
      const updated = await respondDeckGameInvite(gameId, accept);
      setGames((prev) => prev.map((g) => (g.id === updated.id ? updated : g)));
      if (accept) {
        setSelectedGameId(updated.id);
        setActiveGame(updated);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setErrorMsg(formatBattleError(msg));
    } finally {
      setActionBusy(false);
    }
  };

  const handleCancelInvite = async (gameId: string) => {
    setActionBusy(true);
    setErrorMsg(null);
    try {
      const updated = await cancelDeckGameInvite(gameId);
      setGames((prev) => prev.map((g) => (g.id === updated.id ? updated : g)));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '');
    } finally {
      setActionBusy(false);
    }
  };

  const handlePlayRps = async (choice: RpsChoice) => {
    if (!activeGame) return;
    setActionBusy(true);
    setErrorMsg(null);
    try {
      const updated = await playDeckGameRps(activeGame.id, choice);
      setActiveGame(updated);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '');
    } finally {
      setActionBusy(false);
    }
  };

  const handlePullTrick = async (trickId: number) => {
    if (!activeGame) return;
    setActionBusy(true);
    setErrorMsg(null);
    setRollingBanner(t.deckBattle.rollingLabel);
    try {
      await pullDeckGameTrick(activeGame.id, trickId);
      await refreshSelectedGame(activeGame.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '');
    } finally {
      setRollingBanner(null);
      setActionBusy(false);
    }
  };

  const handleCopyTrick = async () => {
    if (!activeGame) return;
    setActionBusy(true);
    setErrorMsg(null);
    setRollingBanner(t.deckBattle.rollingLabel);
    try {
      await copyDeckGameTrick(activeGame.id);
      await refreshSelectedGame(activeGame.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '');
    } finally {
      setRollingBanner(null);
      setActionBusy(false);
    }
  };

  const handleForfeit = async () => {
    if (!activeGame) return;
    setActionBusy(true);
    setErrorMsg(null);
    try {
      const updated = await forfeitDeckGame(activeGame.id);
      setActiveGame(updated);
      setShowForfeitConfirm(false);
      loadLobby();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '');
    } finally {
      setActionBusy(false);
    }
  };

  const handleClaimTimeout = async () => {
    if (!activeGame) return;
    setActionBusy(true);
    setErrorMsg(null);
    try {
      const updated = await claimDeckGameTimeout(activeGame.id);
      setActiveGame(updated);
      loadLobby();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '');
    } finally {
      setActionBusy(false);
    }
  };

  const renderLetters = (count: number, popIdx: number | null = null) => (
    <div className="flex gap-1.5">
      {SKATE.map((letter, idx) => (
        <span
          key={letter}
          className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg border text-sm font-black flex items-center justify-center transition-all ${
            idx < count
              ? 'border-miss bg-miss/20 text-miss shadow-[0_0_8px_rgba(239,68,68,0.25)]'
              : 'border-border bg-surface2 text-muted-foreground/35'
          } ${popIdx === idx ? 'animate-skuffle-letter-pop' : ''}`}
        >
          {letter}
        </span>
      ))}
    </div>
  );

  // If logged out
  if (!userId) {
    return (
      <div className="w-full flex flex-col items-center p-6">
        <div className="w-full max-w-[700px] flex items-center justify-between mb-6">
          <button
            onClick={onBack}
            className="px-3.5 py-2 rounded-lg border border-border bg-card text-muted-foreground text-sm hover:border-primary hover:text-primary"
          >
            ← {t.common.back}
          </button>
          <h2 className="text-xl font-extrabold text-foreground">
            {t.deckBattle.title}
          </h2>
          <div className="w-[72px]" />
        </div>
        <div className="w-full max-w-[700px] bg-card border border-border rounded-2xl p-8 text-center flex flex-col items-center gap-4">
          <span className="text-4xl">⚔️</span>
          <p className="text-sm text-muted-foreground max-w-md">
            {t.deckBattle.signInDesc}
          </p>
          <button
            onClick={onOpenAuth}
            className="px-6 py-3 rounded-xl bg-primary text-black font-bold text-sm hover:opacity-90"
          >
            {t.common.signInOrRegister}
          </button>
        </div>
      </div>
    );
  }

  // Active Battle View
  if (selectedGameId && activeGame) {
    const isHost = activeGame.host_id === userId;
    const hostName = playerLabel(activeGame.host_profile, activeGame.host_id, t.common.skater);
    const guestName = playerLabel(activeGame.guest_profile, activeGame.guest_id, t.common.skater);
    const myRps = isHost ? activeGame.host_rps : activeGame.guest_rps;
    const oppRps = isHost ? activeGame.guest_rps : activeGame.host_rps;
    const isPresentationActive = Boolean(
      rollAnim ||
        hitVideoOverlay ||
        miracleOverlay ||
        (activeGame.presentation_until &&
          nowMs < new Date(activeGame.presentation_until).getTime())
    );
    const countdown = isPresentationActive
      ? { label: '⏸ 02:00', expired: false }
      : formatCountdown(activeGame.turn_deadline_at, nowMs);

    const canClaimTimeout =
      !isPresentationActive &&
      countdown.expired &&
      ((activeGame.status === 'active' &&
        activeGame.turn_user_id !== null &&
        activeGame.turn_user_id !== userId) ||
        (activeGame.status === 'rps' && myRps !== null && oppRps === null));

    const lastTurn = turns.length > 0 ? turns[turns.length - 1] : null;
    const currentTrick = activeGame.current_trick_id
      ? trickById.get(activeGame.current_trick_id)
      : undefined;

    return (
      <div
        onPointerDown={() => unlockGameAudio()}
        className="w-full flex flex-col items-center p-4 sm:p-6"
      >
        <TurnBanner
          message={!rollAnim && !hitVideoOverlay && !miracleOverlay ? turnBanner?.message ?? null : null}
          isMyTurn={Boolean(turnBanner?.isMyTurn)}
          onDone={() => setTurnBanner(null)}
        />
        {rpsAnim && (
          <RpsBattleAnimation
            myChoice={rpsAnim.myChoice}
            oppChoice={rpsAnim.oppChoice}
            myName={isHost ? hostName : guestName}
            oppName={isHost ? guestName : hostName}
            outcome={rpsAnim.outcome}
            onDone={() => setRpsAnim(null)}
          />
        )}
        {rollAnim && (
          <RollRevealModal
            title={rollAnim.title}
            trickName={rollAnim.trickName}
            chancePct={rollAnim.chancePct}
            targetRoll={rollAnim.targetRoll}
            hit={rollAnim.hit}
            onReveal={() => {
              setRevealedLettersOverride(null);
              const pending = pendingLetterRef.current;
              pendingLetterRef.current = null;
              if (pending?.hostLetters != null) {
                playLetterReceived();
                setHostPopIdx(pending.hostLetters - 1);
                setHostShake(true);
                setTimeout(() => setHostShake(false), 500);
                setTimeout(() => setHostPopIdx(null), 650);
              }
              if (pending?.guestLetters != null) {
                playLetterReceived();
                setGuestPopIdx(pending.guestLetters - 1);
                setGuestShake(true);
                setTimeout(() => setGuestShake(false), 500);
                setTimeout(() => setGuestPopIdx(null), 650);
              }
            }}
            onDone={async () => {
              setRevealedLettersOverride(null);
              const current = rollAnim;
              setRollAnim(null);
              if (current.hit) {
                if (current.withoutProof) {
                  setMiracleOverlay({
                    skaterName: current.skaterName,
                    trickName: current.trickName,
                    level: current.level ?? 1,
                    chancePct: current.chancePct,
                  });
                } else {
                  const key = `${current.skaterId}:${current.trickId}`;
                  const vid =
                    prefetchedVideoRef.current?.key === key
                      ? await prefetchedVideoRef.current.promise
                      : await fetchUserTrickBestVideo(
                          current.skaterId,
                          current.trickId
                        ).catch(() => null);
                  setHitVideoOverlay({
                    skaterId: current.skaterId,
                    skaterName: current.skaterName,
                    trickId: current.trickId,
                    trickName: current.trickName,
                    turnId: current.turnId,
                    turnNumber: current.turnNumber,
                    video: vid,
                  });
                }
              } else {
                finishDeckGamePresentation(activeGame.id).catch(() => {});
              }
            }}
          />
        )}
        {miracleOverlay && (
          <MiracleDefenseOverlay
            skaterName={miracleOverlay.skaterName}
            trickName={miracleOverlay.trickName}
            level={miracleOverlay.level}
            chancePct={miracleOverlay.chancePct}
            onDone={() => {
              setMiracleOverlay(null);
              finishDeckGamePresentation(activeGame.id).catch(() => {});
            }}
          />
        )}
        {hitVideoOverlay && (
          <HitTrickVideoOverlay
            skaterName={hitVideoOverlay.skaterName}
            trickName={hitVideoOverlay.trickName}
            video={hitVideoOverlay.video}
            canReport={
              hitVideoOverlay.skaterId !== userId &&
              canReportMatchWithinWindow(activeGame)
            }
            reportedStatus={
              myMatchReports.find(
                (r) =>
                  r.game_id === activeGame.id &&
                  (r.turn_id === hitVideoOverlay.turnId ||
                    (hitVideoOverlay.video?.id &&
                      r.video_id === hitVideoOverlay.video.id))
              )?.status ?? null
            }
            onReportClick={() => {
              const trick = trickById.get(hitVideoOverlay.trickId);
              const oppProfile = isHost
                ? activeGame.guest_profile
                : activeGame.host_profile;
              const myProfile = isHost
                ? activeGame.host_profile
                : activeGame.guest_profile;
              setReportTarget({
                gameId: activeGame.id,
                turnId: hitVideoOverlay.turnId,
                turnNumber: hitVideoOverlay.turnNumber,
                trickId: hitVideoOverlay.trickId,
                trickName: hitVideoOverlay.trickName,
                trickStance: trick?.stance || 'regular',
                reportedUserId: hitVideoOverlay.skaterId,
                reportedUsername: oppProfile?.username,
                reporterUsername: myProfile?.username,
                videoId: hitVideoOverlay.video?.id ?? null,
              });
            }}
            onClose={() => {
              setHitVideoOverlay(null);
              finishDeckGamePresentation(activeGame.id).catch(() => {});
            }}
          />
        )}
        {reportTarget && (
          <DeckMatchReportModal
            target={reportTarget}
            onClose={() => setReportTarget(null)}
            onSubmitted={(res) => {
              setReportTarget(null);
              setReportToast(
                res.alreadyReported
                  ? t.deckMatchReports.alreadyReportedToast
                  : t.deckMatchReports.submittedToast
              );
              setTimeout(() => setReportToast(null), 4000);
              if (userId) {
                fetchMyDeckMatchReports(userId).then(setMyMatchReports).catch(() => {});
              }
            }}
          />
        )}
        {reportToast && (
          <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-[145] px-4 py-2 rounded-full bg-card border border-primary/50 text-xs font-bold text-foreground shadow-lg">
            {reportToast}
          </div>
        )}

        <div className="w-full max-w-[740px] flex items-center justify-between mb-5 gap-2">
          <button
            onClick={() => {
              setSelectedGameId(null);
              setActiveGame(null);
              setTurns([]);
              loadLobby();
            }}
            className="px-3.5 py-2 rounded-lg border border-border bg-card text-muted-foreground text-sm hover:border-primary hover:text-primary shrink-0"
          >
            ← {t.common.back}
          </button>
          <h2 className="text-base sm:text-lg font-extrabold text-foreground truncate text-center">
            {hostName} vs {guestName}
          </h2>
          <div className="flex items-center gap-1.5 shrink-0">
            <SoundToggleButton />
            {(activeGame.status === 'rps' || activeGame.status === 'active') && (
              <button
                type="button"
                onClick={() => setShowForfeitConfirm(true)}
                className="px-3 py-1.5 rounded-lg border border-miss/40 bg-miss/10 text-miss text-xs font-bold hover:bg-miss/20"
              >
                {t.deckBattle.forfeitButton}
              </button>
            )}
          </div>
        </div>

        <div className="w-full max-w-[740px] flex flex-col gap-4">
          {errorMsg && (
            <div className="p-3 rounded-xl border border-miss/40 bg-miss/10 text-miss text-xs">
              {errorMsg}
            </div>
          )}

          {/* Scoreboard */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div
              className={`bg-card rounded-2xl p-3.5 flex flex-col gap-2.5 transition-all ${
                activeGame.status === 'active' && activeGame.turn_user_id === activeGame.host_id
                  ? 'border-2 border-primary shadow-[0_0_16px_rgba(249,115,22,0.22)]'
                  : 'border border-border'
              } ${hostShake ? 'animate-skuffle-shake' : ''}`}
            >
              <SkaterIdentityBadge
                username={activeGame.host_profile?.username}
                displayName={
                  activeGame.host_profile?.display_name ||
                  `${hostName}${isHost ? ` (${t.common.you})` : ''}`
                }
                avatarUrl={activeGame.host_profile?.avatar_url}
                instagramHandle={activeGame.host_profile?.instagram_handle}
                isProfileComplete={activeGame.host_profile?.is_profile_complete}
                size="sm"
                showInstagram={false}
              />
              {renderLetters(
                revealedLettersOverride?.host ?? activeGame.host_letters,
                hostPopIdx
              )}
            </div>
            <div
              className={`bg-card rounded-2xl p-3.5 flex flex-col gap-2.5 transition-all ${
                activeGame.status === 'active' && activeGame.turn_user_id === activeGame.guest_id
                  ? 'border-2 border-primary shadow-[0_0_16px_rgba(249,115,22,0.22)]'
                  : 'border border-border'
              } ${guestShake ? 'animate-skuffle-shake' : ''}`}
            >
              <SkaterIdentityBadge
                username={activeGame.guest_profile?.username}
                displayName={
                  activeGame.guest_profile?.display_name ||
                  `${guestName}${!isHost ? ` (${t.common.you})` : ''}`
                }
                avatarUrl={activeGame.guest_profile?.avatar_url}
                instagramHandle={activeGame.guest_profile?.instagram_handle}
                isProfileComplete={activeGame.guest_profile?.is_profile_complete}
                size="sm"
                showInstagram={false}
              />
              {renderLetters(
                revealedLettersOverride?.guest ?? activeGame.guest_letters,
                guestPopIdx
              )}
            </div>
          </div>

          {/* Countdown + Timeout Claim */}
          {(activeGame.status === 'rps' || activeGame.status === 'active') &&
            activeGame.turn_deadline_at && (
              <div className="flex items-center justify-between gap-2 flex-wrap bg-surface2 border border-border rounded-xl px-4 py-2.5">
                <span
                  className={`text-xs font-bold ${
                    countdown.expired ? 'text-miss' : 'text-muted-foreground'
                  }`}
                >
                  {countdown.expired
                    ? t.deckBattle.timeExpired
                    : t.deckBattle.timeRemaining(countdown.label)}
                </span>
                {canClaimTimeout && (
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={handleClaimTimeout}
                    className="px-3 py-1.5 rounded-lg bg-amber-400 text-black text-xs font-bold hover:opacity-90 disabled:opacity-50"
                  >
                    {t.deckBattle.claimTimeoutButton}
                  </button>
                )}
              </div>
            )}

          {/* Waiting invite */}
          {activeGame.status === 'waiting' && (
            <div className="flex flex-col gap-3">
              <div className="bg-card border border-border rounded-2xl p-6 text-center text-sm text-muted-foreground">
                ⏳ {t.deckBattle.statusWaiting}
              </div>
              {isHost && inviteLinksByGame[activeGame.id] && (
                <InviteShareBox
                  token={inviteLinksByGame[activeGame.id].token}
                  mode="deck_battle"
                  expiresAt={inviteLinksByGame[activeGame.id].expires_at}
                  onCancel={() => handleCancelInvite(activeGame.id)}
                  cancelBusy={actionBusy}
                />
              )}
            </div>
          )}

          {/* RPS Phase */}
          {activeGame.status === 'rps' && (
            <div className="bg-card border border-primary/50 rounded-2xl p-5 flex flex-col gap-4 text-center">
              <div>
                <h3 className="text-base font-extrabold text-foreground">
                  {t.deckBattle.rpsTitle}
                </h3>
                <p className="text-xs text-primary font-semibold mt-0.5">
                  {t.deckBattle.rpsRoundLabel(activeGame.rps_round)}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  {t.deckBattle.rpsHint}
                </p>
              </div>

              {activeGame.rps_round > 1 &&
                activeGame.last_rps_host &&
                activeGame.last_rps_host === activeGame.last_rps_guest && (
                  <div className="text-xs font-semibold text-amber-300 bg-amber-400/10 border border-amber-400/40 rounded-lg px-3 py-2">
                    {t.deckBattle.rpsTieNotice(
                      t.deckBattle.rpsChoices[activeGame.last_rps_host]
                    )}
                  </div>
                )}

              {myRps ? (
                <div className="text-sm font-semibold text-primary py-2">
                  {t.deckBattle.rpsWaitingOpponent}
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2.5">
                  {(['rock', 'paper', 'scissors'] as const).map((c) => (
                    <button
                      key={c}
                      type="button"
                      disabled={actionBusy}
                      onClick={() => handlePlayRps(c)}
                      className="py-3.5 px-2 rounded-xl border border-border bg-surface2 text-foreground text-sm font-bold hover:border-primary hover:text-primary transition-all disabled:opacity-50"
                    >
                      {t.deckBattle.rpsChoices[c]}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Active Phase */}
          {activeGame.status === 'active' && (
            <div className="bg-card border border-border rounded-2xl p-5 flex flex-col gap-4">
              {rollingBanner && (
                <div className="p-3 rounded-xl border border-primary/50 bg-primary/10 text-primary text-sm font-bold text-center animate-pulse">
                  🎲 {rollingBanner}
                </div>
              )}

              {lastTurn && !rollAnim && (
                <div className="bg-surface2 border border-border rounded-xl p-3 text-xs flex flex-col gap-1">
                  {lastTurn.is_auto_pass || lastTurn.trick_id === 0 ? (
                    <span className="font-semibold text-amber-300">
                      #{lastTurn.turn_number} ·{' '}
                      {t.deckBattle.autoPassTurnLine(
                        lastTurn.setter_id === activeGame.host_id ? hostName : guestName
                      )}
                    </span>
                  ) : (
                    <>
                      <span className="font-bold text-foreground">
                        #{lastTurn.turn_number} ·{' '}
                        {trickById.get(lastTurn.trick_id)?.name || `#${lastTurn.trick_id}`}
                      </span>
                      <span className={lastTurn.setter_hit ? 'text-hit' : 'text-miss'}>
                        {t.deckBattle.turnPullLine(
                          lastTurn.setter_id === activeGame.host_id ? hostName : guestName,
                          lastTurn.setter_pct,
                          lastTurn.setter_roll,
                          lastTurn.setter_hit
                        )}
                      </span>
                      {lastTurn.copier_hit !== null && (
                        <span className={lastTurn.copier_hit ? 'text-hit' : 'text-miss'}>
                          {(lastTurn.copier_pct ?? 0) === 0
                            ? t.deckBattle.turnNoDeckLine(
                                lastTurn.copier_id === activeGame.host_id
                                  ? hostName
                                  : guestName
                              )
                            : t.deckBattle.turnCopyLine(
                                lastTurn.copier_id === activeGame.host_id
                                  ? hostName
                                  : guestName,
                                lastTurn.copier_pct ?? 0,
                                lastTurn.copier_roll ?? 0,
                                lastTurn.copier_hit
                              )}
                        </span>
                      )}
                    </>
                  )}
                </div>
              )}

              {activeGame.turn_user_id === userId ? (
                activeGame.turn_phase === 'set' ? (
                  <div className="flex flex-col gap-3">
                    <div className="text-sm font-bold text-primary">
                      {t.deckBattle.yourTurnPull}
                    </div>
                    <input
                      type="text"
                      value={deckSearch}
                      onChange={(e) => setDeckSearch(e.target.value)}
                      placeholder={t.deckBattle.searchDeckPlaceholder}
                      className="w-full px-3 py-2 rounded-lg border border-border bg-surface2 text-foreground text-xs outline-none focus:border-primary"
                    />
                    <div className="flex flex-col gap-2 max-h-[300px] overflow-y-auto pr-1">
                      {approvedDeckTricks.map((tr) => {
                        const eff = getEffectiveLevel(tr);
                        const st = LEVEL_STYLES[eff];
                        const pct = trickPercentages.get(tr.id) ?? 10;
                        const isBurned = burnedTrickIds.has(tr.id);
                        return (
                          <div
                            key={tr.id}
                            className={`flex items-center justify-between gap-2 p-2.5 bg-surface2 border border-border rounded-xl ${
                              isBurned ? 'opacity-55' : ''
                            }`}
                          >
                            <div className="flex flex-col min-w-0">
                              <span
                                className={`text-sm font-semibold text-foreground truncate ${
                                  isBurned ? 'line-through text-muted-foreground' : ''
                                }`}
                              >
                                {tr.name}
                              </span>
                              <span className={`text-[0.68rem] ${st.text}`}>
                                {eff}. {getLevelName(eff)} · {t.stances[tr.stance]} ·{' '}
                                <strong className="text-[#A3FF12]">{pct}%</strong>
                              </span>
                            </div>
                            {isBurned ? (
                              <span className="text-[0.65rem] font-semibold px-2.5 py-1 rounded-full border border-border bg-card text-muted-foreground shrink-0">
                                {t.deckBattle.trickAlreadyUsedBadge}
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={actionBusy}
                                onClick={() => handlePullTrick(tr.id)}
                                className="px-3.5 py-1.5 rounded-lg bg-primary text-black text-xs font-bold hover:opacity-90 disabled:opacity-50 shrink-0"
                              >
                                {t.deckBattle.pullThisTrick}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col gap-3 text-center items-center">
                    <div className="text-sm font-bold text-primary">
                      {t.deckBattle.yourTurnCopy}
                    </div>
                    <p className="text-sm text-foreground">
                      {t.deckBattle.copyTrickPrompt(
                        currentTrick?.name || `#${activeGame.current_trick_id}`
                      )}
                    </p>
                    {currentTrick && (trickPercentages.get(currentTrick.id) ?? 0) > 0 ? (
                      <span className="text-xs font-bold px-3 py-1 rounded-full border border-[#A3FF12]/50 bg-[#A3FF12]/10 text-[#A3FF12]">
                        {t.deckBattle.yourCopyChance(
                          trickPercentages.get(currentTrick.id) ?? 10
                        )}
                      </span>
                    ) : currentTrick ? (
                      (() => {
                        const effLvl = getEffectiveLevel(currentTrick);
                        const ch = UNPROVEN_DEFENSE_CHANCE_BY_LEVEL[effLvl] ?? 1;
                        return (
                          <span className="text-xs font-semibold text-amber-300 bg-amber-400/10 border border-amber-400/40 rounded-lg px-3 py-2">
                            ⚡ {t.unprovenDefense.chanceInfo(String(ch), effLvl)}
                          </span>
                        );
                      })()
                    ) : (
                      <span className="text-xs font-semibold text-miss bg-miss/10 border border-miss/30 rounded-lg px-3 py-2">
                        {t.deckBattle.notInYourDeckWarning}
                      </span>
                    )}
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={handleCopyTrick}
                      className="w-full max-w-[300px] py-3 rounded-xl bg-primary text-black text-sm font-extrabold hover:opacity-90 disabled:opacity-50"
                    >
                      {t.deckBattle.rollCopyButton}
                    </button>
                  </div>
                )
              ) : (
                <div className="text-center text-sm text-muted-foreground py-4">
                  {t.deckBattle.waitingOpponentTurn(
                    activeGame.turn_user_id === activeGame.host_id
                      ? hostName
                      : guestName
                  )}
                </div>
              )}
            </div>
          )}

          {/* Finished Banner */}
          {activeGame.status === 'finished' &&
            !rollAnim &&
            !hitVideoOverlay &&
            !miracleOverlay && (
            <GameResultCard
              outcome={
                activeGame.winner_id === null || activeGame.end_reason === 'draw'
                  ? 'draw'
                  : activeGame.winner_id === userId
                    ? 'win'
                    : 'lose'
              }
              winnerLabel={
                activeGame.winner_id === null || activeGame.end_reason === 'draw'
                  ? t.deckBattle.drawBannerLabel
                  : t.deckBattle.winnerLabel(
                      activeGame.winner_id === activeGame.host_id ? hostName : guestName
                    )
              }
              endReasonText={
                activeGame.end_reason ? t.deckBattle.endReasons[activeGame.end_reason] : null
              }
              hostName={hostName}
              guestName={guestName}
              hostPointsBefore={activeGame.host_points_before}
              hostPointsAfter={activeGame.host_points_after}
              guestPointsBefore={activeGame.guest_points_before}
              guestPointsAfter={activeGame.guest_points_after}
              rematchBusy={actionBusy}
              onRematch={() =>
                handleChallenge(isHost ? activeGame.guest_id : activeGame.host_id)
              }
              onBack={() => {
                setSelectedGameId(null);
                setActiveGame(null);
                setTurns([]);
                loadLobby();
              }}
            />
          )}

          {/* Chat da Batalha (disponível em RPS, ativa e finalizada) */}
          {(activeGame.status === 'rps' ||
            activeGame.status === 'active' ||
            activeGame.status === 'finished') && (
            <GameChatDrawer
              messages={messages}
              userId={userId}
              hostProfile={activeGame.host_profile}
              guestProfile={activeGame.guest_profile}
              hostId={activeGame.host_id}
              unreadCount={unreadCount}
              isOpen={chatOpen}
              onToggleOpen={() => {
                setChatOpen((o) => {
                  if (!o) setUnreadCount(0);
                  return !o;
                });
              }}
              onSendMessage={async (body) => {
                const sent = await sendDeckGameMessage(activeGame.id, userId, body);
                setMessages((prev) =>
                  prev.some((m) => m.id === sent.id) ? prev : [...prev, sent]
                );
              }}
            />
          )}

          {/* Turn History */}
          {turns.length > 0 && (
            <div className="bg-card border border-border rounded-2xl p-4 flex flex-col gap-2.5">
              <h3 className="text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">
                {t.deckBattle.turnsHistoryTitle(turns.length)}
              </h3>
              <div className="flex flex-col gap-2 max-h-[260px] overflow-y-auto pr-1">
                {[...turns].reverse().map((turn) => {
                  const trName =
                    trickById.get(turn.trick_id)?.name || `#${turn.trick_id}`;
                  const setterName =
                    turn.setter_id === activeGame.host_id ? hostName : guestName;
                  const copierName =
                    turn.copier_id === activeGame.host_id ? hostName : guestName;
                  return (
                    <div
                      key={turn.id}
                      className="bg-surface2 border border-border/70 rounded-xl p-2.5 text-xs flex flex-col gap-1"
                    >
                      {turn.is_auto_pass || turn.trick_id === 0 ? (
                        <span className="font-semibold text-amber-300">
                          #{turn.turn_number} ·{' '}
                          {t.deckBattle.autoPassTurnLine(setterName)}
                        </span>
                      ) : (
                        <>
                          <span className="font-bold text-foreground">
                            #{turn.turn_number} · {trName}
                          </span>
                          <span className={turn.setter_hit ? 'text-hit' : 'text-miss'}>
                            {t.deckBattle.turnPullLine(
                              setterName,
                              turn.setter_pct,
                              turn.setter_roll,
                              turn.setter_hit
                            )}
                          </span>
                          {turn.copier_hit !== null && (
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className={turn.copier_hit ? 'text-hit' : 'text-miss'}>
                                {(turn.copier_pct ?? 0) === 0
                                  ? t.deckBattle.turnNoDeckLine(copierName)
                                  : t.deckBattle.turnCopyLine(
                                      copierName,
                                      turn.copier_pct ?? 0,
                                      turn.copier_roll ?? 0,
                                      turn.copier_hit
                                    )}
                              </span>
                              {turn.copier_without_proof && (
                                <span className="text-[0.65rem] font-bold px-2 py-0.5 rounded-full border border-amber-400/40 bg-amber-400/10 text-amber-300">
                                  ✨{' '}
                                  {t.unprovenDefense.historyTag(
                                    turn.trick_effective_level ?? 1,
                                    String(turn.copier_pct ?? 0)
                                  )}
                                </span>
                              )}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Forfeit Confirm Modal */}
        {showForfeitConfirm && (
          <div
            className="fixed inset-0 bg-black/75 z-[120] flex items-center justify-center p-4"
            onClick={() => setShowForfeitConfirm(false)}
          >
            <div
              className="bg-card border border-border rounded-2xl w-full max-w-[340px] p-5 flex flex-col gap-4"
              onClick={(e) => e.stopPropagation()}
            >
              <p className="text-sm font-bold text-foreground">
                {t.deckBattle.forfeitConfirm}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setShowForfeitConfirm(false)}
                  className="py-2 rounded-xl border border-border bg-surface2 text-xs font-semibold"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={handleForfeit}
                  className="py-2 rounded-xl bg-miss text-white text-xs font-bold"
                >
                  {t.deckBattle.forfeitButton}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Lobby / Ranking / History
  const activeGames = games.filter((g) => g.status === 'rps' || g.status === 'active');
  const incomingInvites = games.filter(
    (g) => g.status === 'waiting' && g.guest_id === userId
  );
  const outgoingInvites = games.filter(
    (g) => g.status === 'waiting' && g.host_id === userId
  );
  const finishedGames = games.filter(
    (g) => g.status === 'finished' || g.status === 'voided'
  );

  return (
    <div className={embedded ? 'w-full flex flex-col items-center' : 'w-full flex flex-col items-center p-6'}>
      {!embedded && (
        <>
          <div className="w-full max-w-[740px] flex items-center justify-between mb-5">
            <button
              onClick={onBack}
              className="px-3.5 py-2 rounded-lg border border-border bg-card text-muted-foreground text-sm hover:border-primary hover:text-primary"
            >
              ← {t.common.back}
            </button>
            <h2 className="text-xl font-extrabold text-foreground">
              {t.deckBattle.title}
            </h2>
            <div className="w-[72px]" />
          </div>

          {/* Tabs */}
          <div className="w-full max-w-[740px] grid grid-cols-3 gap-2 p-1 bg-card border border-border rounded-xl mb-5">
            {(
              [
                ['battles', t.deckBattle.tabBattles],
                ['ranking', t.deckBattle.tabRanking],
                ['history', t.deckBattle.tabHistory],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`py-2 rounded-lg text-xs sm:text-sm font-bold transition-all ${
                  tab === key
                    ? 'bg-primary text-black'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </>
      )}

      <div className="w-full max-w-[740px] flex flex-col gap-4">
        {errorMsg && (
          <div className="p-3 rounded-xl border border-miss/40 bg-miss/10 text-miss text-xs">
            {errorMsg}
          </div>
        )}

        {loading ? (
          <p className="text-center text-muted-foreground text-sm py-8">
            {t.deckBattle.loading}
          </p>
        ) : tab === 'battles' ? (
          <>
            {!hasMinDeck && (
              <div className="bg-card border border-amber-400/40 rounded-2xl p-5 flex flex-col gap-2">
                <span className="text-sm font-bold text-amber-300">
                  ⚠ {t.deckBattle.needApprovedDeckTitle}
                </span>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {t.deckBattle.needMinTenTricksDesc(landedIds.size)}
                </p>
                <button
                  type="button"
                  onClick={onGoToDeck}
                  className="self-start px-4 py-2 rounded-lg bg-primary text-black text-xs font-bold mt-1"
                >
                  {t.deckBattle.goToDeckButton}
                </button>
              </div>
            )}

            {activeGames.length > 0 && (
              <div className="bg-card border border-border rounded-2xl p-4 flex flex-col gap-2.5">
                <h3 className="text-xs font-bold uppercase tracking-[0.08em] text-primary">
                  {t.deckBattle.activeBattlesTitle(activeGames.length)}
                </h3>
                {activeGames.map((g) => {
                  const isHost = g.host_id === userId;
                  const opp = isHost
                    ? playerLabel(g.guest_profile, g.guest_id)
                    : playerLabel(g.host_profile, g.host_id);
                  return (
                    <div
                      key={g.id}
                      className="flex items-center justify-between gap-2 p-3 bg-surface2 border border-border rounded-xl"
                    >
                      <div className="flex flex-col">
                        <span className="text-sm font-bold text-foreground">
                          vs {opp}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {g.status === 'rps'
                            ? t.deckBattle.statusRps
                            : t.deckBattle.statusActive}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedGameId(g.id);
                          setActiveGame(g);
                        }}
                        className="px-3.5 py-1.5 rounded-lg bg-primary text-black text-xs font-bold"
                      >
                        {t.deckBattle.openBattle}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {incomingInvites.length > 0 && (
              <div className="bg-card border border-border rounded-2xl p-4 flex flex-col gap-2.5">
                <h3 className="text-xs font-bold uppercase tracking-[0.08em] text-hit">
                  {t.deckBattle.incomingInvitesTitle(incomingInvites.length)}
                </h3>
                {incomingInvites.map((g) => (
                  <div
                    key={g.id}
                    className="flex items-center justify-between gap-2 p-3 bg-surface2 border border-border rounded-xl"
                  >
                    <span className="text-sm font-bold text-foreground">
                      {playerLabel(g.host_profile, g.host_id)}
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => handleRespond(g.id, false)}
                        className="px-3 py-1.5 rounded-lg border border-border text-xs text-muted-foreground"
                      >
                        {t.deckBattle.decline}
                      </button>
                      <button
                        type="button"
                        disabled={actionBusy || !isProfileComplete || !hasMinDeck}
                        title={!isProfileComplete ? t.identity.battleGateReason : undefined}
                        onClick={() => handleRespond(g.id, true)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                          hasMinDeck && isProfileComplete
                            ? 'bg-hit text-black'
                            : 'bg-surface2 border border-border text-muted-foreground opacity-65'
                        }`}
                      >
                        {t.deckBattle.accept}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {outgoingInvites.length > 0 && (
              <div className="bg-card border border-border rounded-2xl p-4 flex flex-col gap-2.5">
                <h3 className="text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">
                  {t.deckBattle.outgoingInvitesTitle(outgoingInvites.length)}
                </h3>
                {outgoingInvites.map((g) => {
                  const inv = inviteLinksByGame[g.id];
                  const isShareOpen = openShareGameId === g.id && Boolean(inv);
                  return (
                    <div
                      key={g.id}
                      className="flex flex-col gap-2 p-3 bg-surface2 border border-border rounded-xl"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-foreground">
                          {playerLabel(g.guest_profile, g.guest_id)} ·{' '}
                          <span className="text-xs text-muted-foreground">
                            {t.deckBattle.statusWaiting}
                          </span>
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={actionBusy}
                            onClick={async () => {
                              if (isShareOpen) {
                                setOpenShareGameId(null);
                                return;
                              }
                              if (!inv) {
                                try {
                                  const createdInv = await getOrCreateGameInvite('deck_battle', g.id);
                                  setInviteLinksByGame((prev) => ({ ...prev, [g.id]: createdInv }));
                                } catch (err) {
                                  setErrorMsg(err instanceof Error ? err.message : '');
                                  return;
                                }
                              }
                              setOpenShareGameId(g.id);
                            }}
                            className="px-3 py-1.5 rounded-lg border border-primary/40 bg-primary/10 text-xs font-semibold text-primary hover:bg-primary/20"
                          >
                            {t.invites.resendLink}
                          </button>
                          <button
                            type="button"
                            disabled={actionBusy}
                            onClick={() => handleCancelInvite(g.id)}
                            className="px-3 py-1.5 rounded-lg border border-border text-xs text-muted-foreground hover:text-miss"
                          >
                            {t.deckBattle.cancelInvite}
                          </button>
                        </div>
                      </div>
                      {isShareOpen && inv && (
                        <InviteShareBox
                          token={inv.token}
                          mode="deck_battle"
                          expiresAt={inv.expires_at}
                          compact
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <div className="bg-card border border-border rounded-2xl p-4 flex flex-col gap-2.5">
              <h3 className="text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">
                {t.deckBattle.challengeFriendTitle(friends.length)}
              </h3>
              {friends.length === 0 ? (
                <p className="text-xs text-muted-foreground py-2">
                  {t.deckBattle.noFriendsToChallenge}
                </p>
              ) : (
                friends.map((f) => {
                  const friendCount = friendDeckCounts.get(f.id) ?? 0;
                  const friendReady = friendCount >= 10;
                  const canChallenge = hasMinDeck && friendReady && isProfileComplete;
                  return (
                    <div
                      key={f.id}
                      className="flex items-center justify-between gap-2 p-3 bg-surface2 border border-border rounded-xl"
                    >
                      <div className="flex items-center gap-2 min-w-0 flex-wrap">
                        <span className="text-sm font-semibold text-foreground">
                          {playerLabel(f, f.id)}
                        </span>
                        {!friendReady && (
                          <span className="text-[0.68rem] font-semibold px-2 py-0.5 rounded-full border border-border bg-card text-muted-foreground">
                            {t.deckBattle.friendDeckCountBadge(friendCount)}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={actionBusy || !canChallenge}
                        title={!isProfileComplete ? t.identity.battleGateReason : undefined}
                        onClick={() => handleChallenge(f.id)}
                        className="px-3.5 py-1.5 rounded-lg bg-primary text-black text-xs font-bold disabled:opacity-40"
                      >
                        {t.deckBattle.challengeButton}
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            <ChallengeTiagoCard
              userId={userId}
              landedCount={landedIds.size}
              isProfileComplete={isProfileComplete}
              onOpenAuth={onOpenAuth}
              onGoToDeck={onGoToDeck}
              onOpenCompleteProfile={onOpenCompleteProfile || (() => {})}
              onGameCreated={(created) => {
                setGames((prev) => [created, ...prev]);
                setSelectedGameId(created.id);
                setActiveGame(created);
              }}
            />

            {userId && !isProfileComplete && (
              <div className="p-4 rounded-2xl border border-amber-400/50 bg-amber-400/10 flex items-center justify-between gap-3 flex-wrap">
                <div className="text-xs text-amber-200">
                  <strong className="block text-sm text-amber-300">
                    {t.identity.battleGateTitle}
                  </strong>
                  <span>{t.identity.battleGateReason}</span>
                </div>
                {onOpenCompleteProfile && (
                  <button
                    type="button"
                    onClick={onOpenCompleteProfile}
                    className="px-4 py-2 rounded-xl bg-amber-400 text-black text-xs font-extrabold hover:opacity-90 shrink-0"
                  >
                    {t.identity.completeNowButton}
                  </button>
                )}
              </div>
            )}
          </>
        ) : tab === 'ranking' ? (
          <div className="bg-card border border-border rounded-2xl p-4 flex flex-col gap-3">
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-surface2 border border-border rounded-xl">
              {(
                [
                  ['overall', t.campaign.rankingTabOverall],
                  ['weekly-tricks', t.campaign.rankingTabWeeklyTricks],
                  ['weekly-consistency', t.campaign.rankingTabWeeklyConsistency],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setRankingSubTab(key)}
                  className={`py-2 px-1.5 rounded-lg text-[0.7rem] sm:text-xs font-bold transition-all truncate ${
                    rankingSubTab === key
                      ? 'bg-primary text-black'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {rankingSubTab !== 'overall' && (
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setWeekOffset(0)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold border ${
                      weekOffset === 0
                        ? 'border-primary bg-primary/15 text-primary'
                        : 'border-border bg-surface2 text-muted-foreground'
                    }`}
                  >
                    {t.campaign.weekCurrent}
                  </button>
                  <button
                    type="button"
                    onClick={() => setWeekOffset(-1)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold border ${
                      weekOffset === -1
                        ? 'border-primary bg-primary/15 text-primary'
                        : 'border-border bg-surface2 text-muted-foreground'
                    }`}
                  >
                    {t.campaign.weekLast}
                  </button>
                </div>
                {rankingSubTab === 'weekly-consistency' && (
                  <span className="text-[0.68rem] text-muted-foreground">
                    {t.campaign.weeklyConsistencyHint(WEEKLY_CONSISTENCY_MIN_TRICKS)}
                  </span>
                )}
              </div>
            )}

            {rankingSubTab === 'overall' ? (
              leaderboard.length === 0 ? (
                <p className="text-xs text-muted-foreground py-4 text-center">
                  {t.deckBattle.rankingEmpty}
                </p>
              ) : (
                leaderboard.map((row, idx) => {
                  const isMe = row.user_id === userId;
                  return (
                    <div
                      key={row.user_id}
                      className={`flex items-center justify-between gap-2 p-3 rounded-xl border ${
                        isMe
                          ? 'border-primary bg-primary/10'
                          : 'border-border bg-surface2'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="text-sm font-extrabold text-primary w-7 shrink-0">
                          #{idx + 1}
                        </span>
                        <div className="flex flex-col min-w-0 gap-0.5">
                          <SkaterIdentityBadge
                            username={row.profile?.username}
                            displayName={row.profile?.display_name}
                            avatarUrl={row.profile?.avatar_url}
                            instagramHandle={row.profile?.instagram_handle}
                            isProfileComplete={row.profile?.is_profile_complete}
                            beatTiago={row.profile?.beat_tiago}
                            size="sm"
                          />
                          <span className="text-[0.68rem] text-muted-foreground">
                            {isMe ? `(${t.common.you}) · ` : ''}
                            {t.deckBattle.rankingRecord(row.wins, row.losses)}
                          </span>
                        </div>
                      </div>
                      <span className="text-sm font-extrabold text-[#A3FF12] shrink-0">
                        {t.deckBattle.rankingPoints(row.points)}
                      </span>
                    </div>
                  );
                })
              )
            ) : loadingWeekly ? (
              <p className="text-xs text-muted-foreground py-4 text-center">
                {t.deckBattle.loading}
              </p>
            ) : rankingSubTab === 'weekly-tricks' ? (
              weeklyTricksRank.length === 0 ? (
                <p className="text-xs text-muted-foreground py-4 text-center">
                  {t.campaign.weeklyTricksEmpty}
                </p>
              ) : (
                weeklyTricksRank.map((row, idx) => {
                  const isMe = row.user_id === userId;
                  return (
                    <div
                      key={row.user_id}
                      className={`flex items-center justify-between gap-2 p-3 rounded-xl border ${
                        isMe
                          ? 'border-primary bg-primary/10'
                          : 'border-border bg-surface2'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="text-sm font-extrabold text-primary w-7 shrink-0">
                          #{idx + 1}
                        </span>
                        <SkaterIdentityBadge
                          username={row.username}
                          displayName={row.display_name}
                          avatarUrl={row.avatar_url}
                          instagramHandle={row.instagram_handle}
                          isProfileComplete={row.is_profile_complete}
                          beatTiago={row.beat_tiago}
                          size="sm"
                        />
                      </div>
                      <span className="text-sm font-extrabold text-[#A3FF12] shrink-0">
                        {t.campaign.weeklyTricksCount(row.tricks_count)}
                      </span>
                    </div>
                  );
                })
              )
            ) : weeklyConsistencyRank.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4 text-center">
                {t.campaign.weeklyConsistencyEmpty(WEEKLY_CONSISTENCY_MIN_TRICKS)}
              </p>
            ) : (
              weeklyConsistencyRank.map((row, idx) => {
                const isMe = row.user_id === userId;
                return (
                  <div
                    key={row.user_id}
                    className={`flex items-center justify-between gap-2 p-3 rounded-xl border ${
                      isMe
                        ? 'border-primary bg-primary/10'
                        : 'border-border bg-surface2'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="text-sm font-extrabold text-primary w-7 shrink-0">
                        #{idx + 1}
                      </span>
                      <SkaterIdentityBadge
                        username={row.username}
                        displayName={row.display_name}
                        avatarUrl={row.avatar_url}
                        instagramHandle={row.instagram_handle}
                        isProfileComplete={row.is_profile_complete}
                        beatTiago={row.beat_tiago}
                        size="sm"
                      />
                    </div>
                    <span className="text-xs sm:text-sm font-extrabold text-[#A3FF12] shrink-0">
                      {t.campaign.weeklyConsistencyAvg(
                        Number(row.avg_pct),
                        row.tricks_count
                      )}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        ) : (
          <div className="bg-card border border-border rounded-2xl p-4 flex flex-col gap-3">
            <h3 className="text-sm font-bold text-foreground">
              {t.deckBattle.historyTitle}
            </h3>
            {finishedGames.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4 text-center">
                {t.deckBattle.historyEmpty}
              </p>
            ) : (
              finishedGames.map((g) => {
                const isHost = g.host_id === userId;
                const opp = isHost
                  ? playerLabel(g.guest_profile, g.guest_id)
                  : playerLabel(g.host_profile, g.host_id);
                const myLetters = isHost ? g.host_letters : g.guest_letters;
                const oppLetters = isHost ? g.guest_letters : g.host_letters;
                const myBefore = isHost ? g.host_points_before : g.guest_points_before;
                const myAfter = isHost ? g.host_points_after : g.guest_points_after;
                const isVoided = g.status === 'voided';
                const won = !isVoided && g.winner_id === userId;
                const revertedDelta = isHost
                  ? g.host_points_delta_reverted
                  : g.guest_points_delta_reverted;
                const canReportGame = canReportMatchWithinWindow(g);
                const gameTurns = expandedHistoryTurns[g.id];

                return (
                  <div
                    key={g.id}
                    className={`bg-surface2 border rounded-xl p-3 flex flex-col gap-2 ${
                      isVoided ? 'border-amber-400/50 opacity-85' : 'border-border'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-sm font-bold text-foreground flex items-center gap-2 flex-wrap">
                        <span>vs {opp} ·</span>
                        {isVoided ? (
                          <span className="text-xs font-extrabold px-2 py-0.5 rounded-full border border-amber-400/50 bg-amber-400/10 text-amber-300">
                            ⚖️ {t.deckMatchReports.voidedBadge} ({myLetters}-{oppLetters})
                          </span>
                        ) : (
                          <span className={won ? 'text-hit' : 'text-miss'}>
                            {won ? '✓' : '✗'} {myLetters}-{oppLetters}
                          </span>
                        )}
                      </span>
                      <span className="text-[0.68rem] text-muted-foreground">
                        {g.finished_at ? formatDateTime(g.finished_at) : ''}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
                      <span className="text-muted-foreground">
                        {isVoided
                          ? typeof revertedDelta === 'number'
                            ? t.deckMatchReports.voidedPointsInfo(revertedDelta)
                            : t.deckMatchReports.voidedBadge
                          : (
                            <>
                              {g.end_reason ? t.deckBattle.endReasons[g.end_reason] : ''}
                              {myBefore !== null && myAfter !== null
                                ? ` · ${t.deckBattle.pointsChange(myBefore, myAfter)}`
                                : ''}
                            </>
                          )}
                      </span>
                      <button
                        type="button"
                        onClick={async () => {
                          if (gameTurns) {
                            setExpandedHistoryTurns((prev) => {
                              const next = { ...prev };
                              delete next[g.id];
                              return next;
                            });
                          } else {
                            const list = await fetchDeckGameTurns(g.id);
                            setExpandedHistoryTurns((prev) => ({
                              ...prev,
                              [g.id]: list,
                            }));
                          }
                        }}
                        className="text-primary font-semibold hover:underline"
                      >
                        {gameTurns ? t.deckBattle.hideTurns : t.deckBattle.viewTurns}
                      </button>
                    </div>
                    {gameTurns && (
                      <div className="flex flex-col gap-1.5 pt-2 border-t border-border/60">
                        {gameTurns.map((turn) => {
                          const trick = trickById.get(turn.trick_id);
                          const oppId = isHost ? g.guest_id : g.host_id;
                          const oppHitTrick =
                            !turn.is_auto_pass &&
                            turn.trick_id > 0 &&
                            ((turn.setter_id === oppId && turn.setter_hit) ||
                              (turn.copier_id === oppId &&
                                turn.copier_hit === true &&
                                !turn.copier_without_proof));
                          const existingReport = myMatchReports.find(
                            (r) => r.game_id === g.id && r.turn_id === turn.id
                          );

                          return (
                            <div
                              key={turn.id}
                              className="flex items-center justify-between gap-2 flex-wrap text-[0.7rem] text-muted-foreground"
                            >
                              <span>
                                #{turn.turn_number}{' '}
                                <strong className="text-foreground">
                                  {trick?.name}
                                </strong>{' '}
                                — {turn.setter_pct}% ({turn.setter_roll})
                                {turn.copier_hit !== null
                                  ? ` / ${turn.copier_pct ?? 0}% (${turn.copier_roll ?? 0})`
                                  : ''}
                              </span>
                              {oppHitTrick &&
                                (existingReport ? (
                                  <span className="text-[0.65rem] font-semibold px-2 py-0.5 rounded-full border border-border bg-card text-muted-foreground">
                                    🚩{' '}
                                    {existingReport.status === 'pending'
                                      ? t.deckMatchReports.statusPending
                                      : existingReport.status === 'voided'
                                      ? t.deckMatchReports.statusVoided
                                      : t.deckMatchReports.statusDismissed}
                                  </span>
                                ) : canReportGame ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const oppProfile = isHost
                                        ? g.guest_profile
                                        : g.host_profile;
                                      const myProfile = isHost
                                        ? g.host_profile
                                        : g.guest_profile;
                                      setReportTarget({
                                        gameId: g.id,
                                        turnId: turn.id,
                                        turnNumber: turn.turn_number,
                                        trickId: turn.trick_id,
                                        trickName:
                                          trick?.name || `#${turn.trick_id}`,
                                        trickStance: trick?.stance || 'regular',
                                        reportedUserId: oppId,
                                        reportedUsername: oppProfile?.username,
                                        reporterUsername: myProfile?.username,
                                      });
                                    }}
                                    className="text-[0.68rem] font-semibold text-muted-foreground hover:text-miss underline shrink-0"
                                  >
                                    🚩 {t.deckMatchReports.reportButton}
                                  </button>
                                ) : null)}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })
            )}
            {reportTarget && (
              <DeckMatchReportModal
                target={reportTarget}
                onClose={() => setReportTarget(null)}
                onSubmitted={(res) => {
                  setReportTarget(null);
                  setReportToast(
                    res.alreadyReported
                      ? t.deckMatchReports.alreadyReportedToast
                      : t.deckMatchReports.submittedToast
                  );
                  setTimeout(() => setReportToast(null), 4000);
                  if (userId) {
                    fetchMyDeckMatchReports(userId)
                      .then(setMyMatchReports)
                      .catch(() => {});
                  }
                }}
              />
            )}
            {reportToast && (
              <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-[145] px-4 py-2 rounded-full bg-card border border-primary/50 text-xs font-bold text-foreground shadow-lg">
                {reportToast}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
