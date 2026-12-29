import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  LEVEL_STYLES,
  TRICKS_DATA,
  createDefaultFilters,
  getPool,
  type TrickFilters,
  type TrickItem,
} from '../data/tricks';
import {
  deleteSavedGame,
  deserializeFilters,
  serializeFilters,
  upsertSavedGame,
  type LocalGameSnapshot,
  type LocalPlayerSaved,
  type SavedGameRecord,
} from '../data/savedGames';
import { getFriendshipsData, type ProfileItem } from '../social';
import { FilterPanel } from './FilterPanel';
import { TrickVideoButtons } from './TrickVideoButtons';
import {
  CommunityLevelBadge,
  TrickLevelVoteControl,
  TrickReportDescriptionControl,
} from './TrickCommunityControls';
import { useCommunityLevels } from '../data/communityLevels';
import { useLanguage } from '../i18n';
import { SoundToggleButton } from './SoundToggleButton';
import {
  playDrawReveal,
  playHit,
  playLetterReceived,
  playMatchWin,
  playMiss,
  unlockGameAudio,
} from '../utils/gameSounds';

const SKATE = ['S', 'K', 'A', 'T', 'E'] as const;

type LocalPlayer = LocalPlayerSaved;
type LocalGosPhase = 'setup' | 'playing' | 'finished';
type GameSnapshot = LocalGameSnapshot;

const trickById = new Map<number, TrickItem>(TRICKS_DATA.map((t) => [t.id, t]));

interface LocalGameOfSkateProps {
  onBack: () => void;
  userId: string | null;
  landedIds: Set<number>;
  markTricksLanded: (trickIds: number[]) => Promise<void>;
  initialSavedGame?: SavedGameRecord | null;
  onSavedGamesChange?: () => void;
  onRegisterBackHandler?: (fn: (() => boolean) | null) => void;
  onOpenAuth?: () => void;
  onOpenTrickDetail?: (trick: TrickItem) => void;
}

export const LocalGameOfSkate: React.FC<LocalGameOfSkateProps> = ({
  onBack,
  userId,
  landedIds,
  markTricksLanded,
  initialSavedGame = null,
  onSavedGamesChange,
  onRegisterBackHandler,
  onOpenAuth = () => {},
  onOpenTrickDetail,
}) => {
  const { t, getLevelName, getFamilyLabel, getTrickDescription } = useLanguage();
  const { effectiveLevelMap, getEffectiveLevel } = useCommunityLevels();
  const isLoggedIn = Boolean(userId);
  const [currentSaveId, setCurrentSaveId] = useState<string>(
    () => initialSavedGame?.id || `local_${Date.now()}`
  );

  const [filters, setFilters] = useState<TrickFilters>(() =>
    initialSavedGame?.filters
      ? deserializeFilters(initialSavedGame.filters)
      : createDefaultFilters()
  );
  const [setupPlayers, setSetupPlayers] = useState<LocalPlayer[]>(() =>
    initialSavedGame?.local?.snapshot.players?.length
      ? initialSavedGame.local.snapshot.players
      : [
          { id: 'p1', name: t.gosLocal.skaterPlaceholder(1), letters: 0, isSelf: Boolean(userId) },
          { id: 'p2', name: t.gosLocal.skaterPlaceholder(2), letters: 0, isSelf: false },
        ]
  );

  const [friends, setFriends] = useState<ProfileItem[]>([]);
  const [friendsError, setFriendsError] = useState<string | null>(null);

  const [snapshot, setSnapshot] = useState<GameSnapshot>(() =>
    initialSavedGame?.local?.snapshot
      ? initialSavedGame.local.snapshot
      : {
          players: [],
          round: 0,
          currentTrickId: null,
          usedTrickIds: [],
          roundMarks: {},
          lettersAtRoundStart: {},
          myLandedTrickIds: [],
          eliminatedNotice: null,
          winnerIds: [],
          phase: 'setup',
        }
  );
  const [undoStack, setUndoStack] = useState<GameSnapshot[]>(
    () => initialSavedGame?.local?.undoStack || []
  );
  const [showExitConfirm, setShowExitConfirm] = useState(false);

  // End-of-game Meu Deck sync state
  const [selectedDeckIds, setSelectedDeckIds] = useState<Set<number>>(new Set());
  const [savingDeck, setSavingDeck] = useState(false);
  const [deckSaved, setDeckSaved] = useState(false);
  const [deckSaveError, setDeckSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) {
      setFriends([]);
      return;
    }
    getFriendshipsData(userId)
      .then((list) => {
        const accepted = list
          .filter((f) => f.status === 'accepted' && f.profile)
          .map((f) => f.profile!);
        setFriends(accepted);
      })
      .catch((err: unknown) => {
        const msg =
          err && typeof err === 'object' && 'message' in err
            ? String((err as { message: unknown }).message)
            : t.common.loading;
        setFriendsError(msg);
      });
  }, [userId, t.common.loading]);

  // Remove from saved games when finished
  useEffect(() => {
    if (snapshot.phase === 'finished') {
      deleteSavedGame(currentSaveId);
      onSavedGamesChange?.();
    }
  }, [snapshot.phase, currentSaveId, onSavedGamesChange]);

  const handleSaveAndExit = useCallback(() => {
    upsertSavedGame({
      id: currentSaveId,
      mode: 'local',
      savedAt: new Date().toISOString(),
      filters: serializeFilters(filters),
      local: {
        snapshot,
        undoStack: undoStack.slice(-30),
      },
    });
    onSavedGamesChange?.();
    setShowExitConfirm(false);
    onBack();
  }, [currentSaveId, filters, snapshot, undoStack, onSavedGamesChange, onBack]);

  useEffect(() => {
    if (!onRegisterBackHandler) return;
    onRegisterBackHandler(() => {
      if (showExitConfirm) {
        setShowExitConfirm(false);
        return true;
      }
      if (snapshot.phase === 'playing') {
        setShowExitConfirm(true);
        return true;
      }
      return false;
    });
    return () => onRegisterBackHandler(null);
  }, [onRegisterBackHandler, showExitConfirm, snapshot.phase]);

  // Initialize checkboxes when game finishes
  useEffect(() => {
    if (snapshot.phase === 'finished') {
      const unique = Array.from(new Set(snapshot.myLandedTrickIds));
      setSelectedDeckIds(new Set(unique));
      setDeckSaved(false);
      setDeckSaveError(null);
    }
  }, [snapshot.phase, snapshot.myLandedTrickIds]);

  const pool = useMemo(
    () => getPool(filters, landedIds, effectiveLevelMap),
    [filters, landedIds, effectiveLevelMap]
  );

  const validSetupPlayers = useMemo(
    () => setupPlayers.filter((p) => p.name.trim().length > 0),
    [setupPlayers]
  );

  const drawNextTrick = (usedIds: number[]): { trick: TrickItem; nextUsed: number[] } | null => {
    if (pool.length === 0) return null;
    const usedSet = new Set(usedIds);
    let available = pool.filter((item) => !usedSet.has(item.id));
    let nextUsed = [...usedIds];
    if (available.length === 0) {
      available = pool;
      nextUsed = [];
    }
    const picked = available[Math.floor(Math.random() * available.length)];
    nextUsed.push(picked.id);
    return { trick: picked, nextUsed };
  };

  const handleAddSetupPlayer = (prefillName = '') => {
    if (setupPlayers.length >= 5) return;
    const idx = setupPlayers.length + 1;
    setSetupPlayers((prev) => [
      ...prev,
      {
        id: `p${Date.now()}_${idx}`,
        name: prefillName || t.gosLocal.skaterPlaceholder(idx),
        letters: 0,
        isSelf: false,
      },
    ]);
  };

  const handleUseFriend = (friend: ProfileItem) => {
    const label = friend.display_name || (friend.username ? `@${friend.username}` : t.common.skater);
    const emptyIdx = setupPlayers.findIndex(
      (p) => !p.name.trim() || /^(Skatista|Skater) \d+$/.test(p.name.trim())
    );
    if (emptyIdx !== -1) {
      setSetupPlayers((prev) =>
        prev.map((p, i) => (i === emptyIdx ? { ...p, name: label } : p))
      );
    } else if (setupPlayers.length < 5) {
      handleAddSetupPlayer(label);
    }
  };

  const handleRemoveSetupPlayer = (id: string) => {
    if (setupPlayers.length <= 2) return;
    setSetupPlayers((prev) => prev.filter((p) => p.id !== id));
  };

  const handleSetSelf = (id: string) => {
    setSetupPlayers((prev) =>
      prev.map((p) => ({ ...p, isSelf: p.id === id ? !p.isSelf : false }))
    );
  };

  const startGame = (customPlayers?: LocalPlayer[]) => {
    const basePlayers = (customPlayers || validSetupPlayers).map((p) => ({
      ...p,
      name: p.name.trim(),
      letters: 0,
    }));
    if (basePlayers.length < 2) return;
    const drawn = drawNextTrick([]);
    if (!drawn) return;

    const lettersAtStart: Record<string, number> = {};
    for (const p of basePlayers) lettersAtStart[p.id] = 0;

    setCurrentSaveId(`local_${Date.now()}`);
    setUndoStack([]);
    setSnapshot({
      players: basePlayers,
      round: 1,
      currentTrickId: drawn.trick.id,
      usedTrickIds: drawn.nextUsed,
      roundMarks: {},
      lettersAtRoundStart: lettersAtStart,
      myLandedTrickIds: [],
      eliminatedNotice: null,
      winnerIds: [],
      phase: 'playing',
    });
  };

  const aliveAtRoundStart = useMemo(
    () =>
      snapshot.players.filter(
        (p) => (snapshot.lettersAtRoundStart[p.id] ?? p.letters) < 5
      ),
    [snapshot.players, snapshot.lettersAtRoundStart]
  );

  const allMarkedThisRound = useMemo(
    () =>
      aliveAtRoundStart.length > 0 &&
      aliveAtRoundStart.every((p) => snapshot.roundMarks[p.id] !== undefined),
    [aliveAtRoundStart, snapshot.roundMarks]
  );

  const markPlayer = (playerId: string, result: 'hit' | 'miss') => {
    if (snapshot.phase !== 'playing') return;
    if (snapshot.roundMarks[playerId] !== undefined) return;

    const prevSnap: GameSnapshot = {
      ...snapshot,
      players: snapshot.players.map((p) => ({ ...p })),
      roundMarks: { ...snapshot.roundMarks },
      lettersAtRoundStart: { ...snapshot.lettersAtRoundStart },
      usedTrickIds: [...snapshot.usedTrickIds],
      myLandedTrickIds: [...snapshot.myLandedTrickIds],
      winnerIds: [...snapshot.winnerIds],
    };
    setUndoStack((prev) => [...prev.slice(-39), prevSnap]);

    const nextMarks = { ...snapshot.roundMarks, [playerId]: result };
    let eliminatedMsg: string | null = snapshot.eliminatedNotice;
    const nextPlayers = snapshot.players.map((p) => {
      if (p.id !== playerId) return p;
      const nextLetters = result === 'miss' ? Math.min(5, p.letters + 1) : p.letters;
      if (result === 'miss' && nextLetters === 5 && p.letters < 5) {
        eliminatedMsg = p.name;
      }
      return { ...p, letters: nextLetters };
    });

    const nextMyLanded = [...snapshot.myLandedTrickIds];
    const targetPlayer = snapshot.players.find((p) => p.id === playerId);
    if (
      result === 'hit' &&
      isLoggedIn &&
      targetPlayer?.isSelf &&
      snapshot.currentTrickId !== null &&
      !nextMyLanded.includes(snapshot.currentTrickId)
    ) {
      nextMyLanded.push(snapshot.currentTrickId);
    }

    const roundDone = aliveAtRoundStart.every((p) => nextMarks[p.id] !== undefined);
    let nextPhase: LocalGosPhase = 'playing';
    let nextWinners: string[] = [];

    if (result === 'hit') {
      playHit();
    } else {
      playMiss();
      if (nextPlayers.some((np, idx) => np.letters > snapshot.players[idx].letters)) {
        playLetterReceived();
      }
    }

    if (roundDone) {
      const aliveNow = nextPlayers.filter((p) => p.letters < 5);
      if (aliveNow.length === 1) {
        nextPhase = 'finished';
        nextWinners = [aliveNow[0].id];
        playMatchWin();
      } else if (aliveNow.length === 0) {
        const minLetters = Math.min(
          ...aliveAtRoundStart.map((p) => snapshot.lettersAtRoundStart[p.id] ?? 0)
        );
        nextWinners = aliveAtRoundStart
          .filter((p) => (snapshot.lettersAtRoundStart[p.id] ?? 0) === minLetters)
          .map((p) => p.id);
        nextPhase = 'finished';
        playMatchWin();
      }
    }

    setSnapshot({
      ...snapshot,
      players: nextPlayers,
      roundMarks: nextMarks,
      myLandedTrickIds: nextMyLanded,
      eliminatedNotice: eliminatedMsg,
      winnerIds: nextWinners,
      phase: nextPhase,
    });
  };

  const nextRound = () => {
    if (snapshot.phase !== 'playing' || !allMarkedThisRound) return;
    const drawn = drawNextTrick(snapshot.usedTrickIds);
    if (!drawn) return;
    playDrawReveal();

    setUndoStack((prev) => [
      ...prev.slice(-39),
      {
        ...snapshot,
        players: snapshot.players.map((p) => ({ ...p })),
        roundMarks: { ...snapshot.roundMarks },
        lettersAtRoundStart: { ...snapshot.lettersAtRoundStart },
        usedTrickIds: [...snapshot.usedTrickIds],
        myLandedTrickIds: [...snapshot.myLandedTrickIds],
        winnerIds: [...snapshot.winnerIds],
      },
    ]);

    const nextLettersStart: Record<string, number> = {};
    for (const p of snapshot.players) nextLettersStart[p.id] = p.letters;

    setSnapshot({
      ...snapshot,
      round: snapshot.round + 1,
      currentTrickId: drawn.trick.id,
      usedTrickIds: drawn.nextUsed,
      roundMarks: {},
      lettersAtRoundStart: nextLettersStart,
      eliminatedNotice: null,
    });
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setSnapshot(prev);
  };

  const handleBackClick = () => {
    if (snapshot.phase === 'playing') {
      setShowExitConfirm(true);
    } else {
      onBack();
    }
  };

  const handleConfirmDeckSave = async () => {
    if (!isLoggedIn || selectedDeckIds.size === 0) return;
    setSavingDeck(true);
    setDeckSaveError(null);
    try {
      await markTricksLanded(Array.from(selectedDeckIds));
      setDeckSaved(true);
    } catch (err: unknown) {
      const msg =
        err && typeof err === 'object' && 'message' in err
          ? String((err as { message: unknown }).message)
          : t.common.loading;
      setDeckSaveError(msg);
    } finally {
      setSavingDeck(false);
    }
  };

  const currentTrick =
    snapshot.currentTrickId !== null ? trickById.get(snapshot.currentTrickId) ?? null : null;

  const winners = snapshot.players.filter((p) => snapshot.winnerIds.includes(p.id));

  return (
    <div
      onPointerDown={() => unlockGameAudio()}
      className="w-full flex flex-col items-center pb-12"
    >
      {/* Header */}
      <div className="w-full max-w-[740px] px-5 pt-7 pb-2 flex items-center justify-between gap-2">
        <button
          onClick={handleBackClick}
          className="px-3.5 py-2 rounded-lg border-[1.5px] border-border bg-card text-muted-foreground text-[0.82rem] font-medium hover:border-primary hover:text-primary transition-all"
        >
          ← {t.common.back}
        </button>
        <div className="text-center">
          <h1 className="text-[1.45rem] font-extrabold tracking-[-0.4px]">
            {t.gosMenu.title} <span className="text-primary">{t.gosMenu.localTitle}</span>
          </h1>
          <p className="text-xs text-muted-foreground">{t.gosLocal.subtitle}</p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <SoundToggleButton />
          {(snapshot.phase === 'playing' || (snapshot.phase === 'finished' && undoStack.length > 0)) && (
            <button
              type="button"
              disabled={undoStack.length === 0}
              onClick={handleUndo}
              className="px-3 py-2 rounded-lg border border-border bg-card text-xs font-semibold text-foreground hover:border-primary hover:text-primary disabled:opacity-40 transition-all"
            >
              {t.gosLocal.undo}
            </button>
          )}
        </div>
      </div>

      {/* Exit confirmation modal */}
      {showExitConfirm && (
        <div
          className="fixed inset-0 bg-black/75 z-[100] flex items-center justify-center p-4 backdrop-blur-[4px]"
          onClick={() => setShowExitConfirm(false)}
        >
          <div
            className="bg-card border border-border rounded-2xl w-full max-w-[400px] p-6 flex flex-col gap-4 animate-modal-in"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-foreground">{t.exitGame.title}</h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {t.exitGame.description}
            </p>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setShowExitConfirm(false)}
                className="w-full py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-bold"
              >
                {t.exitGame.continuePlaying}
              </button>
              <button
                type="button"
                onClick={handleSaveAndExit}
                className="w-full py-2.5 rounded-xl border border-hit/50 bg-hit/15 text-hit text-sm font-bold hover:bg-hit/25"
              >
                {t.exitGame.saveAndExit}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowExitConfirm(false);
                  onBack();
                }}
                className="w-full py-2.5 rounded-xl border border-miss/40 bg-miss/10 text-miss text-sm font-semibold"
              >
                {t.exitGame.exitWithoutSaving}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="w-full max-w-[740px] px-5 pt-4 flex flex-col gap-5">
        {/* SETUP SCREEN */}
        {snapshot.phase === 'setup' && (
          <>
            <div className="bg-card border border-border rounded-2xl p-5 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                  {t.gosLocal.skatersCount(setupPlayers.length)}
                </span>
                {setupPlayers.length < 5 && (
                  <button
                    type="button"
                    onClick={() => handleAddSetupPlayer()}
                    className="px-3 py-1.5 rounded-lg border border-primary/50 bg-primary/10 text-primary text-xs font-bold hover:bg-primary/20"
                  >
                    {t.gosLocal.addSkater}
                  </button>
                )}
              </div>

              <div className="flex flex-col gap-2.5">
                {setupPlayers.map((p, idx) => (
                  <div key={p.id} className="flex items-center gap-2">
                    <span className="text-xs font-bold text-muted-foreground w-5 text-center">
                      {idx + 1}.
                    </span>
                    <input
                      type="text"
                      value={p.name}
                      onChange={(e) =>
                        setSetupPlayers((prev) =>
                          prev.map((item) =>
                            item.id === p.id ? { ...item, name: e.target.value } : item
                          )
                        )
                      }
                      placeholder={t.gosLocal.skaterPlaceholder(idx + 1)}
                      maxLength={24}
                      className="flex-1 px-3 py-2 rounded-xl border border-border bg-surface2 text-foreground text-sm focus:border-primary outline-none"
                    />
                    {isLoggedIn && (
                      <button
                        type="button"
                        onClick={() => handleSetSelf(p.id)}
                        className={`px-2.5 py-2 rounded-xl border text-[0.7rem] font-bold shrink-0 transition-all ${
                          p.isSelf
                            ? 'border-hit bg-hit/15 text-hit'
                            : 'border-border bg-surface2 text-muted-foreground hover:text-foreground'
                        }`}
                        title={t.gosLocal.isMeTitle}
                      >
                        {p.isSelf ? t.gosLocal.isMeActive : t.gosLocal.isMe}
                      </button>
                    )}
                    {setupPlayers.length > 2 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveSetupPlayer(p.id)}
                        className="px-2.5 py-2 rounded-xl border border-border bg-surface2 text-muted-foreground text-xs hover:border-miss hover:text-miss"
                        title={t.gosLocal.removeSkater}
                      >
                        ✕
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {friendsError && <div className="text-xs text-miss">{friendsError}</div>}

              {isLoggedIn && friends.length > 0 && (
                <div className="pt-1 border-t border-border">
                  <div className="text-[0.7rem] font-semibold uppercase tracking-[0.06em] text-muted-foreground mb-2">
                    {t.gosLocal.fillWithFriends}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {friends.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => handleUseFriend(f)}
                        className="px-2.5 py-1 rounded-lg border border-border bg-surface2 text-xs text-foreground hover:border-primary hover:text-primary transition-all"
                      >
                        + {f.display_name || `@${f.username}`}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <FilterPanel
              filters={filters}
              onChange={setFilters}
              isLoggedIn={isLoggedIn}
              landedCount={landedIds.size}
            />

            <button
              type="button"
              disabled={validSetupPlayers.length < 2 || pool.length === 0}
              onClick={() => startGame()}
              className="w-full p-4 rounded-xl border-2 border-[#A3FF12] bg-[rgba(163,255,18,0.08)] text-[#A3FF12] text-[1.05rem] font-extrabold transition-all hover:bg-[rgba(163,255,18,0.16)] disabled:opacity-35 disabled:cursor-not-allowed"
            >
              {validSetupPlayers.length < 2
                ? t.gosLocal.needTwoSkaters
                : pool.length === 0
                  ? t.gosLocal.noTricksInFilters
                  : t.gosLocal.startGame(validSetupPlayers.length, pool.length)}
            </button>
          </>
        )}

        {/* PLAYING SCREEN */}
        {snapshot.phase === 'playing' && currentTrick && (
          <>
            {/* Trick Card */}
            {(() => {
              const effectiveLevel = getEffectiveLevel(currentTrick);
              return (
                <div className="bg-card border border-primary/60 rounded-[16px] p-6 text-center flex flex-col items-center gap-3 shadow-[0_0_24px_rgba(249,115,22,0.18)]">
                  <span className="text-xs font-bold uppercase tracking-[0.1em] text-muted-foreground">
                    {t.common.round} {snapshot.round}
                  </span>
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    <span
                      className={`text-[0.7rem] font-semibold uppercase tracking-[0.08em] px-2.5 py-[3px] rounded-[20px] border border-current ${LEVEL_STYLES[effectiveLevel].text} ${LEVEL_STYLES[effectiveLevel].border}`}
                    >
                      {t.trickList.levelHeader(effectiveLevel, getLevelName(effectiveLevel))}
                    </span>
                    <CommunityLevelBadge trick={currentTrick} />
                    <span className="text-[0.7rem] font-semibold uppercase tracking-[0.08em] px-2.5 py-[3px] rounded-[20px] border border-border text-foreground bg-surface2">
                      {t.stances[currentTrick.stance]}
                    </span>
                    <span className="text-[0.7rem] font-semibold uppercase tracking-[0.08em] px-2.5 py-[3px] rounded-[20px] border border-[#A3FF12]/40 text-[#A3FF12]">
                      {getFamilyLabel(currentTrick.family)}
                    </span>
                  </div>
                  <div className="text-[1.9rem] font-extrabold tracking-[-0.4px] text-foreground leading-tight">
                    {currentTrick.name}
                  </div>
                  {getTrickDescription(currentTrick) && (
                    <p className="text-xs text-muted-foreground leading-relaxed max-w-[560px]">
                      {getTrickDescription(currentTrick)}
                    </p>
                  )}
                  <TrickReportDescriptionControl
                    trick={currentTrick}
                    isLoggedIn={isLoggedIn}
                    onOpenAuth={onOpenAuth}
                  />
                  <TrickLevelVoteControl
                    trick={currentTrick}
                    isLoggedIn={isLoggedIn}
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
                </div>
              );
            })()}

            {snapshot.eliminatedNotice && (
              <div className="p-3.5 rounded-xl border border-miss/50 bg-miss/15 text-miss text-sm font-bold text-center">
                {t.gosLocal.eliminatedNotice(snapshot.eliminatedNotice)}
              </div>
            )}

            {/* Players Marking */}
            <div className="bg-card border border-border rounded-2xl p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                  {t.gosLocal.roundMarking}
                </span>
                <span className="text-xs text-muted-foreground">
                  {t.gosLocal.markedProgress(
                    Object.keys(snapshot.roundMarks).length,
                    aliveAtRoundStart.length
                  )}
                </span>
              </div>

              <div className="flex flex-col gap-2.5">
                {snapshot.players.map((p) => {
                  const wasAliveAtStart = (snapshot.lettersAtRoundStart[p.id] ?? p.letters) < 5;
                  const eliminated = p.letters >= 5;
                  const atRisk = p.letters === 4;
                  const mark = snapshot.roundMarks[p.id];

                  return (
                    <div
                      key={p.id}
                      className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all ${
                        eliminated
                          ? 'bg-surface2/40 border-border opacity-55'
                          : atRisk
                            ? 'bg-[rgba(239,68,68,0.06)] border-miss/50'
                            : 'bg-surface2 border-border'
                      }`}
                    >
                      <div className="flex flex-col gap-1.5 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold text-foreground truncate">
                            {p.name}
                          </span>
                          {p.isSelf && (
                            <span className="text-[0.65rem] px-1.5 py-0.5 rounded bg-hit/15 text-hit font-semibold">
                              {t.deck.myDeckTitle}
                            </span>
                          )}
                          {atRisk && !eliminated && (
                            <span className="text-[0.68rem] px-2 py-0.5 rounded-full bg-miss/15 border border-miss/40 text-miss font-bold animate-pulse">
                              {t.gosLocal.atRisk}
                            </span>
                          )}
                          {eliminated && (
                            <span className="text-[0.68rem] px-2 py-0.5 rounded-full bg-miss/15 text-miss font-bold">
                              {t.gosLocal.eliminated}
                            </span>
                          )}
                        </div>

                        {/* S.K.A.T.E letters */}
                        <div className="flex items-center gap-1">
                          {SKATE.map((letter, idx) => (
                            <span
                              key={letter}
                              className={`w-7 h-7 rounded-md border text-xs font-black flex items-center justify-center ${
                                idx < p.letters
                                  ? 'border-miss bg-miss/15 text-miss'
                                  : atRisk && idx === 4
                                    ? 'border-miss/60 text-muted-foreground'
                                    : 'border-border bg-card text-[#444]'
                              }`}
                            >
                              {letter}
                            </span>
                          ))}
                        </div>
                      </div>

                      {wasAliveAtStart && (
                        <div className="flex items-center gap-2 shrink-0">
                          {mark === undefined ? (
                            <>
                              <button
                                type="button"
                                onClick={() => markPlayer(p.id, 'hit')}
                                className="px-3.5 py-2 rounded-xl border border-hit bg-hit/10 text-hit text-xs font-bold hover:bg-hit/20 transition-all"
                              >
                                {t.gosLocal.hitButton}
                              </button>
                              <button
                                type="button"
                                onClick={() => markPlayer(p.id, 'miss')}
                                className="px-3.5 py-2 rounded-xl border border-miss bg-miss/10 text-miss text-xs font-bold hover:bg-miss/20 transition-all"
                              >
                                {t.gosLocal.missButton}
                              </button>
                            </>
                          ) : (
                            <span
                              className={`px-3 py-1.5 rounded-lg border text-xs font-bold ${
                                mark === 'hit'
                                  ? 'border-hit/50 bg-hit/10 text-hit'
                                  : 'border-miss/50 bg-miss/10 text-miss'
                              }`}
                            >
                              {mark === 'hit' ? t.gosLocal.hitLabel : t.gosLocal.missLabel}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              disabled={!allMarkedThisRound}
              onClick={nextRound}
              className="w-full p-4 rounded-xl bg-primary text-primary-foreground text-[1.05rem] font-extrabold transition-all hover:bg-[#ea6c0a] disabled:bg-[#333] disabled:text-muted-foreground disabled:cursor-not-allowed"
            >
              {allMarkedThisRound ? t.gosLocal.nextTrick : t.gosLocal.markAllAlivePrompt}
            </button>
          </>
        )}

        {/* FINISHED SCREEN */}
        {snapshot.phase === 'finished' && (
          <div className="flex flex-col gap-5">
            <div className="bg-card border-2 border-[#A3FF12] rounded-2xl p-6 text-center flex flex-col items-center gap-3 shadow-[0_0_40px_rgba(163,255,18,0.18)]">
              <span className="text-4xl">🏆</span>
              <h2 className="text-2xl font-black text-[#A3FF12]">
                {winners.length > 1
                  ? t.gosLocal.tieTitle(winners.map((w) => w.name).join(' & '))
                  : winners.length === 1
                    ? t.gosLocal.winnerTitle(winners[0].name)
                    : t.gosLocal.gameOverTitle}
              </h2>
              <p className="text-xs text-muted-foreground">
                {t.common.roundsPlayed(snapshot.round)}
              </p>

              {/* Final Scoreboard */}
              <div className="w-full flex flex-col gap-2 mt-2 text-left">
                {snapshot.players
                  .slice()
                  .sort((a, b) => a.letters - b.letters)
                  .map((p) => {
                    const isWinner = snapshot.winnerIds.includes(p.id);
                    const lettersStr =
                      p.letters === 0
                        ? t.gosLocal.cleanLetters
                        : SKATE.slice(0, p.letters).join('.');
                    return (
                      <div
                        key={p.id}
                        className={`flex items-center justify-between p-3 rounded-xl border ${
                          isWinner
                            ? 'bg-[#A3FF12]/10 border-[#A3FF12]/50'
                            : 'bg-surface2 border-border'
                        }`}
                      >
                        <span className="text-sm font-bold text-foreground">
                          {isWinner ? '🏆 ' : ''}
                          {p.name}
                        </span>
                        <span
                          className={`text-xs font-extrabold ${
                            p.letters === 5
                              ? 'text-miss'
                              : isWinner
                                ? 'text-[#A3FF12]'
                                : 'text-foreground'
                          }`}
                        >
                          {lettersStr}
                        </span>
                      </div>
                    );
                  })}
              </div>
            </div>

            {isLoggedIn && snapshot.myLandedTrickIds.length > 0 && (
              <div className="bg-card border border-border rounded-2xl p-5 flex flex-col gap-3">
                <div className="text-sm font-bold text-foreground">{t.deck.saveToMyDeck}</div>
                <p className="text-xs text-muted-foreground">{t.deck.saveToMyDeckDesc}</p>
                {deckSaveError && (
                  <div className="p-2.5 rounded-lg border border-miss/40 bg-miss/10 text-miss text-xs">
                    {deckSaveError}
                  </div>
                )}
                <div className="flex flex-col gap-1.5 max-h-[220px] overflow-y-auto pr-1">
                  {Array.from(new Set(snapshot.myLandedTrickIds)).map((tid) => {
                    const trick = trickById.get(tid);
                    if (!trick) return null;
                    const checked = selectedDeckIds.has(tid);
                    const alreadyInDeck = landedIds.has(tid);
                    return (
                      <label
                        key={tid}
                        className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-surface2 border border-border cursor-pointer text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={deckSaved}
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
                          <span className="font-semibold text-foreground truncate">
                            {trick.name}
                          </span>
                        </div>
                        {alreadyInDeck && (
                          <span className="text-[0.68rem] text-hit shrink-0">
                            {t.deck.alreadyInDeck}
                          </span>
                        )}
                      </label>
                    );
                  })}
                </div>
                {deckSaved ? (
                  <div className="p-2.5 rounded-xl bg-hit/15 border border-hit/40 text-hit text-xs font-bold text-center">
                    {t.deck.savedToMyDeck}
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={savingDeck || selectedDeckIds.size === 0}
                    onClick={handleConfirmDeckSave}
                    className="w-full py-2.5 rounded-xl bg-hit text-black text-xs font-extrabold hover:opacity-90 disabled:opacity-40"
                  >
                    {savingDeck
                      ? t.deck.saving
                      : t.deck.confirmSaveToDeck(selectedDeckIds.size)}
                  </button>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => startGame(snapshot.players)}
                className="py-3.5 rounded-xl bg-primary text-primary-foreground text-sm font-bold hover:opacity-90"
              >
                {t.gosLocal.playAgain}
              </button>
              <button
                type="button"
                onClick={onBack}
                className="py-3.5 rounded-xl border border-border bg-card text-foreground text-sm font-bold hover:border-primary hover:text-primary"
              >
                {t.common.back}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
