import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../supabase';
import {
  FAMILIES,
  LEVELS,
  LEVEL_STYLES,
  STANCES,
  TRICKS_DATA,
  createDefaultFilters,
  getPool,
  type TrickFilters,
  type TrickItem,
} from '../data/tricks';
import {
  formatSkaterStance,
  getFriendshipsData,
  type ProfileItem,
} from '../social';
import {
  acceptOnlineInvite,
  createOnlineInvite,
  fetchGameMessages,
  fetchOnlineGameById,
  intersectSerializedFilters,
  listMyOnlineGames,
  requestOnlineRoll,
  sendGameMessage,
  setSetupReady,
  submitOnlineMark,
  updateOnlineGameStatus,
  updateSetupFilters,
  type GameMessageRecord,
  type OnlineGameRecord,
} from '../data/onlineGos';
import {
  deserializeFilters,
  serializeFilters,
  type SerializedFilters,
} from '../data/savedGames';
import { FilterPanel } from './FilterPanel';
import { TrickVideoButtons } from './TrickVideoButtons';
import { InviteShareBox } from './InviteShareBox';
import { SoundToggleButton } from './SoundToggleButton';
import {
  playChatMessage,
  playDrawReveal,
  playHit,
  playLetterReceived,
  playMatchLose,
  playMatchWin,
  playMiss,
  unlockGameAudio,
} from '../utils/gameSounds';
import {
  getOrCreateGameInvite,
  type GameInviteRow,
} from '../data/gameInvites';
import {
  CommunityLevelBadge,
  TrickLevelVoteControl,
  TrickReportDescriptionControl,
} from './TrickCommunityControls';
import { useCommunityLevels } from '../data/communityLevels';
import { useLanguage } from '../i18n';

const SKATE = ['S', 'K', 'A', 'T', 'E'] as const;
const trickById = new Map<number, TrickItem>(TRICKS_DATA.map((t) => [t.id, t]));

const formatError = (err: unknown, fallback: string): string => {
  if (err && typeof err === 'object' && 'message' in err) {
    return String((err as { message: unknown }).message);
  }
  return fallback;
};

const formatCountdown = (expiresAt: string, nowMs: number): { label: string; expired: boolean } => {
  const diff = Math.floor((new Date(expiresAt).getTime() - nowMs) / 1000);
  if (diff <= 0) return { label: '00:00', expired: true };
  const mins = Math.floor(diff / 60);
  const secs = diff % 60;
  return {
    label: `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`,
    expired: false,
  };
};

const playerLabel = (profile?: ProfileItem, fallbackId?: string, defaultSkater = 'Skater'): string => {
  if (profile?.username) return `@${profile.username}`;
  if (profile?.display_name) return profile.display_name;
  return fallbackId ? fallbackId.slice(0, 8) : defaultSkater;
};

interface OnlineGameOfSkateProps {
  onBack: () => void;
  userId: string | null;
  landedIds: Set<number>;
  markTricksLanded: (trickIds: number[]) => Promise<void>;
  onOpenAuth: () => void;
  onRegisterBackHandler?: (fn: (() => boolean) | null) => void;
  onOpenTrickDetail?: (trick: TrickItem) => void;
  initialGameId?: string | null;
  isProfileComplete?: boolean;
  onOpenCompleteProfile?: () => void;
}

export const OnlineGameOfSkate: React.FC<OnlineGameOfSkateProps> = ({
  onBack,
  userId,
  landedIds,
  markTricksLanded,
  onOpenAuth,
  onRegisterBackHandler,
  onOpenTrickDetail,
  initialGameId = null,
  isProfileComplete = true,
  onOpenCompleteProfile,
}) => {
  const { t, getLevelName, getFamilyLabel, getTrickDescription } = useLanguage();
  const { effectiveLevelMap, getEffectiveLevel } = useCommunityLevels();
  const [games, setGames] = useState<OnlineGameRecord[]>([]);
  const [friends, setFriends] = useState<ProfileItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const [invitingFriend, setInvitingFriend] = useState<ProfileItem | null>(null);
  const [inviteFilters, setInviteFilters] = useState<TrickFilters>(createDefaultFilters);
  const [sendingInvite, setSendingInvite] = useState(false);
  const [inviteLinksByGame, setInviteLinksByGame] = useState<
    Record<string, GameInviteRow>
  >({});

  const [selectedGameId, setSelectedGameId] = useState<string | null>(
    initialGameId || null
  );
  const [activeGame, setActiveGame] = useState<OnlineGameRecord | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [showAbandonConfirm, setShowAbandonConfirm] = useState(false);

  const [messages, setMessages] = useState<GameMessageRecord[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const [selectedDeckIds, setSelectedDeckIds] = useState<Set<number>>(new Set());
  const [savingDeck, setSavingDeck] = useState(false);
  const [deckSaved, setDeckSaved] = useState(false);

  const [mySetupFilters, setMySetupFilters] = useState<TrickFilters>(createDefaultFilters);
  const setupSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const setupInitGameIdRef = useRef<string | null>(null);

  const summarizeFilters = useCallback(
    (f?: SerializedFilters | null): string => {
      if (!f) return '';
      const levels = f.levels || [];
      const stances = f.stances || [];
      const families = f.families || [];

      const lvlText =
        levels.length === LEVELS.length
          ? t.gosOnline.allLevels
          : levels.length === 1
            ? t.gosOnline.levelSingle(levels[0], getLevelName(levels[0]))
            : levels.length === 2
              ? levels.map((l) => getLevelName(l)).join(', ')
              : t.gosOnline.levelsCount(levels.length);

      const stText =
        stances.length === STANCES.length
          ? t.gosOnline.allStances
          : stances.map((s) => t.stances[s]).join('/');

      const famText =
        families.length === FAMILIES.length
          ? t.gosOnline.allFamilies
          : t.gosOnline.familiesCount(families.length);

      return `${lvlText} · ${stText} · ${famText}`;
    },
    [t, getLevelName]
  );

  useEffect(() => {
    if (!onRegisterBackHandler) return;
    onRegisterBackHandler(() => {
      if (showAbandonConfirm) {
        setShowAbandonConfirm(false);
        return true;
      }
      if (selectedGameId) {
        setSelectedGameId(null);
        setActiveGame(null);
        return true;
      }
      if (invitingFriend) {
        setInvitingFriend(null);
        return true;
      }
      return false;
    });
    return () => onRegisterBackHandler(null);
  }, [onRegisterBackHandler, showAbandonConfirm, selectedGameId, invitingFriend]);

  useEffect(() => {
    const iv = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(iv);
  }, []);

  const loadLobby = useCallback(
    async (uid: string) => {
      setErrorMsg(null);
      try {
        const [gList, fList] = await Promise.all([
          listMyOnlineGames(uid),
          getFriendshipsData(uid),
        ]);
        setGames(gList);
        setFriends(
          fList.filter((f) => f.status === 'accepted' && f.profile).map((f) => f.profile!)
        );
      } catch (err) {
        setErrorMsg(formatError(err, t.gosOnline.loadingGames));
      } finally {
        setLoading(false);
      }
    },
    [t.gosOnline.loadingGames]
  );

  useEffect(() => {
    if (!userId) {
      setLoading(false);
      return;
    }
    loadLobby(userId);

    const channel = supabase
      .channel(`skuffle-games-lobby-${userId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'games' },
        () => {
          loadLobby(userId);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, loadLobby]);

  useEffect(() => {
    if (!userId) return;
    const toExpire = games.filter(
      (g) => g.status === 'waiting' && new Date(g.expires_at).getTime() <= nowMs
    );
    if (toExpire.length === 0) return;

    for (const g of toExpire) {
      updateOnlineGameStatus(g.id, 'expired')
        .then((updated) => {
          setGames((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
          setActiveGame((prev) => (prev && prev.id === updated.id ? updated : prev));
        })
        .catch(() => {
          // Ignore race
        });
    }
  }, [games, nowMs, userId]);

  useEffect(() => {
    if (!selectedGameId || !userId) return;
    let mounted = true;

    async function loadGameAndChat() {
      try {
        const [g, msgs] = await Promise.all([
          fetchOnlineGameById(selectedGameId!),
          fetchGameMessages(selectedGameId!),
        ]);
        if (!mounted) return;
        setActiveGame(g);
        setMessages(msgs);
        if (g?.status === 'finished') {
          const myIds = g.host_id === userId ? g.host_landed_ids : g.guest_landed_ids;
          setSelectedDeckIds(new Set(myIds || []));
          setDeckSaved(false);
        }
      } catch (err) {
        if (mounted) setErrorMsg(formatError(err, t.gosOnline.loadingGames));
      }
    }
    loadGameAndChat();

    const gameChannel = supabase
      .channel(`skuffle-game-${selectedGameId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'games',
          filter: `id=eq.${selectedGameId}`,
        },
        async () => {
          try {
            const fresh = await fetchOnlineGameById(selectedGameId);
            if (!mounted || !fresh) return;
            setActiveGame(fresh);
            setGames((prev) => prev.map((x) => (x.id === fresh.id ? fresh : x)));
          } catch {
            // Keep existing state on transient error
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'game_messages',
          filter: `game_id=eq.${selectedGameId}`,
        },
        (payload: { new: GameMessageRecord }) => {
          if (!mounted) return;
          const msg = payload.new;
          setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
          if (msg.sender_id !== userId) {
            playChatMessage();
          }
        }
      )
      .subscribe();

    return () => {
      mounted = false;
      supabase.removeChannel(gameChannel);
    };
  }, [selectedGameId, userId, t.gosOnline.loadingGames]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const prevSoundSnapshotRef = useRef<{
    id: string;
    hostLetters: number;
    guestLetters: number;
    status: string;
    trickId: number | null;
  } | null>(null);

  useEffect(() => {
    if (!activeGame || !userId) {
      prevSoundSnapshotRef.current = null;
      return;
    }
    const prev = prevSoundSnapshotRef.current;
    if (!prev || prev.id !== activeGame.id) {
      prevSoundSnapshotRef.current = {
        id: activeGame.id,
        hostLetters: activeGame.host_letters,
        guestLetters: activeGame.guest_letters,
        status: activeGame.status,
        trickId: activeGame.current_trick_id,
      };
      return;
    }
    if (
      activeGame.status === 'active' &&
      activeGame.current_trick_id !== null &&
      activeGame.current_trick_id !== prev.trickId
    ) {
      playDrawReveal();
    }
    if (
      activeGame.host_letters > prev.hostLetters ||
      activeGame.guest_letters > prev.guestLetters
    ) {
      playLetterReceived();
    }
    if (activeGame.status === 'finished' && prev.status !== 'finished') {
      if (activeGame.winner_id === userId) playMatchWin();
      else playMatchLose();
    }
    prevSoundSnapshotRef.current = {
      id: activeGame.id,
      hostLetters: activeGame.host_letters,
      guestLetters: activeGame.guest_letters,
      status: activeGame.status,
      trickId: activeGame.current_trick_id,
    };
  }, [activeGame, userId]);

  useEffect(() => {
    if (activeGame?.status === 'finished' && userId) {
      const myIds =
        activeGame.host_id === userId ? activeGame.host_landed_ids : activeGame.guest_landed_ids;
      setSelectedDeckIds(new Set(myIds || []));
      setDeckSaved(false);
    }
  }, [activeGame?.status, activeGame?.id, userId]);

  useEffect(() => {
    if (!activeGame || !userId || activeGame.status !== 'setup') {
      setupInitGameIdRef.current = null;
      return;
    }
    if (setupInitGameIdRef.current === activeGame.id) return;
    setupInitGameIdRef.current = activeGame.id;
    const isHost = activeGame.host_id === userId;
    const savedMine = isHost ? activeGame.host_filters : activeGame.guest_filters;
    const source = savedMine || activeGame.filters;
    if (source) {
      setMySetupFilters(deserializeFilters({ ...source, deckMode: 'all' }));
    } else {
      setMySetupFilters(createDefaultFilters());
    }
  }, [activeGame, userId]);

  useEffect(() => {
    return () => {
      if (setupSyncTimerRef.current) clearTimeout(setupSyncTimerRef.current);
    };
  }, []);

  const handleMySetupFiltersChange = (next: TrickFilters) => {
    const cleanNext: TrickFilters = { ...next, deckMode: 'all' };
    setMySetupFilters(cleanNext);
    if (!activeGame || !userId || activeGame.status !== 'setup') return;

    const isHost = activeGame.host_id === userId;
    const serialized = serializeFilters(cleanNext);

    setActiveGame((prev) => {
      if (!prev || prev.id !== activeGame.id) return prev;
      return isHost
        ? { ...prev, host_filters: serialized, host_ready_to_start: false }
        : { ...prev, guest_filters: serialized, guest_ready_to_start: false };
    });

    if (setupSyncTimerRef.current) clearTimeout(setupSyncTimerRef.current);
    const gid = activeGame.id;
    setupSyncTimerRef.current = setTimeout(() => {
      updateSetupFilters(gid, serialized)
        .then((updated) => {
          setActiveGame((prev) => (prev && prev.id === updated.id ? updated : prev));
          setGames((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
        })
        .catch((err) => {
          setErrorMsg(formatError(err, t.common.loading));
        });
    }, 150);
  };

  const handleSetupReadyToggle = async (ready: boolean, finalPoolCount: number) => {
    if (!activeGame || !userId || activeGame.status !== 'setup') return;
    if (setupSyncTimerRef.current) {
      clearTimeout(setupSyncTimerRef.current);
      setupSyncTimerRef.current = null;
    }
    setActionBusy(true);
    setErrorMsg(null);
    try {
      const serialized = serializeFilters({ ...mySetupFilters, deckMode: 'all' });
      const updated = await setSetupReady(activeGame.id, ready, serialized, finalPoolCount);
      setActiveGame(updated);
      setGames((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
    } catch (err) {
      setErrorMsg(formatError(err, t.gosOnline.confirming));
    } finally {
      setActionBusy(false);
    }
  };

  const invitePool = useMemo(
    () => getPool(inviteFilters, landedIds, effectiveLevelMap),
    [inviteFilters, landedIds, effectiveLevelMap]
  );

  const handleSendInvite = async () => {
    if (!userId || !invitingFriend || invitePool.length === 0) return;
    setSendingInvite(true);
    setErrorMsg(null);
    try {
      const created = await createOnlineInvite(
        userId,
        invitingFriend.id,
        serializeFilters(inviteFilters)
      );
      setGames((prev) => [created, ...prev]);
      setInvitingFriend(null);
      setSelectedGameId(created.id);
      setActiveGame(created);
      try {
        const inv = await getOrCreateGameInvite('online_gos', created.id);
        setInviteLinksByGame((prev) => ({ ...prev, [created.id]: inv }));
      } catch {
        // Fallback: in-app invite still works
      }
    } catch (err) {
      setErrorMsg(formatError(err, t.gosOnline.sendingInvite));
    } finally {
      setSendingInvite(false);
    }
  };

  const handleAcceptInvite = async (game: OnlineGameRecord) => {
    setActionBusy(true);
    setErrorMsg(null);
    try {
      const updated = await acceptOnlineInvite(game.id);
      setGames((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
      setSelectedGameId(updated.id);
      setActiveGame(updated);
    } catch (err) {
      setErrorMsg(formatError(err, t.friends.accept));
    } finally {
      setActionBusy(false);
    }
  };

  const handleDeclineOrCancel = async (
    game: OnlineGameRecord,
    newStatus: 'declined' | 'cancelled'
  ) => {
    setActionBusy(true);
    setErrorMsg(null);
    try {
      const updated = await updateOnlineGameStatus(game.id, newStatus);
      setGames((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
      if (selectedGameId === updated.id) setActiveGame(updated);
    } catch (err) {
      setErrorMsg(formatError(err, t.common.cancel));
    } finally {
      setActionBusy(false);
    }
  };

  const handleRoll = async () => {
    if (!activeGame || !userId) return;
    setActionBusy(true);
    setErrorMsg(null);
    try {
      const filters = deserializeFilters(activeGame.filters);
      const poolIds = getPool({ ...filters, deckMode: 'all' }, undefined, effectiveLevelMap).map(
        (item) => item.id
      );
      const updated = await requestOnlineRoll(activeGame.id, poolIds);
      setActiveGame(updated);
      setGames((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
    } catch (err) {
      setErrorMsg(formatError(err, t.gosOnline.rolling));
    } finally {
      setActionBusy(false);
    }
  };

  const handleMark = async (result: 'hit' | 'miss') => {
    if (!activeGame || !userId) return;
    setActionBusy(true);
    setErrorMsg(null);
    try {
      const updated = await submitOnlineMark(activeGame.id, result);
      if (result === 'hit') playHit();
      else playMiss();
      setActiveGame(updated);
      setGames((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
    } catch (err) {
      setErrorMsg(formatError(err, t.common.loading));
    } finally {
      setActionBusy(false);
    }
  };

  const handleAbandon = async () => {
    if (!activeGame || !userId) return;
    setActionBusy(true);
    setErrorMsg(null);
    try {
      if (activeGame.status === 'setup') {
        const updated = await updateOnlineGameStatus(activeGame.id, 'cancelled');
        setActiveGame(updated);
        setGames((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
      } else {
        const opponentId =
          activeGame.host_id === userId ? activeGame.guest_id : activeGame.host_id;
        const updated = await updateOnlineGameStatus(activeGame.id, 'finished', opponentId);
        setActiveGame(updated);
        setGames((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
      }
      setShowAbandonConfirm(false);
    } catch (err) {
      setErrorMsg(formatError(err, t.gosOnline.abandonButton));
    } finally {
      setActionBusy(false);
    }
  };

  const handleRematch = async () => {
    if (!activeGame || !userId) return;
    const opponentId =
      activeGame.host_id === userId ? activeGame.guest_id : activeGame.host_id;
    setActionBusy(true);
    setErrorMsg(null);
    try {
      const created = await createOnlineInvite(userId, opponentId, activeGame.filters);
      setGames((prev) => [created, ...prev]);
      setSelectedGameId(created.id);
      setActiveGame(created);
    } catch (err) {
      setErrorMsg(formatError(err, t.gosOnline.rematch));
    } finally {
      setActionBusy(false);
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeGame || !userId || !chatInput.trim() || sendingMsg) return;
    setSendingMsg(true);
    setErrorMsg(null);
    try {
      const msg = await sendGameMessage(activeGame.id, userId, chatInput);
      setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      setChatInput('');
    } catch (err) {
      setErrorMsg(formatError(err, t.gosOnline.send));
    } finally {
      setSendingMsg(false);
    }
  };

  const handleSaveDeck = async () => {
    if (selectedDeckIds.size === 0) return;
    setSavingDeck(true);
    setErrorMsg(null);
    try {
      await markTricksLanded(Array.from(selectedDeckIds));
      setDeckSaved(true);
    } catch (err) {
      setErrorMsg(formatError(err, t.deck.saving));
    } finally {
      setSavingDeck(false);
    }
  };

  if (!userId) {
    return (
      <div className="w-full flex flex-col items-center min-h-screen p-6">
        <div className="w-full max-w-[720px] flex items-center justify-between mb-6">
          <button
            onClick={onBack}
            className="px-3.5 py-2 rounded-lg border-[1.5px] border-border bg-card text-muted-foreground text-[0.82rem] font-medium hover:border-primary hover:text-primary transition-all"
          >
            ← {t.common.back}
          </button>
          <h1 className="text-xl font-extrabold">{t.gosOnline.title}</h1>
          <div className="w-[76px]" />
        </div>
        <div className="w-full max-w-[720px] bg-card border border-border rounded-2xl p-8 text-center flex flex-col items-center gap-4">
          <span className="text-4xl">🌐</span>
          <h2 className="text-lg font-bold text-foreground">{t.gosOnline.signInTitle}</h2>
          <p className="text-xs text-muted-foreground max-w-sm">{t.gosOnline.signInDesc}</p>
          <button
            onClick={onOpenAuth}
            className="px-6 py-3 rounded-xl bg-primary text-primary-foreground text-sm font-bold"
          >
            {t.common.signInOrRegister}
          </button>
        </div>
      </div>
    );
  }

  // ===== Active / Setup / Waiting / Finished Game View =====
  if (selectedGameId && activeGame) {
    const isHost = activeGame.host_id === userId;
    const myProfile = isHost ? activeGame.host_profile : activeGame.guest_profile;
    const oppProfile = isHost ? activeGame.guest_profile : activeGame.host_profile;
    const oppName = playerLabel(oppProfile, undefined, t.common.skater);
    const myName = playerLabel(myProfile, userId, t.common.skater);
    const myLetters = isHost ? activeGame.host_letters : activeGame.guest_letters;
    const oppLetters = isHost ? activeGame.guest_letters : activeGame.host_letters;
    const myReady = isHost ? activeGame.host_ready_to_roll : activeGame.guest_ready_to_roll;
    const oppReady = isHost ? activeGame.guest_ready_to_roll : activeGame.host_ready_to_roll;
    const myMark = isHost ? activeGame.host_mark : activeGame.guest_mark;
    const oppMark = isHost ? activeGame.guest_mark : activeGame.host_mark;
    const myLandedInGame = isHost ? activeGame.host_landed_ids : activeGame.guest_landed_ids;
    const currentTrick =
      activeGame.current_trick_id !== null
        ? trickById.get(activeGame.current_trick_id) ?? null
        : null;
    const countdown = formatCountdown(activeGame.expires_at, nowMs);

    return (
      <div
        onPointerDown={() => unlockGameAudio()}
        className="w-full flex flex-col items-center min-h-screen p-5 pb-12"
      >
        <div className="w-full max-w-[740px] flex items-center justify-between mb-5 gap-2">
          <button
            onClick={() => {
              setSelectedGameId(null);
              setActiveGame(null);
            }}
            className="px-3.5 py-2 rounded-lg border-[1.5px] border-border bg-card text-muted-foreground text-[0.82rem] font-medium hover:border-primary hover:text-primary transition-all"
          >
            ← {t.common.back}
          </button>
          <div className="text-center">
            <h1 className="text-lg font-extrabold">{t.gosOnline.subTitleOnline}</h1>
            <p className="text-[0.72rem] text-muted-foreground">
              {activeGame.status === 'active'
                ? `${t.common.round} ${activeGame.round}${activeGame.tiebreak_round ? ' · Tiebreak' : ''}`
                : activeGame.status === 'setup'
                  ? t.gosOnline.setupStatus
                  : activeGame.status === 'waiting'
                    ? t.gosOnline.waitingStatus
                    : activeGame.status === 'finished'
                      ? t.gosOnline.finishedStatus
                      : activeGame.status === 'expired'
                        ? t.gosOnline.expiredStatus
                        : activeGame.status === 'declined'
                          ? t.gosOnline.declinedStatus
                          : t.gosOnline.cancelledStatus}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <SoundToggleButton />
            {(activeGame.status === 'active' || activeGame.status === 'setup') && (
              <button
                type="button"
                onClick={() => setShowAbandonConfirm(true)}
                className="px-2.5 py-2 rounded-lg border border-miss/40 bg-miss/10 text-miss text-[0.72rem] font-bold hover:bg-miss/20"
              >
                {activeGame.status === 'setup' ? t.gosOnline.cancelButton : t.gosOnline.abandonButton}
              </button>
            )}
          </div>
        </div>

        {showAbandonConfirm && (
          <div
            className="fixed inset-0 bg-black/75 z-[100] flex items-center justify-center p-4 backdrop-blur-[4px]"
            onClick={() => setShowAbandonConfirm(false)}
          >
            <div
              className="bg-card border border-border rounded-2xl w-full max-w-[360px] p-6 flex flex-col gap-4"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-base font-bold text-foreground">
                {activeGame.status === 'setup'
                  ? t.gosOnline.abandonTitleSetup
                  : t.gosOnline.abandonTitleActive}
              </h3>
              <p className="text-xs text-muted-foreground">
                {activeGame.status === 'setup'
                  ? t.gosOnline.abandonDescSetup
                  : t.gosOnline.abandonDescActive(oppName)}
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowAbandonConfirm(false)}
                  className="py-2.5 rounded-xl border border-border bg-surface2 text-foreground text-sm font-semibold"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={handleAbandon}
                  className="py-2.5 rounded-xl bg-miss text-white text-sm font-bold disabled:opacity-50"
                >
                  {activeGame.status === 'setup'
                    ? t.gosOnline.cancelButton
                    : t.gosOnline.abandonButton}
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="w-full max-w-[740px] flex flex-col gap-4">
          {errorMsg && (
            <div className="p-3 rounded-xl border border-miss/40 bg-miss/10 text-miss text-xs">
              <strong>{t.common.errorPrefix}</strong> {errorMsg}
            </div>
          )}

          {/* WAITING STATE */}
          {activeGame.status === 'waiting' && (
            <div className="bg-card border border-border rounded-2xl p-6 text-center flex flex-col items-center gap-3">
              <span className="text-3xl">⏳</span>
              <h2 className="text-base font-bold text-foreground">
                {isHost
                  ? t.gosOnline.waitingHostMsg(oppName)
                  : t.gosOnline.waitingGuestMsg(oppName)}
              </h2>
              <p className="text-xs text-muted-foreground">
                {summarizeFilters(activeGame.filters)}
              </p>
              <div className="text-2xl font-black text-primary font-mono">
                {countdown.expired ? t.gosOnline.expiredLabel : countdown.label}
              </div>
              {isHost ? (
                <div className="w-full flex flex-col items-center gap-3">
                  {inviteLinksByGame[activeGame.id] ? (
                    <InviteShareBox
                      token={inviteLinksByGame[activeGame.id].token}
                      mode="online_gos"
                      expiresAt={inviteLinksByGame[activeGame.id].expires_at}
                      onCancel={() => handleDeclineOrCancel(activeGame, 'cancelled')}
                      cancelBusy={actionBusy}
                    />
                  ) : (
                    <div className="flex items-center gap-2 flex-wrap justify-center">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const inv = await getOrCreateGameInvite('online_gos', activeGame.id);
                            setInviteLinksByGame((prev) => ({ ...prev, [activeGame.id]: inv }));
                          } catch {
                            // ignore
                          }
                        }}
                        className="px-4 py-2 rounded-xl bg-primary text-black text-xs font-extrabold"
                      >
                        📤 {t.invites.inviteByLinkButton}
                      </button>
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => handleDeclineOrCancel(activeGame, 'cancelled')}
                        className="px-5 py-2 rounded-xl border border-miss/40 bg-miss/10 text-miss text-xs font-bold disabled:opacity-50"
                      >
                        {t.gosOnline.cancelInvite}
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex gap-2.5">
                  <button
                    type="button"
                    disabled={actionBusy || countdown.expired}
                    onClick={() => handleAcceptInvite(activeGame)}
                    className="px-6 py-2.5 rounded-xl bg-hit text-black text-xs font-extrabold disabled:opacity-40"
                  >
                    {t.friends.accept}
                  </button>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => handleDeclineOrCancel(activeGame, 'declined')}
                    className="px-5 py-2.5 rounded-xl border border-miss/40 bg-miss/10 text-miss text-xs font-bold disabled:opacity-50"
                  >
                    {t.friends.decline}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* EXPIRED / DECLINED / CANCELLED */}
          {(activeGame.status === 'expired' ||
            activeGame.status === 'declined' ||
            activeGame.status === 'cancelled') && (
            <div className="bg-card border border-border rounded-2xl p-6 text-center flex flex-col items-center gap-3">
              <p className="text-sm font-bold text-foreground">
                {activeGame.status === 'expired'
                  ? t.gosOnline.expiredLong
                  : activeGame.status === 'declined'
                    ? t.gosOnline.declinedLong
                    : t.gosOnline.cancelledLong}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedGameId(null);
                  setActiveGame(null);
                }}
                className="px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-xs font-bold"
              >
                {t.gosOnline.backToLobby}
              </button>
            </div>
          )}

          {/* SETUP PHASE */}
          {activeGame.status === 'setup' && (() => {
            const mySerialized = serializeFilters({ ...mySetupFilters, deckMode: 'all' });
            const oppSaved = isHost ? activeGame.guest_filters : activeGame.host_filters;
            const oppSerialized = oppSaved || activeGame.filters;
            const intersection = intersectSerializedFilters(mySerialized, oppSerialized);
            const finalPool = getPool(deserializeFilters(intersection), undefined, effectiveLevelMap);
            const myReadyStart = Boolean(
              isHost ? activeGame.host_ready_to_start : activeGame.guest_ready_to_start
            );
            const oppReadyStart = Boolean(
              isHost ? activeGame.guest_ready_to_start : activeGame.host_ready_to_start
            );

            return (
              <>
                <div className="bg-card border border-border rounded-2xl p-4 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                      {t.gosOnline.bothFiltersTitle}
                    </span>
                    <span
                      className={`text-xs font-extrabold px-2.5 py-0.5 rounded-full border ${
                        finalPool.length === 0
                          ? 'border-miss/50 bg-miss/10 text-miss'
                          : 'border-[#A3FF12]/50 bg-[#A3FF12]/10 text-[#A3FF12]'
                      }`}
                    >
                      {t.gosOnline.finalPoolCount(finalPool.length)}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <div
                      className={`p-3 rounded-xl border ${
                        myReadyStart ? 'border-hit/50 bg-hit/10' : 'border-border bg-surface2'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 font-bold text-foreground mb-1">
                        <span>{t.gosOnline.youWithLabel(myName)}</span>
                        <span className={myReadyStart ? 'text-hit' : 'text-muted-foreground'}>
                          {myReadyStart ? t.gosOnline.readyBadge : t.gosOnline.editingBadge}
                        </span>
                      </div>
                      <p className="text-muted-foreground leading-snug">
                        {summarizeFilters(mySerialized)}
                      </p>
                    </div>

                    <div
                      className={`p-3 rounded-xl border ${
                        oppReadyStart ? 'border-hit/50 bg-hit/10' : 'border-border bg-surface2'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 font-bold text-foreground mb-1">
                        <span>{oppName}</span>
                        <span className={oppReadyStart ? 'text-hit' : 'text-muted-foreground'}>
                          {oppReadyStart ? t.gosOnline.readyBadge : t.gosOnline.editingBadge}
                        </span>
                      </div>
                      <p className="text-muted-foreground leading-snug">
                        {summarizeFilters(oppSerialized)}
                      </p>
                    </div>
                  </div>

                  {finalPool.length === 0 && (
                    <div className="p-3 rounded-xl border border-miss/50 bg-miss/10 text-miss text-xs font-bold text-center">
                      {t.gosOnline.emptyIntersection}
                    </div>
                  )}

                  {myReadyStart ? (
                    <div className="flex flex-col sm:flex-row gap-2">
                      <div className="flex-1 py-3 px-4 rounded-xl border border-primary/40 bg-primary/10 text-primary text-xs font-bold text-center">
                        {t.gosOnline.waitingStartMsg(oppName)}
                      </div>
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => handleSetupReadyToggle(false, finalPool.length)}
                        className="px-4 py-3 rounded-xl border border-border bg-surface2 text-foreground text-xs font-bold hover:border-primary disabled:opacity-50"
                      >
                        {t.gosOnline.undoEditFilters}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={actionBusy || finalPool.length === 0}
                      onClick={() => handleSetupReadyToggle(true, finalPool.length)}
                      className="w-full py-3.5 rounded-xl bg-[#A3FF12] text-black text-sm font-extrabold hover:opacity-90 disabled:opacity-35 disabled:cursor-not-allowed"
                    >
                      {actionBusy
                        ? t.gosOnline.confirming
                        : t.gosOnline.startGameButton(finalPool.length)}
                    </button>
                  )}
                </div>

                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-muted-foreground px-1">
                    {t.gosOnline.yourFiltersHint}
                  </span>
                  <FilterPanel
                    filters={mySetupFilters}
                    onChange={handleMySetupFiltersChange}
                    isLoggedIn
                    landedCount={landedIds.size}
                    showDeckMode={false}
                  />
                </div>

                <div className="bg-card border border-border rounded-2xl p-4 flex flex-col gap-3">
                  <div className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                    {t.gosOnline.chatTitleSetup}
                  </div>
                  <div className="max-h-[180px] overflow-y-auto flex flex-col gap-2 pr-1">
                    {messages.length === 0 ? (
                      <p className="text-xs text-muted-foreground text-center py-3">
                        {t.gosOnline.chatEmptySetup}
                      </p>
                    ) : (
                      messages.map((m) => {
                        const mine = m.sender_id === userId;
                        return (
                          <div
                            key={m.id}
                            className={`flex flex-col max-w-[82%] px-3 py-2 rounded-xl text-xs ${
                              mine
                                ? 'self-end bg-primary/20 border border-primary/40 text-foreground'
                                : 'self-start bg-surface2 border border-border text-foreground'
                            }`}
                          >
                            <span className="text-[0.65rem] text-muted-foreground font-semibold mb-0.5">
                              {mine ? t.common.you : oppName}
                            </span>
                            <span className="break-words">{m.body}</span>
                          </div>
                        );
                      })
                    )}
                    <div ref={chatEndRef} />
                  </div>
                  <form onSubmit={handleSendChat} className="flex gap-2">
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder={t.gosOnline.chatPlaceholder}
                      maxLength={500}
                      className="flex-1 px-3 py-2 rounded-xl border border-border bg-surface2 text-foreground text-xs focus:border-primary outline-none"
                    />
                    <button
                      type="submit"
                      disabled={sendingMsg || !chatInput.trim()}
                      className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold disabled:opacity-40"
                    >
                      {t.gosOnline.send}
                    </button>
                  </form>
                </div>
              </>
            );
          })()}

          {/* ACTIVE / FINISHED STATE */}
          {(activeGame.status === 'active' || activeGame.status === 'finished') && (
            <>
              <div className="grid grid-cols-2 gap-3">
                {[
                  {
                    label: myName,
                    stance: formatSkaterStance(myProfile?.stance),
                    letters: myLetters,
                    isMe: true,
                    winner: activeGame.winner_id === userId,
                  },
                  {
                    label: oppName,
                    stance: formatSkaterStance(oppProfile?.stance),
                    letters: oppLetters,
                    isMe: false,
                    winner: activeGame.winner_id !== null && activeGame.winner_id !== userId,
                  },
                ].map((side) => {
                  const atRisk = side.letters === 4 && activeGame.status === 'active';
                  return (
                    <div
                      key={side.label}
                      className={`p-3.5 rounded-2xl border flex flex-col gap-2 ${
                        side.winner
                          ? 'bg-[#A3FF12]/10 border-[#A3FF12]'
                          : atRisk
                            ? 'bg-miss/10 border-miss/50'
                            : 'bg-card border-border'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold text-foreground truncate">
                          {side.winner ? '🏆 ' : ''}
                          {side.isMe ? t.gosOnline.youWithLabel(side.label) : side.label}
                        </span>
                        {side.stance && (
                          <span className="text-[0.65rem] text-muted-foreground shrink-0">
                            {side.stance}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1">
                        {SKATE.map((l, idx) => (
                          <span
                            key={l}
                            className={`w-6 h-6 rounded border text-[0.7rem] font-black flex items-center justify-center ${
                              idx < side.letters
                                ? 'border-miss bg-miss/15 text-miss'
                                : 'border-border bg-surface2 text-[#444]'
                            }`}
                          >
                            {l}
                          </span>
                        ))}
                      </div>
                      {atRisk && (
                        <span className="text-[0.66rem] text-miss font-bold animate-pulse">
                          {t.gosLocal.atRisk}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              {activeGame.tiebreak_round && activeGame.status === 'active' && (
                <div className="p-2.5 rounded-xl border border-amateur3/50 bg-amateur3/10 text-amateur3 text-xs font-bold text-center">
                  {t.gosOnline.tiebreakNotice}
                </div>
              )}

              {activeGame.status === 'active' && (
                <div className="bg-card border border-border rounded-2xl p-5 flex flex-col items-center gap-3 text-center">
                  {!currentTrick ? (
                    <>
                      <p className="text-sm font-bold text-foreground">
                        {t.gosOnline.roundRollPrompt(activeGame.round)}
                      </p>
                      <div className="text-xs text-muted-foreground">
                        {t.gosOnline.readyStatusLine(oppName, myReady, oppReady)}
                      </div>
                      {myReady ? (
                        <div className="w-full py-3.5 rounded-xl border border-primary/40 bg-primary/10 text-primary text-sm font-bold">
                          {t.gosOnline.waitingOpponentRoll(oppName)}
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={handleRoll}
                          className="w-full py-3.5 rounded-xl bg-primary text-primary-foreground text-base font-extrabold hover:opacity-90 disabled:opacity-50"
                        >
                          {actionBusy ? t.gosOnline.rolling : t.gosOnline.rollTrick}
                        </button>
                      )}
                    </>
                  ) : (
                    (() => {
                      const effectiveLevel = getEffectiveLevel(currentTrick);
                      return (
                    <>
                      <div className="flex flex-wrap items-center justify-center gap-1.5">
                        <span
                          className={`text-[0.7rem] font-semibold uppercase tracking-[0.08em] px-2.5 py-[3px] rounded-[20px] border border-current ${LEVEL_STYLES[effectiveLevel].text} ${LEVEL_STYLES[effectiveLevel].border}`}
                        >
                          {t.trickList.levelHeader(
                            effectiveLevel,
                            getLevelName(effectiveLevel)
                          )}
                        </span>
                        <CommunityLevelBadge trick={currentTrick} />
                        <span className="text-[0.7rem] font-semibold uppercase tracking-[0.08em] px-2.5 py-[3px] rounded-[20px] border border-border text-foreground bg-surface2">
                          {t.stances[currentTrick.stance]}
                        </span>
                        <span className="text-[0.7rem] font-semibold uppercase tracking-[0.08em] px-2.5 py-[3px] rounded-[20px] border border-[#A3FF12]/40 text-[#A3FF12]">
                          {getFamilyLabel(currentTrick.family)}
                        </span>
                      </div>
                      <div className="text-[1.85rem] font-extrabold text-foreground leading-tight">
                        {currentTrick.name}
                      </div>
                      {getTrickDescription(currentTrick) && (
                        <p className="text-xs text-muted-foreground leading-relaxed max-w-[560px]">
                          {getTrickDescription(currentTrick)}
                        </p>
                      )}
                      <TrickReportDescriptionControl
                        trick={currentTrick}
                        isLoggedIn={Boolean(userId)}
                        onOpenAuth={onOpenAuth}
                      />
                      <TrickLevelVoteControl
                        trick={currentTrick}
                        isLoggedIn={Boolean(userId)}
                        onOpenAuth={onOpenAuth}
                      />
                      <TrickVideoButtons trick={currentTrick} />
                      {onOpenTrickDetail && (
                        <button
                          type="button"
                          onClick={() => onOpenTrickDetail(currentTrick)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-primary/40 bg-primary/10 text-primary text-[0.76rem] font-semibold hover:bg-primary/20 transition-all"
                        >
                          🎬 {t.proofVideos.openDetailButton}
                        </button>
                      )}

                      <div className="w-full pt-2 border-t border-border flex flex-col gap-2">
                        {myMark === null ? (
                          <div className="grid grid-cols-2 gap-3">
                            <button
                              type="button"
                              disabled={actionBusy}
                              onClick={() => handleMark('hit')}
                              className="py-3 rounded-xl border-2 border-hit bg-hit/10 text-hit text-sm font-bold hover:bg-hit/20 disabled:opacity-50"
                            >
                              {t.gosSolo.landedIt}
                            </button>
                            <button
                              type="button"
                              disabled={actionBusy}
                              onClick={() => handleMark('miss')}
                              className="py-3 rounded-xl border-2 border-miss bg-miss/10 text-miss text-sm font-bold hover:bg-miss/20 disabled:opacity-50"
                            >
                              {t.gosSolo.missedIt}
                            </button>
                          </div>
                        ) : (
                          <div className="text-xs font-bold text-muted-foreground">
                            {t.gosOnline.youMarked}{' '}
                            <span className={myMark === 'hit' ? 'text-hit' : 'text-miss'}>
                              {myMark === 'hit' ? t.gosOnline.markedHit : t.gosOnline.markedMiss}
                            </span>{' '}
                            ·{' '}
                            {oppMark
                              ? t.gosOnline.opponentMarked(oppName)
                              : t.gosOnline.waitingOpponentMark(oppName)}
                          </div>
                        )}
                      </div>
                    </>
                      );
                    })()
                  )}
                </div>
              )}

              {activeGame.status === 'finished' && (
                <div className="bg-card border-2 border-[#A3FF12] rounded-2xl p-5 flex flex-col items-center gap-3 text-center">
                  <span className="text-3xl">🏆</span>
                  <h2 className="text-xl font-black text-[#A3FF12]">
                    {activeGame.winner_id === userId
                      ? t.gosOnline.youWon
                      : t.gosOnline.opponentWon(oppName)}
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    {t.common.roundsPlayed(activeGame.round)}
                  </p>

                  {myLandedInGame.length > 0 && (
                    <div className="w-full text-left bg-surface2 border border-border rounded-xl p-4 flex flex-col gap-2.5 mt-1">
                      <span className="text-xs font-bold text-foreground">
                        {t.deck.saveToMyDeck}
                      </span>
                      <div className="flex flex-col gap-1.5 max-h-[180px] overflow-y-auto pr-1">
                        {Array.from(new Set(myLandedInGame)).map((tid) => {
                          const trick = trickById.get(tid);
                          if (!trick) return null;
                          return (
                            <label
                              key={tid}
                              className="flex items-center justify-between gap-2 text-xs cursor-pointer"
                            >
                              <span className="flex items-center gap-2">
                                <input
                                  type="checkbox"
                                  disabled={deckSaved}
                                  checked={selectedDeckIds.has(tid)}
                                  onChange={() => {
                                    setSelectedDeckIds((prev) => {
                                      const next = new Set(prev);
                                      if (next.has(tid)) next.delete(tid);
                                      else next.add(tid);
                                      return next;
                                    });
                                  }}
                                  className="accent-[#A3FF12]"
                                />
                                <span className="text-foreground font-medium">{trick.name}</span>
                              </span>
                              {landedIds.has(tid) && (
                                <span className="text-[0.65rem] text-hit">
                                  {t.deck.alreadyInDeck}
                                </span>
                              )}
                            </label>
                          );
                        })}
                      </div>
                      {deckSaved ? (
                        <div className="text-xs font-bold text-hit text-center">
                          {t.deck.savedToMyDeck}
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={savingDeck || selectedDeckIds.size === 0}
                          onClick={handleSaveDeck}
                          className="w-full py-2 rounded-lg bg-hit text-black text-xs font-extrabold disabled:opacity-40"
                        >
                          {savingDeck
                            ? t.deck.saving
                            : t.deck.confirmSaveToDeck(selectedDeckIds.size)}
                        </button>
                      )}
                    </div>
                  )}

                  <div className="w-full grid grid-cols-2 gap-2.5 mt-1">
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={handleRematch}
                      className="py-3 rounded-xl bg-primary text-primary-foreground text-xs font-bold disabled:opacity-50"
                    >
                      {t.gosOnline.rematch}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedGameId(null);
                        setActiveGame(null);
                      }}
                      className="py-3 rounded-xl border border-border bg-surface2 text-foreground text-xs font-bold"
                    >
                      {t.common.back}
                    </button>
                  </div>
                </div>
              )}

              {/* LIVE CHAT */}
              <div className="bg-card border border-border rounded-2xl p-4 flex flex-col gap-3">
                <div className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                  {t.gosOnline.chatTitle}
                </div>
                <div className="max-h-[200px] overflow-y-auto flex flex-col gap-2 pr-1">
                  {messages.length === 0 ? (
                    <p className="text-xs text-muted-foreground text-center py-3">
                      {t.gosOnline.chatEmpty}
                    </p>
                  ) : (
                    messages.map((m) => {
                      const mine = m.sender_id === userId;
                      return (
                        <div
                          key={m.id}
                          className={`flex flex-col max-w-[82%] px-3 py-2 rounded-xl text-xs ${
                            mine
                              ? 'self-end bg-primary/20 border border-primary/40 text-foreground'
                              : 'self-start bg-surface2 border border-border text-foreground'
                          }`}
                        >
                          <span className="text-[0.65rem] text-muted-foreground font-semibold mb-0.5">
                            {mine ? t.common.you : oppName}
                          </span>
                          <span className="break-words">{m.body}</span>
                        </div>
                      );
                    })
                  )}
                  <div ref={chatEndRef} />
                </div>
                <form onSubmit={handleSendChat} className="flex gap-2">
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder={t.gosOnline.chatPlaceholder}
                    maxLength={500}
                    className="flex-1 px-3 py-2 rounded-xl border border-border bg-surface2 text-foreground text-xs focus:border-primary outline-none"
                  />
                  <button
                    type="submit"
                    disabled={sendingMsg || !chatInput.trim()}
                    className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold disabled:opacity-40"
                  >
                    {t.gosOnline.send}
                  </button>
                </form>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  // ===== Invite Filter Picker View =====
  if (invitingFriend) {
    const friendName = playerLabel(invitingFriend, undefined, t.common.skater);
    return (
      <div className="w-full flex flex-col items-center min-h-screen p-6">
        <div className="w-full max-w-[740px] flex items-center justify-between mb-5">
          <button
            onClick={() => setInvitingFriend(null)}
            className="px-3.5 py-2 rounded-lg border-[1.5px] border-border bg-card text-muted-foreground text-[0.82rem] font-medium hover:border-primary hover:text-primary"
          >
            ← {t.common.back}
          </button>
          <h1 className="text-lg font-extrabold">{t.gosOnline.inviteTitle(friendName)}</h1>
          <div className="w-[72px]" />
        </div>

        <div className="w-full max-w-[740px] flex flex-col gap-4">
          {errorMsg && (
            <div className="p-3 rounded-xl border border-miss/40 bg-miss/10 text-miss text-xs">
              <strong>{t.common.errorPrefix}</strong> {errorMsg}
            </div>
          )}

          <FilterPanel
            filters={inviteFilters}
            onChange={setInviteFilters}
            isLoggedIn
            landedCount={landedIds.size}
            showDeckMode={false}
          />

          <button
            type="button"
            disabled={sendingInvite || invitePool.length === 0}
            onClick={handleSendInvite}
            className="w-full py-4 rounded-xl bg-primary text-primary-foreground text-sm font-extrabold hover:opacity-90 disabled:opacity-40"
          >
            {sendingInvite
              ? t.gosOnline.sendingInvite
              : t.gosOnline.sendInviteButton(invitePool.length)}
          </button>
        </div>
      </div>
    );
  }

  // ===== Lobby View =====
  const activeGames = games.filter((g) => g.status === 'active' || g.status === 'setup');
  const incomingInvites = games.filter((g) => g.status === 'waiting' && g.guest_id === userId);
  const outgoingInvites = games.filter((g) => g.status === 'waiting' && g.host_id === userId);

  return (
    <div className="w-full flex flex-col items-center min-h-screen p-6">
      <div className="w-full max-w-[740px] flex items-center justify-between mb-5">
        <button
          onClick={onBack}
          className="px-3.5 py-2 rounded-lg border-[1.5px] border-border bg-card text-muted-foreground text-[0.82rem] font-medium hover:border-primary hover:text-primary transition-all"
        >
          ← {t.common.back}
        </button>
        <h1 className="text-xl font-extrabold">{t.gosOnline.title}</h1>
        <div className="w-[72px]" />
      </div>

      <div className="w-full max-w-[740px] flex flex-col gap-5">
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

        {errorMsg && (
          <div className="p-3.5 rounded-xl border border-miss/40 bg-miss/10 text-miss text-xs">
            <strong>{t.common.errorPrefix}</strong> {errorMsg}
          </div>
        )}

        {loading ? (
          <div className="bg-card border border-border rounded-2xl p-6 text-center text-muted-foreground text-sm">
            {t.gosOnline.loadingGames}
          </div>
        ) : (
          <>
            {activeGames.length > 0 && (
              <div className="bg-card border border-[#A3FF12]/50 rounded-2xl p-5 flex flex-col gap-3">
                <div className="text-xs font-semibold uppercase tracking-[0.08em] text-[#A3FF12]">
                  {t.gosOnline.activeGamesTitle(activeGames.length)}
                </div>
                {activeGames.map((g) => {
                  const isHost = g.host_id === userId;
                  const opp = isHost ? g.guest_profile : g.host_profile;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => {
                        setSelectedGameId(g.id);
                        setActiveGame(g);
                      }}
                      className="p-3.5 rounded-xl bg-surface2 border border-border hover:border-[#A3FF12] flex items-center justify-between gap-2 text-left transition-all"
                    >
                      <div>
                        <div className="text-sm font-bold text-foreground">
                          vs {playerLabel(opp, undefined, t.common.skater)}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {g.status === 'setup'
                            ? t.gosOnline.setupLabel
                            : `${t.common.round} ${g.round}`}{' '}
                          · {summarizeFilters(g.filters)}
                        </div>
                      </div>
                      <span className="text-xs font-bold text-[#A3FF12] shrink-0">
                        {t.gosOnline.resumeArrow}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {incomingInvites.length > 0 && (
              <div className="bg-card border border-primary/50 rounded-2xl p-5 flex flex-col gap-3">
                <div className="text-xs font-semibold uppercase tracking-[0.08em] text-primary">
                  {t.gosOnline.incomingInvitesTitle(incomingInvites.length)}
                </div>
                {incomingInvites.map((g) => {
                  const cd = formatCountdown(g.expires_at, nowMs);
                  return (
                    <div
                      key={g.id}
                      className="p-3.5 rounded-xl bg-surface2 border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <div className="text-sm font-bold text-foreground">
                          {t.gosOnline.invitedYou(playerLabel(g.host_profile, g.host_id, t.common.skater))}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {summarizeFilters(g.filters)} · {t.gosOnline.expiresIn(cd.label)}
                        </div>
                      </div>
                      <div className="flex gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={actionBusy || cd.expired || !isProfileComplete}
                          title={!isProfileComplete ? t.identity.battleGateReason : undefined}
                          onClick={() => handleAcceptInvite(g)}
                          className="px-3.5 py-2 rounded-lg bg-hit text-black text-xs font-extrabold disabled:opacity-40"
                        >
                          {t.friends.accept}
                        </button>
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => handleDeclineOrCancel(g, 'declined')}
                          className="px-3 py-2 rounded-lg border border-miss/40 bg-miss/10 text-miss text-xs font-bold disabled:opacity-40"
                        >
                          {t.friends.decline}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {outgoingInvites.length > 0 && (
              <div className="bg-card border border-border rounded-2xl p-5 flex flex-col gap-3">
                <div className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                  {t.gosOnline.outgoingInvitesTitle(outgoingInvites.length)}
                </div>
                {outgoingInvites.map((g) => {
                  const cd = formatCountdown(g.expires_at, nowMs);
                  return (
                    <div
                      key={g.id}
                      className="p-3.5 rounded-xl bg-surface2 border border-border flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="text-sm font-bold text-foreground">
                          {playerLabel(g.guest_profile, g.guest_id, t.common.skater)}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {t.gosOnline.waitingTime(cd.label)}
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            setSelectedGameId(g.id);
                            setActiveGame(g);
                            if (!inviteLinksByGame[g.id]) {
                              try {
                                const inv = await getOrCreateGameInvite('online_gos', g.id);
                                setInviteLinksByGame((prev) => ({ ...prev, [g.id]: inv }));
                              } catch {
                                // ignore
                              }
                            }
                          }}
                          className="px-3 py-1.5 rounded-lg bg-primary text-black text-xs font-bold"
                        >
                          {t.invites.resendLink}
                        </button>
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => handleDeclineOrCancel(g, 'cancelled')}
                          className="px-3 py-1.5 rounded-lg border border-miss/40 bg-miss/10 text-miss text-xs font-bold"
                        >
                          {t.gosOnline.cancelButton}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="bg-card border border-border rounded-2xl p-5 flex flex-col gap-3">
              <div className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                {t.gosOnline.inviteFriendTitle(friends.length)}
              </div>
              {friends.length === 0 ? (
                <p className="text-xs text-muted-foreground py-3 text-center">
                  {t.gosOnline.noFriendsToInvite}
                </p>
              ) : (
                friends.map((f) => {
                  const st = formatSkaterStance(f.stance);
                  return (
                    <div
                      key={f.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl bg-surface2 border border-border"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-foreground truncate">
                          {f.display_name || playerLabel(f, undefined, t.common.skater)}
                        </div>
                        <div className="text-xs text-muted-foreground truncate">
                          @{f.username}
                          {st ? ` · ${st}` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!isProfileComplete}
                        title={!isProfileComplete ? t.identity.battleGateReason : undefined}
                        onClick={() => {
                          setInviteFilters(createDefaultFilters());
                          setInvitingFriend(f);
                        }}
                        className="px-3.5 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-bold hover:opacity-90 disabled:opacity-40 shrink-0"
                      >
                        {t.gosOnline.inviteButton}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
