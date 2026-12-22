import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../supabase';
import {
  FAMILIES,
  FAMILY_LABELS,
  LEVELS,
  LEVEL_NAMES,
  LEVEL_STYLES,
  STANCES,
  STANCE_LABELS,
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

const SKATE = ['S', 'K', 'A', 'T', 'E'] as const;
const trickById = new Map<number, TrickItem>(TRICKS_DATA.map((t) => [t.id, t]));

const formatError = (err: unknown): string => {
  if (err && typeof err === 'object' && 'message' in err) {
    return String((err as { message: unknown }).message);
  }
  return 'Erro inesperado ao comunicar com o Supabase.';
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

const summarizeFilters = (f?: SerializedFilters | null): string => {
  if (!f) return 'Filtros padrão';
  const levels = f.levels || [];
  const stances = f.stances || [];
  const families = f.families || [];

  const lvlText =
    levels.length === LEVELS.length
      ? 'Todos os níveis'
      : levels.length <= 2
        ? levels.map((l) => LEVEL_NAMES[l]).join(', ')
        : `${levels.length} níveis`;

  const stText =
    stances.length === STANCES.length
      ? 'todas as bases'
      : stances.map((s) => STANCE_LABELS[s]).join('/');

  const famText =
    families.length === FAMILIES.length
      ? 'todas as categorias'
      : `${families.length} categorias`;

  return `${lvlText} · ${stText} · ${famText}`;
};

const playerLabel = (profile?: ProfileItem, fallbackId?: string): string => {
  if (profile?.username) return `@${profile.username}`;
  if (profile?.display_name) return profile.display_name;
  return fallbackId ? fallbackId.slice(0, 8) : 'Skatista';
};

interface OnlineGameOfSkateProps {
  onBack: () => void;
  userId: string | null;
  landedIds: Set<number>;
  markTricksLanded: (trickIds: number[]) => Promise<void>;
  onOpenAuth: () => void;
  onRegisterBackHandler?: (fn: (() => boolean) | null) => void;
}

export const OnlineGameOfSkate: React.FC<OnlineGameOfSkateProps> = ({
  onBack,
  userId,
  landedIds,
  markTricksLanded,
  onOpenAuth,
  onRegisterBackHandler,
}) => {
  const [games, setGames] = useState<OnlineGameRecord[]>([]);
  const [friends, setFriends] = useState<ProfileItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Invite creation state
  const [invitingFriend, setInvitingFriend] = useState<ProfileItem | null>(null);
  const [inviteFilters, setInviteFilters] = useState<TrickFilters>(createDefaultFilters);
  const [sendingInvite, setSendingInvite] = useState(false);

  // Active game view state
  const [selectedGameId, setSelectedGameId] = useState<string | null>(null);
  const [activeGame, setActiveGame] = useState<OnlineGameRecord | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [showAbandonConfirm, setShowAbandonConfirm] = useState(false);

  // Chat state
  const [messages, setMessages] = useState<GameMessageRecord[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // End-of-game Meu Deck sync
  const [selectedDeckIds, setSelectedDeckIds] = useState<Set<number>>(new Set());
  const [savingDeck, setSavingDeck] = useState(false);
  const [deckSaved, setDeckSaved] = useState(false);

  // Setup phase local editable copy of MY filters
  const [mySetupFilters, setMySetupFilters] = useState<TrickFilters>(createDefaultFilters);
  const setupSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const setupInitGameIdRef = useRef<string | null>(null);

  // Hardware back button handler (for modals / sub-views inside Online)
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

  // Countdown tick every second
  useEffect(() => {
    const iv = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(iv);
  }, []);

  const loadLobby = useCallback(async (uid: string) => {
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
      setErrorMsg(formatError(err));
    } finally {
      setLoading(false);
    }
  }, []);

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

  // Auto-expire waiting games when countdown finishes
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
          // Ignore race if opponent already updated it
        });
    }
  }, [games, nowMs, userId]);

  // Load selected game + messages + Realtime subscription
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
        if (mounted) setErrorMsg(formatError(err));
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
        }
      )
      .subscribe();

    return () => {
      mounted = false;
      supabase.removeChannel(gameChannel);
    };
  }, [selectedGameId, userId]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  useEffect(() => {
    if (activeGame?.status === 'finished' && userId) {
      const myIds =
        activeGame.host_id === userId ? activeGame.host_landed_ids : activeGame.guest_landed_ids;
      setSelectedDeckIds(new Set(myIds || []));
      setDeckSaved(false);
    }
  }, [activeGame?.status, activeGame?.id, userId]);

  // Initialize local editable copy of MY filters when entering setup for a game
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

    // Optimistically update my filters and drop my ready flag immediately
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
          setErrorMsg(formatError(err));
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
      setErrorMsg(formatError(err));
    } finally {
      setActionBusy(false);
    }
  };

  const invitePool = useMemo(
    () => getPool(inviteFilters, landedIds),
    [inviteFilters, landedIds]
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
    } catch (err) {
      setErrorMsg(formatError(err));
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
      setErrorMsg(formatError(err));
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
      setErrorMsg(formatError(err));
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
      const poolIds = getPool({ ...filters, deckMode: 'all' }).map((t) => t.id);
      const updated = await requestOnlineRoll(activeGame.id, poolIds);
      setActiveGame(updated);
      setGames((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
    } catch (err) {
      setErrorMsg(formatError(err));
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
      setActiveGame(updated);
      setGames((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
    } catch (err) {
      setErrorMsg(formatError(err));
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
      setErrorMsg(formatError(err));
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
      setErrorMsg(formatError(err));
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
      setErrorMsg(formatError(err));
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
      setErrorMsg(formatError(err));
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
            ← Voltar
          </button>
          <h1 className="text-xl font-extrabold">
            Game of Skate <span className="text-primary">Online</span>
          </h1>
          <div className="w-[76px]" />
        </div>
        <div className="w-full max-w-[720px] bg-card border border-border rounded-2xl p-8 text-center flex flex-col items-center gap-4">
          <span className="text-4xl">🌐</span>
          <h2 className="text-lg font-bold text-foreground">Entre para jogar Online 1x1</h2>
          <p className="text-xs text-muted-foreground max-w-sm">
            Convide amigos aceitos, sorteie manobras sincronizadas e converse no chat ao vivo durante a partida.
          </p>
          <button
            onClick={onOpenAuth}
            className="px-6 py-3 rounded-xl bg-primary text-primary-foreground text-sm font-bold"
          >
            Entrar / Criar Conta
          </button>
        </div>
      </div>
    );
  }

  // ===== Active / Waiting / Finished Game View =====
  if (selectedGameId && activeGame) {
    const isHost = activeGame.host_id === userId;
    const myProfile = isHost ? activeGame.host_profile : activeGame.guest_profile;
    const oppProfile = isHost ? activeGame.guest_profile : activeGame.host_profile;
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
      <div className="w-full flex flex-col items-center min-h-screen p-5 pb-12">
        <div className="w-full max-w-[740px] flex items-center justify-between mb-5">
          <button
            onClick={() => {
              // Back inside Online NEVER abandons an active game
              setSelectedGameId(null);
              setActiveGame(null);
            }}
            className="px-3.5 py-2 rounded-lg border-[1.5px] border-border bg-card text-muted-foreground text-[0.82rem] font-medium hover:border-primary hover:text-primary transition-all"
          >
            ← Voltar
          </button>
          <div className="text-center">
            <h1 className="text-lg font-extrabold">
              Online <span className="text-primary">1x1</span>
            </h1>
            <p className="text-[0.72rem] text-muted-foreground">
              {activeGame.status === 'active'
                ? `Rodada ${activeGame.round}${activeGame.tiebreak_round ? ' · Desempate' : ''}`
                : activeGame.status === 'setup'
                  ? 'Escolhendo filtros'
                  : activeGame.status === 'waiting'
                    ? 'Aguardando resposta'
                    : activeGame.status === 'finished'
                      ? 'Partida encerrada'
                      : activeGame.status === 'expired'
                        ? 'Convite expirado'
                        : activeGame.status === 'declined'
                          ? 'Convite recusado'
                          : 'Convite cancelado'}
            </p>
          </div>
          {activeGame.status === 'active' || activeGame.status === 'setup' ? (
            <button
              type="button"
              onClick={() => setShowAbandonConfirm(true)}
              className="px-2.5 py-2 rounded-lg border border-miss/40 bg-miss/10 text-miss text-[0.72rem] font-bold hover:bg-miss/20"
            >
              {activeGame.status === 'setup' ? 'Cancelar' : 'Abandonar'}
            </button>
          ) : (
            <div className="w-[72px]" />
          )}
        </div>

        {/* Abandon confirmation modal */}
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
                {activeGame.status === 'setup' ? 'Cancelar preparação?' : 'Abandonar partida ativa?'}
              </h3>
              <p className="text-xs text-muted-foreground">
                {activeGame.status === 'setup' ? (
                  <>
                    A partida será cancelada para os dois jogadores. Se quiser apenas sair e voltar depois, use o botão <strong>← Voltar</strong>.
                  </>
                ) : (
                  <>
                    Abandonar conta como <strong>derrota</strong> para você e vitória para {playerLabel(oppProfile)}. Se quiser apenas sair e voltar depois, use o botão <strong>← Voltar</strong>.
                  </>
                )}
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowAbandonConfirm(false)}
                  className="py-2.5 rounded-xl border border-border bg-surface2 text-foreground text-sm font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={handleAbandon}
                  className="py-2.5 rounded-xl bg-miss text-white text-sm font-bold disabled:opacity-50"
                >
                  Abandonar
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="w-full max-w-[740px] flex flex-col gap-4">
          {errorMsg && (
            <div className="p-3 rounded-xl border border-miss/40 bg-miss/10 text-miss text-xs">
              <strong>Erro:</strong> {errorMsg}
            </div>
          )}

          {/* WAITING STATE */}
          {activeGame.status === 'waiting' && (
            <div className="bg-card border border-border rounded-2xl p-6 text-center flex flex-col items-center gap-3">
              <span className="text-3xl">⏳</span>
              <h2 className="text-base font-bold text-foreground">
                {isHost
                  ? `Aguardando ${playerLabel(oppProfile)} aceitar...`
                  : `${playerLabel(oppProfile)} te chamou para um Game of Skate!`}
              </h2>
              <p className="text-xs text-muted-foreground">
                {summarizeFilters(activeGame.filters)}
              </p>
              <div className="text-2xl font-black text-primary font-mono">
                {countdown.expired ? 'Expirado' : countdown.label}
              </div>
              {isHost ? (
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => handleDeclineOrCancel(activeGame, 'cancelled')}
                  className="px-5 py-2.5 rounded-xl border border-miss/40 bg-miss/10 text-miss text-xs font-bold disabled:opacity-50"
                >
                  Cancelar convite
                </button>
              ) : (
                <div className="flex gap-2.5">
                  <button
                    type="button"
                    disabled={actionBusy || countdown.expired}
                    onClick={() => handleAcceptInvite(activeGame)}
                    className="px-6 py-2.5 rounded-xl bg-hit text-black text-xs font-extrabold disabled:opacity-40"
                  >
                    Aceitar
                  </button>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => handleDeclineOrCancel(activeGame, 'declined')}
                    className="px-5 py-2.5 rounded-xl border border-miss/40 bg-miss/10 text-miss text-xs font-bold disabled:opacity-50"
                  >
                    Recusar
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
                  ? 'Este convite expirou após 15 minutos.'
                  : activeGame.status === 'declined'
                    ? 'O convite foi recusado.'
                    : 'O convite foi cancelado.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedGameId(null);
                  setActiveGame(null);
                }}
                className="px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-xs font-bold"
              >
                Voltar ao Lobby
              </button>
            </div>
          )}

          {/* SETUP PHASE (both players pick filters + live intersection + chat) */}
          {activeGame.status === 'setup' && (() => {
            const mySerialized = serializeFilters({ ...mySetupFilters, deckMode: 'all' });
            const oppSaved = isHost ? activeGame.guest_filters : activeGame.host_filters;
            const oppSerialized = oppSaved || activeGame.filters;
            const intersection = intersectSerializedFilters(mySerialized, oppSerialized);
            const finalPool = getPool(deserializeFilters(intersection));
            const myReadyStart = Boolean(
              isHost ? activeGame.host_ready_to_start : activeGame.guest_ready_to_start
            );
            const oppReadyStart = Boolean(
              isHost ? activeGame.guest_ready_to_start : activeGame.host_ready_to_start
            );

            return (
              <>
                {/* Live summary comparison */}
                <div className="bg-card border border-border rounded-2xl p-4 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                      Filtros dos dois jogadores
                    </span>
                    <span
                      className={`text-xs font-extrabold px-2.5 py-0.5 rounded-full border ${
                        finalPool.length === 0
                          ? 'border-miss/50 bg-miss/10 text-miss'
                          : 'border-[#A3FF12]/50 bg-[#A3FF12]/10 text-[#A3FF12]'
                      }`}
                    >
                      {finalPool.length} manobras no pool final
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <div
                      className={`p-3 rounded-xl border ${
                        myReadyStart ? 'border-hit/50 bg-hit/10' : 'border-border bg-surface2'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 font-bold text-foreground mb-1">
                        <span>Você ({playerLabel(myProfile, userId)})</span>
                        <span className={myReadyStart ? 'text-hit' : 'text-muted-foreground'}>
                          {myReadyStart ? '✓ Pronto' : 'Editando...'}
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
                        <span>{playerLabel(oppProfile)}</span>
                        <span className={oppReadyStart ? 'text-hit' : 'text-muted-foreground'}>
                          {oppReadyStart ? '✓ Pronto' : 'Editando...'}
                        </span>
                      </div>
                      <p className="text-muted-foreground leading-snug">
                        {summarizeFilters(oppSerialized)}
                      </p>
                    </div>
                  </div>

                  {finalPool.length === 0 && (
                    <div className="p-3 rounded-xl border border-miss/50 bg-miss/10 text-miss text-xs font-bold text-center">
                      Nenhuma manobra passa nos filtros dos dois — afrouxem algum filtro
                    </div>
                  )}

                  {myReadyStart ? (
                    <div className="flex flex-col sm:flex-row gap-2">
                      <div className="flex-1 py-3 px-4 rounded-xl border border-primary/40 bg-primary/10 text-primary text-xs font-bold text-center">
                        ⏳ Esperando {playerLabel(oppProfile)} iniciar...
                      </div>
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => handleSetupReadyToggle(false, finalPool.length)}
                        className="px-4 py-3 rounded-xl border border-border bg-surface2 text-foreground text-xs font-bold hover:border-primary disabled:opacity-50"
                      >
                        Desfazer (editar filtros)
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
                        ? 'Confirmando...'
                        : `Iniciar game (${finalPool.length} manobras)`}
                    </button>
                  )}
                </div>

                {/* Only MY own FilterPanel (deckMode hidden on Online) */}
                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-muted-foreground px-1">
                    Seus filtros (alterar qualquer filtro cancela seu &quot;Pronto&quot; automaticamente):
                  </span>
                  <FilterPanel
                    filters={mySetupFilters}
                    onChange={handleMySetupFiltersChange}
                    isLoggedIn
                    landedCount={landedIds.size}
                    showDeckMode={false}
                  />
                </div>

                {/* Live Chat during setup */}
                <div className="bg-card border border-border rounded-2xl p-4 flex flex-col gap-3">
                  <div className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                    Chat ao vivo (combinar filtros)
                  </div>
                  <div className="max-h-[180px] overflow-y-auto flex flex-col gap-2 pr-1">
                    {messages.length === 0 ? (
                      <p className="text-xs text-muted-foreground text-center py-3">
                        Use o chat para combinar os filtros!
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
                              {mine ? 'Você' : playerLabel(oppProfile)}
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
                      placeholder="Escreva uma mensagem..."
                      maxLength={500}
                      className="flex-1 px-3 py-2 rounded-xl border border-border bg-surface2 text-foreground text-xs focus:border-primary outline-none"
                    />
                    <button
                      type="submit"
                      disabled={sendingMsg || !chatInput.trim()}
                      className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold disabled:opacity-40"
                    >
                      Enviar
                    </button>
                  </form>
                </div>
              </>
            );
          })()}

          {/* ACTIVE STATE */}
          {(activeGame.status === 'active' || activeGame.status === 'finished') && (
            <>
              {/* Scoreboard */}
              <div className="grid grid-cols-2 gap-3">
                {[
                  {
                    label: playerLabel(myProfile, userId),
                    stance: formatSkaterStance(myProfile?.stance),
                    letters: myLetters,
                    isMe: true,
                    winner: activeGame.winner_id === userId,
                  },
                  {
                    label: playerLabel(oppProfile),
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
                          {side.isMe ? `Você (${side.label})` : side.label}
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
                          ⚡ Em risco (4 letras)
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              {activeGame.tiebreak_round && activeGame.status === 'active' && (
                <div className="p-2.5 rounded-xl border border-amateur3/50 bg-amateur3/10 text-amateur3 text-xs font-bold text-center">
                  ⚡ Rodada extra de desempate! Quem errar sozinho perde.
                </div>
              )}

              {/* Active Round Controls */}
              {activeGame.status === 'active' && (
                <div className="bg-card border border-border rounded-2xl p-5 flex flex-col items-center gap-3 text-center">
                  {!currentTrick ? (
                    <>
                      <p className="text-sm font-bold text-foreground">
                        Rodada {activeGame.round}: os dois precisam apertar Sortear
                      </p>
                      <div className="text-xs text-muted-foreground">
                        Você: {myReady ? '✓ Pronto' : 'Aguardando'} · {playerLabel(oppProfile)}:{' '}
                        {oppReady ? '✓ Pronto' : 'Aguardando'}
                      </div>
                      {myReady ? (
                        <div className="w-full py-3.5 rounded-xl border border-primary/40 bg-primary/10 text-primary text-sm font-bold">
                          ⏳ Esperando {playerLabel(oppProfile)} apertar Sortear...
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={handleRoll}
                          className="w-full py-3.5 rounded-xl bg-primary text-primary-foreground text-base font-extrabold hover:opacity-90 disabled:opacity-50"
                        >
                          {actionBusy ? 'Sorteando...' : '🎲 Sortear manobra'}
                        </button>
                      )}
                    </>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center justify-center gap-1.5">
                        <span
                          className={`text-[0.7rem] font-semibold uppercase tracking-[0.08em] px-2.5 py-[3px] rounded-[20px] border border-current ${LEVEL_STYLES[currentTrick.level].text} ${LEVEL_STYLES[currentTrick.level].border}`}
                        >
                          Nível {currentTrick.level} · {currentTrick.level_name}
                        </span>
                        <span className="text-[0.7rem] font-semibold uppercase tracking-[0.08em] px-2.5 py-[3px] rounded-[20px] border border-border text-foreground bg-surface2">
                          {STANCE_LABELS[currentTrick.stance]}
                        </span>
                        <span className="text-[0.7rem] font-semibold uppercase tracking-[0.08em] px-2.5 py-[3px] rounded-[20px] border border-[#A3FF12]/40 text-[#A3FF12]">
                          {FAMILY_LABELS[currentTrick.family]}
                        </span>
                      </div>
                      <div className="text-[1.85rem] font-extrabold text-foreground leading-tight">
                        {currentTrick.name}
                      </div>
                      {currentTrick.description && (
                        <p className="text-xs text-muted-foreground leading-relaxed max-w-[560px]">
                          {currentTrick.description}
                        </p>
                      )}
                      <TrickVideoButtons trick={currentTrick} />

                      <div className="w-full pt-2 border-t border-border flex flex-col gap-2">
                        {myMark === null ? (
                          <div className="grid grid-cols-2 gap-3">
                            <button
                              type="button"
                              disabled={actionBusy}
                              onClick={() => handleMark('hit')}
                              className="py-3 rounded-xl border-2 border-hit bg-hit/10 text-hit text-sm font-bold hover:bg-hit/20 disabled:opacity-50"
                            >
                              ✓ Acertei
                            </button>
                            <button
                              type="button"
                              disabled={actionBusy}
                              onClick={() => handleMark('miss')}
                              className="py-3 rounded-xl border-2 border-miss bg-miss/10 text-miss text-sm font-bold hover:bg-miss/20 disabled:opacity-50"
                            >
                              ✗ Errei
                            </button>
                          </div>
                        ) : (
                          <div className="text-xs font-bold text-muted-foreground">
                            Você marcou:{' '}
                            <span className={myMark === 'hit' ? 'text-hit' : 'text-miss'}>
                              {myMark === 'hit' ? '✓ Acertou' : '✗ Errou'}
                            </span>{' '}
                            · {oppMark ? `${playerLabel(oppProfile)} já marcou!` : `Aguardando ${playerLabel(oppProfile)}...`}
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* FINISHED STATE */}
              {activeGame.status === 'finished' && (
                <div className="bg-card border-2 border-[#A3FF12] rounded-2xl p-5 flex flex-col items-center gap-3 text-center">
                  <span className="text-3xl">🏆</span>
                  <h2 className="text-xl font-black text-[#A3FF12]">
                    {activeGame.winner_id === userId
                      ? 'Você venceu!'
                      : `${playerLabel(oppProfile)} venceu!`}
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    {activeGame.round} rodadas jogadas
                  </p>

                  {myLandedInGame.length > 0 && (
                    <div className="w-full text-left bg-surface2 border border-border rounded-xl p-4 flex flex-col gap-2.5 mt-1">
                      <span className="text-xs font-bold text-foreground">
                        🛹 Salvar acertos no Meu Deck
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
                                <span className="text-[0.65rem] text-hit">Já no Deck</span>
                              )}
                            </label>
                          );
                        })}
                      </div>
                      {deckSaved ? (
                        <div className="text-xs font-bold text-hit text-center">
                          ✓ Salvo no Meu Deck!
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={savingDeck || selectedDeckIds.size === 0}
                          onClick={handleSaveDeck}
                          className="w-full py-2 rounded-lg bg-hit text-black text-xs font-extrabold disabled:opacity-40"
                        >
                          {savingDeck
                            ? 'Salvando...'
                            : `Confirmar no Meu Deck (${selectedDeckIds.size})`}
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
                      Revanche
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedGameId(null);
                        setActiveGame(null);
                      }}
                      className="py-3 rounded-xl border border-border bg-surface2 text-foreground text-xs font-bold"
                    >
                      Voltar
                    </button>
                  </div>
                </div>
              )}

              {/* LIVE CHAT */}
              <div className="bg-card border border-border rounded-2xl p-4 flex flex-col gap-3">
                <div className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                  Chat ao vivo
                </div>
                <div className="max-h-[200px] overflow-y-auto flex flex-col gap-2 pr-1">
                  {messages.length === 0 ? (
                    <p className="text-xs text-muted-foreground text-center py-3">
                      Nenhuma mensagem ainda. Mande um salve!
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
                            {mine ? 'Você' : playerLabel(oppProfile)}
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
                    placeholder="Escreva uma mensagem..."
                    maxLength={500}
                    className="flex-1 px-3 py-2 rounded-xl border border-border bg-surface2 text-foreground text-xs focus:border-primary outline-none"
                  />
                  <button
                    type="submit"
                    disabled={sendingMsg || !chatInput.trim()}
                    className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold disabled:opacity-40"
                  >
                    Enviar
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
    return (
      <div className="w-full flex flex-col items-center min-h-screen p-6">
        <div className="w-full max-w-[740px] flex items-center justify-between mb-5">
          <button
            onClick={() => setInvitingFriend(null)}
            className="px-3.5 py-2 rounded-lg border-[1.5px] border-border bg-card text-muted-foreground text-[0.82rem] font-medium hover:border-primary hover:text-primary"
          >
            ← Voltar
          </button>
          <h1 className="text-lg font-extrabold">
            Convidar <span className="text-primary">{playerLabel(invitingFriend)}</span>
          </h1>
          <div className="w-[72px]" />
        </div>

        <div className="w-full max-w-[740px] flex flex-col gap-4">
          {errorMsg && (
            <div className="p-3 rounded-xl border border-miss/40 bg-miss/10 text-miss text-xs">
              <strong>Erro:</strong> {errorMsg}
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
              ? 'Enviando convite...'
              : `Enviar convite (15 min) · ${invitePool.length} manobras`}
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
          ← Voltar
        </button>
        <h1 className="text-xl font-extrabold">
          Game of Skate <span className="text-primary">Online</span>
        </h1>
        <div className="w-[72px]" />
      </div>

      <div className="w-full max-w-[740px] flex flex-col gap-5">
        {errorMsg && (
          <div className="p-3.5 rounded-xl border border-miss/40 bg-miss/10 text-miss text-xs">
            <strong>Erro:</strong> {errorMsg}
          </div>
        )}

        {loading ? (
          <div className="bg-card border border-border rounded-2xl p-6 text-center text-muted-foreground text-sm">
            Carregando partidas...
          </div>
        ) : (
          <>
            {/* Active Games */}
            {activeGames.length > 0 && (
              <div className="bg-card border border-[#A3FF12]/50 rounded-2xl p-5 flex flex-col gap-3">
                <div className="text-xs font-semibold uppercase tracking-[0.08em] text-[#A3FF12]">
                  Partidas em andamento ({activeGames.length})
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
                          vs {playerLabel(opp)}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {g.status === 'setup' ? 'Em preparação (filtros)' : `Rodada ${g.round}`} ·{' '}
                          {summarizeFilters(g.filters)}
                        </div>
                      </div>
                      <span className="text-xs font-bold text-[#A3FF12] shrink-0">
                        Retomar →
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Incoming Invites */}
            {incomingInvites.length > 0 && (
              <div className="bg-card border border-primary/50 rounded-2xl p-5 flex flex-col gap-3">
                <div className="text-xs font-semibold uppercase tracking-[0.08em] text-primary">
                  Convites recebidos ({incomingInvites.length})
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
                          {playerLabel(g.host_profile, g.host_id)} te convidou
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {summarizeFilters(g.filters)} · Expira em {cd.label}
                        </div>
                      </div>
                      <div className="flex gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={actionBusy || cd.expired}
                          onClick={() => handleAcceptInvite(g)}
                          className="px-3.5 py-2 rounded-lg bg-hit text-black text-xs font-extrabold disabled:opacity-40"
                        >
                          Aceitar
                        </button>
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => handleDeclineOrCancel(g, 'declined')}
                          className="px-3 py-2 rounded-lg border border-miss/40 bg-miss/10 text-miss text-xs font-bold disabled:opacity-40"
                        >
                          Recusar
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Outgoing Waiting Invites */}
            {outgoingInvites.length > 0 && (
              <div className="bg-card border border-border rounded-2xl p-5 flex flex-col gap-3">
                <div className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                  Convites enviados ({outgoingInvites.length})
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
                          {playerLabel(g.guest_profile, g.guest_id)}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          Aguardando · {cd.label}
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedGameId(g.id);
                            setActiveGame(g);
                          }}
                          className="px-3 py-1.5 rounded-lg border border-border text-xs text-foreground hover:border-primary"
                        >
                          Abrir
                        </button>
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => handleDeclineOrCancel(g, 'cancelled')}
                          className="px-3 py-1.5 rounded-lg border border-miss/40 bg-miss/10 text-miss text-xs font-bold"
                        >
                          Cancelar
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Accepted Friends -> Invite */}
            <div className="bg-card border border-border rounded-2xl p-5 flex flex-col gap-3">
              <div className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                Convidar amigo ({friends.length})
              </div>
              {friends.length === 0 ? (
                <p className="text-xs text-muted-foreground py-3 text-center">
                  Adicione amigos na aba &quot;Conta / Amigos&quot; para jogar online 1x1.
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
                          {f.display_name || playerLabel(f)}
                        </div>
                        <div className="text-xs text-muted-foreground truncate">
                          @{f.username}
                          {st ? ` · ${st}` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setInviteFilters(createDefaultFilters());
                          setInvitingFriend(f);
                        }}
                        className="px-3.5 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-bold hover:opacity-90 shrink-0"
                      >
                        Convidar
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
