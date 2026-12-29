import { useState, useRef, useCallback, useMemo, useEffect } from "react";
import { Capacitor } from "@capacitor/core";
import { App as CapacitorApp } from "@capacitor/app";
import {
  TRICKS_DATA,
  FAMILIES,
  STANCES,
  LEVELS,
  LEVEL_STYLES,
  createDefaultFilters,
  getPool,
  type TrickItem,
  type TrickFamily,
  type TrickStance,
  type TrickLevel,
  type TrickFilters,
  type DeckFilterMode,
} from "./data/tricks";
import { useCommunityLevels } from "./data/communityLevels";
import { useUserDeck } from "./data/userDeck";
import InstallPrompt from "./components/InstallPrompt";
import Donate from "./pages/Donate";
import { AuthModal } from "./components/AuthModal";
import { Friends } from "./components/Friends";
import { DeckHubScreen } from "./components/DeckHubScreen";
import { TrickVideoButtons } from "./components/TrickVideoButtons";
import { TrickDetailModal } from "./components/TrickDetailModal";
import { FeedScreen } from "./components/FeedScreen";
import { AdminValidationQueue } from "./components/AdminValidationQueue";
import { BulkImportScreen } from "./components/BulkImportScreen";
import { BottomNav, type BottomNavTab } from "./components/BottomNav";
import {
  deckHubTabFromScreen,
  isDeckHubScreen,
  navigateToPath,
  parseRoute,
  screenFromDeckHubTab,
  screenToPath,
  type AppScreen,
} from "./router";
import { listMyDeckGames, fetchDeckGameLeaderboard } from "./data/deckGame";
import { TournamentGoalBanner } from "./components/TournamentGoalBanner";
import { ChallengeTiagoCard } from "./components/ChallengeTiagoCard";
import { ShareDeckCardModal } from "./components/ShareDeckCardModal";
import { applySwUpdate, subscribeSwUpdate } from "./utils/pwa";
import { supabase } from "./supabase";
import { fetchPendingValidationCount } from "./data/trickVideos";
import {
  CommunityLevelBadge,
  TrickLevelVoteControl,
  TrickReportDescriptionControl,
} from "./components/TrickCommunityControls";
import { FilterPanel } from "./components/FilterPanel";
import { LocalGameOfSkate } from "./components/LocalGameOfSkate";
import { OnlineGameOfSkate } from "./components/OnlineGameOfSkate";
import { InviteLandingScreen } from "./components/InviteLandingScreen";
import {
  clearPendingInviteToken,
  getPendingInviteToken,
} from "./data/gameInvites";
import { SavedGamesScreen } from "./components/SavedGamesScreen";
import { SettingsScreen } from "./components/SettingsScreen";
import { CompleteProfileModal } from "./components/CompleteProfileModal";
import { SoundToggleButton } from "./components/SoundToggleButton";
import {
  playDrawReveal,
  playDrawTick,
  playHit,
  playLetterReceived,
  playMatchLose,
  playMatchWin,
  playMiss,
  unlockGameAudio,
} from "./utils/gameSounds";
import { getMyProfile, type ProfileItem } from "./social";
import {
  deleteSavedGame,
  deserializeFilters,
  listSavedGames,
  migrateLegacyLocalGame,
  serializeFilters,
  upsertSavedGame,
  type SavedGameRecord,
} from "./data/savedGames";
import SkuffleLogo from "./components/SkuffleLogo";
import faviconIcon from "./assets/favicon.png";
import { useLanguage } from "./i18n";

interface HistoryItem {
  trick: TrickItem;
}

const trickById = new Map<number, TrickItem>(TRICKS_DATA.map((t) => [t.id, t]));

const LogoIcon = ({ size = 40 }: { size?: number }) => (
  <img
    src={faviconIcon}
    alt="Skuffle"
    width={size}
    height={size}
    style={{ width: size, height: size }}
    className="shrink-0 object-contain"
  />
);

interface TrickDeckToggleProps {
  trickId: number;
  isLoggedIn: boolean;
  isLanded: (id: number) => boolean;
  busyTrickId: number | null;
  onToggleTrick: (id: number) => void;
  onOpenAuth: () => void;
}

const TrickDeckToggle = ({
  trickId,
  isLoggedIn,
  isLanded,
  busyTrickId,
  onToggleTrick,
  onOpenAuth,
}: TrickDeckToggleProps) => {
  const { t } = useLanguage();
  if (!isLoggedIn) {
    return (
      <button
        type="button"
        onClick={onOpenAuth}
        className="text-[0.72rem] font-semibold px-3 py-1 rounded-full border border-border bg-surface2 text-muted-foreground hover:border-primary hover:text-primary transition-all"
      >
        {t.deck.signInToMark}
      </button>
    );
  }
  const landed = isLanded(trickId);
  return (
    <button
      type="button"
      disabled={busyTrickId === trickId}
      onClick={() => onToggleTrick(trickId)}
      className={`text-[0.74rem] font-bold px-3.5 py-1 rounded-full border transition-all disabled:opacity-50 ${
        landed
          ? "border-hit text-hit bg-[rgba(34,197,94,0.12)] hover:bg-[rgba(34,197,94,0.2)]"
          : "border-border text-muted-foreground bg-surface2 hover:border-primary hover:text-foreground"
      }`}
    >
      {busyTrickId === trickId
        ? t.deck.saving
        : landed
          ? t.deck.landedBadge
          : t.deck.notLandedBadge}
    </button>
  );
};

interface TrickScreenProps {
  onBack: () => void;
  isLoggedIn: boolean;
  landedIds: Set<number>;
  isLanded: (id: number) => boolean;
  busyTrickId: number | null;
  deckError: string | null;
  toggleTrick: (id: number) => void;
  onOpenAuth: () => void;
  onOpenTrickDetail: (trick: TrickItem) => void;
}

const ClassicScreen = ({
  onBack,
  isLoggedIn,
  landedIds,
  isLanded,
  busyTrickId,
  deckError,
  toggleTrick,
  onOpenAuth,
  onOpenTrickDetail,
}: TrickScreenProps) => {
  const { t, formatNumber, getLevelName, getFamilyLabel, getTrickDescription } = useLanguage();
  const { effectiveLevelMap, getEffectiveLevel } = useCommunityLevels();
  const [filters, setFilters] = useState<TrickFilters>(createDefaultFilters);
  const [currentTrick, setCurrentTrick] = useState<TrickItem | null>(null);
  const [isSpinning, setIsSpinning] = useState(false);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [totalFromPool, setTotalFromPool] = useState(0);
  const [showModal, setShowModal] = useState(false);
  const spinRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const activePool = useMemo(
    () => getPool(filters, landedIds, effectiveLevelMap),
    [filters, landedIds, effectiveLevelMap]
  );

  const roll = useCallback(() => {
    if (isSpinning) return;
    if (!activePool.length) return;

    setTotalFromPool(activePool.length);
    const finalPick = activePool[Math.floor(Math.random() * activePool.length)];
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (reduced) {
      setCurrentTrick(finalPick);
      playDrawReveal();
      setHistory((prev) => {
        const newHist = [{ trick: finalPick }, ...prev];
        if (newHist.length > 20) newHist.pop();
        return newHist;
      });
      return;
    }

    setIsSpinning(true);
    const start = Date.now();

    spinRef.current = setInterval(() => {
      const elapsed = Date.now() - start;
      if (elapsed >= 1000) {
        clearInterval(spinRef.current!);
        setCurrentTrick(finalPick);
        setIsSpinning(false);
        playDrawReveal();
        setHistory((prev) => {
          const newHist = [{ trick: finalPick }, ...prev];
          if (newHist.length > 20) newHist.pop();
          return newHist;
        });
      } else {
        const rnd = activePool[Math.floor(Math.random() * activePool.length)];
        setCurrentTrick({ ...rnd });
        playDrawTick();
      }
    }, 80);
  }, [activePool, isSpinning]);

  return (
    <div
      onPointerDown={() => unlockGameAudio()}
      className="w-full flex flex-col items-center"
    >
      {/* Header */}
      <div className="w-full max-w-[700px] px-4 sm:px-6 pt-5 pb-0 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <button
            onClick={onBack}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg border-[1.5px] border-border bg-card text-muted-foreground text-xs sm:text-[0.82rem] font-medium transition-all hover:border-primary hover:text-primary shrink-0"
          >
            ← {t.common.back}
          </button>
          <div className="flex items-center gap-2 shrink-0">
            <SoundToggleButton />
            <button
              onClick={() => setShowModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border-[1.5px] border-border bg-card text-muted-foreground text-xs sm:text-[0.82rem] font-medium transition-all hover:border-primary hover:text-primary"
            >
              <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor">
                <path d="M2 4h12v1.5H2zm0 3.5h12V9H2zm0 3.5h8v1.5H2z" />
              </svg>
              {t.classic.trickListButton}
            </button>
          </div>
        </div>
        <div className="text-center">
          <div className="flex items-center justify-center gap-2.5">
            <LogoIcon size={34} />
            <h1 className="text-2xl sm:text-[2rem] font-extrabold tracking-[-0.5px]">
              Sk<span className="text-primary">uffle</span> {t.classic.title}
            </h1>
          </div>
          <p className="text-muted-foreground text-xs sm:text-[0.9rem] mt-1">
            {t.classic.subtitle(TRICKS_DATA.length, LEVELS.length, FAMILIES.length)}
          </p>
        </div>
      </div>

      {/* Content */}
      <div className="w-full max-w-[700px] px-5 pt-7 pb-10 flex flex-col gap-5">
        {deckError && (
          <div className="p-3 rounded-xl border border-miss/40 bg-miss/10 text-miss text-sm">
            <strong>{t.classic.deckErrorPrefix}</strong> {deckError}
          </div>
        )}

        <FilterPanel
          filters={filters}
          onChange={setFilters}
          isLoggedIn={isLoggedIn}
          landedCount={landedIds.size}
        />

        {/* Result Card */}
        <div
          className={`bg-card border rounded-[14px] p-[40px_24px] text-center min-h-[190px] flex flex-col items-center justify-center gap-2.5 relative overflow-hidden transition-all duration-300 ${
            currentTrick && !isSpinning
              ? "border-primary shadow-[0_0_30px_rgba(249,115,22,0.35)]"
              : "border-border"
          }`}
        >
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(249,115,22,0.06)_0%,transparent_70%)] pointer-events-none" />
          {!currentTrick && !isSpinning && (
            <p className="text-muted-foreground text-base">{t.classic.pressToRoll}</p>
          )}
          {currentTrick && (
            <>
              {!isSpinning && (
                (() => {
                  const effectiveLevel = getEffectiveLevel(currentTrick);
                  return (
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  <span
                    className={`text-[0.7rem] font-semibold uppercase tracking-[0.08em] px-2.5 py-[3px] rounded-[20px] border border-current opacity-90 ${LEVEL_STYLES[effectiveLevel].text} ${LEVEL_STYLES[effectiveLevel].border}`}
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
                  );
                })()
              )}
              <div
                key={currentTrick.id + (isSpinning ? "-spin" : "-final")}
                className={`text-[2rem] font-extrabold tracking-[-0.5px] leading-[1.2] ${
                  isSpinning
                    ? "animate-slot-spin text-primary opacity-75"
                    : "animate-skuffle-letter-pop text-foreground opacity-100"
                }`}
              >
                {currentTrick.name}
              </div>
              {!isSpinning && (
                <>
                  {getTrickDescription(currentTrick) && (
                    <p className="text-[0.84rem] text-muted-foreground leading-relaxed max-w-[560px]">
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
                  <div className="flex flex-wrap items-center justify-center gap-3 mt-1">
                    <TrickDeckToggle
                      trickId={currentTrick.id}
                      isLoggedIn={isLoggedIn}
                      isLanded={isLanded}
                      busyTrickId={busyTrickId}
                      onToggleTrick={toggleTrick}
                      onOpenAuth={onOpenAuth}
                    />
                    <button
                      type="button"
                      onClick={() => onOpenTrickDetail(currentTrick)}
                      className="text-[0.74rem] font-semibold px-3 py-1 rounded-full border border-primary/40 bg-primary/10 text-primary hover:bg-primary/20 transition-all"
                    >
                      🎬 {t.proofVideos.openDetailButton}
                    </button>
                    {totalFromPool > 0 && (
                      <span className="text-[0.78rem] text-muted-foreground">
                        {t.classic.tricksInPool(totalFromPool)}
                      </span>
                    )}
                  </div>
                </>
              )}
            </>
          )}
        </div>

        {/* Roll Button */}
        <button
          onClick={roll}
          disabled={isSpinning || activePool.length === 0}
          className="w-full p-4 rounded-xl bg-primary text-primary-foreground text-[1.1rem] font-bold tracking-[0.02em] transition-all hover:bg-[#ea6c0a] hover:shadow-[0_6px_28px_rgba(249,115,22,0.5)] active:scale-[0.97] disabled:bg-[#333] disabled:text-muted-foreground disabled:cursor-not-allowed disabled:shadow-none"
          style={{ boxShadow: isSpinning ? "none" : "0 4px 20px rgba(249,115,22,0.35)" }}
        >
          {isSpinning
            ? t.classic.rolling
            : activePool.length === 0
              ? t.classic.noTricksSelected
              : t.classic.rollButton(activePool.length)}
        </button>

        {/* History */}
        <div className="bg-card border border-border rounded-[14px] p-[18px_20px]">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[0.75rem] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              {t.classic.recentTricks}
            </span>
            {history.length > 0 && (
              <button
                onClick={() => setHistory([])}
                className="text-[0.75rem] text-muted-foreground bg-transparent border-none cursor-pointer p-[2px_8px] rounded transition-colors hover:text-primary"
              >
                {t.classic.clear}
              </button>
            )}
          </div>
          {history.length === 0 ? (
            <p className="text-muted-foreground text-[0.85rem] text-center p-[10px_0]">
              {t.classic.noTricksYet}
            </p>
          ) : (
            <div className="flex flex-col gap-1.5 max-h-[220px] overflow-y-auto pr-1">
              {history.map((h, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between p-[8px_12px] bg-surface2 rounded-lg text-[0.88rem] gap-2"
                >
                  <span className="text-foreground truncate">{h.trick.name}</span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[0.68rem] text-muted-foreground px-1.5 py-[1px] rounded border border-border">
                      {t.stances[h.trick.stance]}
                    </span>
                    {(() => {
                      const hLvl = getEffectiveLevel(h.trick);
                      return (
                        <span
                          className={`text-[0.7rem] font-medium px-2 py-[2px] rounded-[10px] border border-current opacity-85 ${LEVEL_STYLES[hLvl].text} ${LEVEL_STYLES[hLvl].border}`}
                        >
                          {hLvl}. {getLevelName(hLvl)}
                        </span>
                      );
                    })()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {showModal && (
        <TrickListModal
          onClose={() => setShowModal(false)}
          isLoggedIn={isLoggedIn}
          landedIds={landedIds}
          isLanded={isLanded}
          busyTrickId={busyTrickId}
          deckError={deckError}
          toggleTrick={toggleTrick}
          onOpenAuth={onOpenAuth}
          onOpenTrickDetail={onOpenTrickDetail}
          formatNumber={formatNumber}
        />
      )}
    </div>
  );
};

/* ===== Game of Skate (Solo) ===== */
type GosPhase = "idle" | "spinning" | "judging" | "second-chance" | "gameover" | "win";

interface GosHistory {
  trick: TrickItem;
  result: "hit" | "miss";
}

interface SoloGosScreenProps extends TrickScreenProps {
  initialSavedGame?: SavedGameRecord | null;
  onSavedGamesChange?: () => void;
  onRegisterBackHandler?: (fn: (() => boolean) | null) => void;
  onOpenTrickDetail: (trick: TrickItem) => void;
}

const GameOfSkateScreen = ({
  onBack,
  isLoggedIn,
  landedIds,
  isLanded,
  busyTrickId,
  deckError,
  toggleTrick,
  onOpenAuth,
  initialSavedGame = null,
  onSavedGamesChange,
  onRegisterBackHandler,
  onOpenTrickDetail,
}: SoloGosScreenProps) => {
  const { t, formatNumber, getLevelName, getFamilyLabel, getTrickDescription } = useLanguage();
  const { effectiveLevelMap, getEffectiveLevel } = useCommunityLevels();
  const [currentSaveId, setCurrentSaveId] = useState<string>(
    () => initialSavedGame?.id || `solo_${Date.now()}`
  );
  const [filters, setFilters] = useState<TrickFilters>(() =>
    initialSavedGame?.filters
      ? deserializeFilters(initialSavedGame.filters)
      : createDefaultFilters()
  );
  const [started, setStarted] = useState<boolean>(() => Boolean(initialSavedGame?.solo));
  const [phase, setPhase] = useState<GosPhase>(() => initialSavedGame?.solo?.phase || "idle");
  const [letters, setLetters] = useState<string[]>(() => initialSavedGame?.solo?.letters || []);
  const [currentTrick, setCurrentTrick] = useState<TrickItem | null>(() => {
    const id = initialSavedGame?.solo?.currentTrickId;
    return id !== null && id !== undefined ? trickById.get(id) ?? null : null;
  });
  const [pool, setPool] = useState<TrickItem[]>(() => {
    if (!initialSavedGame?.solo?.poolIds) return [];
    return initialSavedGame.solo.poolIds
      .map((id) => trickById.get(id))
      .filter((item): item is TrickItem => Boolean(item));
  });
  const [totalTricks, setTotalTricks] = useState<number>(
    () => initialSavedGame?.solo?.totalTricks || 0
  );
  const [stats, setStats] = useState(
    () => initialSavedGame?.solo?.stats || { rolled: 0, hit: 0, missed: 0 }
  );
  const [history, setHistory] = useState<GosHistory[]>(() => {
    if (!initialSavedGame?.solo?.history) return [];
    return initialSavedGame.solo.history
      .map((h) => {
        const trick = trickById.get(h.trickId);
        return trick ? { trick, result: h.result } : null;
      })
      .filter((h): h is GosHistory => Boolean(h));
  });
  const [showModal, setShowModal] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const SKATE = ["S", "K", "A", "T", "E"];

  useEffect(() => {
    if (phase === "win" || phase === "gameover") {
      deleteSavedGame(currentSaveId);
      onSavedGamesChange?.();
    }
  }, [phase, currentSaveId, onSavedGamesChange]);

  const handleSaveAndExit = useCallback(() => {
    const safePhase =
      phase === "judging" || phase === "second-chance" ? phase : "idle";
    upsertSavedGame({
      id: currentSaveId,
      mode: "solo",
      savedAt: new Date().toISOString(),
      filters: serializeFilters(filters),
      solo: {
        phase: safePhase,
        letters,
        currentTrickId: currentTrick?.id ?? null,
        poolIds: pool.map((item) => item.id),
        totalTricks,
        stats,
        history: history.map((h) => ({ trickId: h.trick.id, result: h.result })),
      },
    });
    onSavedGamesChange?.();
    setShowExitConfirm(false);
    onBack();
  }, [
    currentSaveId,
    filters,
    phase,
    letters,
    currentTrick,
    pool,
    totalTricks,
    stats,
    history,
    onSavedGamesChange,
    onBack,
  ]);

  const handleBackClick = () => {
    if (started && phase !== "win" && phase !== "gameover") {
      setShowExitConfirm(true);
    } else {
      onBack();
    }
  };

  useEffect(() => {
    if (!onRegisterBackHandler) return;
    onRegisterBackHandler(() => {
      if (showModal) {
        setShowModal(false);
        return true;
      }
      if (showExitConfirm) {
        setShowExitConfirm(false);
        return true;
      }
      if (started && phase !== "win" && phase !== "gameover") {
        setShowExitConfirm(true);
        return true;
      }
      return false;
    });
    return () => onRegisterBackHandler(null);
  }, [onRegisterBackHandler, showModal, showExitConfirm, started, phase]);

  const filteredPool = useMemo(
    () => getPool(filters, landedIds, effectiveLevelMap),
    [filters, landedIds, effectiveLevelMap]
  );

  const startGame = () => {
    if (!filteredPool.length) return;
    const shuffled = filteredPool.slice().sort(() => Math.random() - 0.5);
    setCurrentSaveId(`solo_${Date.now()}`);
    setPool(shuffled);
    setTotalTricks(shuffled.length);
    setStarted(true);
    setPhase("idle");
    setLetters([]);
    setStats({ rolled: 0, hit: 0, missed: 0 });
    setHistory([]);
    setCurrentTrick(null);
  };

  const [judgeFlash, setJudgeFlash] = useState<"hit" | "miss" | null>(null);

  const rollTrick = () => {
    if (phase !== "idle" || pool.length === 0) return;
    const idx = Math.floor(Math.random() * pool.length);
    const picked = pool[idx];
    const newPool = [...pool];
    newPool.splice(idx, 1);
    setPool(newPool);

    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setCurrentTrick(picked);
      setStats((prev) => ({ ...prev, rolled: prev.rolled + 1 }));
      setPhase("judging");
      playDrawReveal();
      return;
    }

    setPhase("spinning");
    const spinPool = newPool.length > 0 ? newPool : filteredPool;
    const start = Date.now();

    const iv = setInterval(() => {
      const elapsed = Date.now() - start;
      if (elapsed >= 1000) {
        clearInterval(iv);
        setCurrentTrick(picked);
        setStats((prev) => ({ ...prev, rolled: prev.rolled + 1 }));
        setPhase("judging");
        playDrawReveal();
      } else {
        const rnd = spinPool[Math.floor(Math.random() * spinPool.length)];
        setCurrentTrick({ ...rnd });
        playDrawTick();
      }
    }, 80);
  };

  const judge = (result: "hit" | "miss") => {
    if (phase !== "judging" && phase !== "second-chance") return;

    if (result === "hit") {
      playHit();
      setJudgeFlash("hit");
      setTimeout(() => setJudgeFlash(null), 500);
      setStats((prev) => ({ ...prev, hit: prev.hit + 1 }));
      if (currentTrick) {
        setHistory((prev) => [{ trick: currentTrick, result: "hit" }, ...prev]);
      }

      const remaining = pool.length;
      if (remaining === 0) {
        playMatchWin();
        setPhase("win");
      } else {
        setPhase("idle");
      }
    } else {
      playMiss();
      setJudgeFlash("miss");
      setTimeout(() => setJudgeFlash(null), 500);
      if (phase === "judging" && letters.length === 4) {
        setPhase("second-chance");
      } else {
        setStats((prev) => ({ ...prev, missed: prev.missed + 1 }));
        if (currentTrick) {
          setHistory((prev) => [{ trick: currentTrick, result: "miss" }, ...prev]);
        }
        const newLetters = [...letters, SKATE[letters.length]];
        setLetters(newLetters);
        playLetterReceived();
        if (newLetters.length === 5) {
          playMatchLose();
          setPhase("gameover");
        } else if (pool.length === 0) {
          playMatchWin();
          setPhase("win");
        } else {
          setPhase("idle");
        }
      }
    }
  };

  useEffect(() => {
    if (phase === "win" || phase === "gameover") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [phase]);

  const restart = () => {
    startGame();
  };

  const rolled = totalTricks - pool.length;
  const pct = totalTricks > 0 ? (rolled / totalTricks) * 100 : 0;

  return (
    <div
      onPointerDown={() => unlockGameAudio()}
      className="w-full flex flex-col items-center"
    >
      {/* Header */}
      <div className="w-full max-w-[700px] px-4 sm:px-6 pt-5 pb-0 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <button
            onClick={handleBackClick}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg border-[1.5px] border-border bg-card text-muted-foreground text-xs sm:text-[0.82rem] font-medium transition-all hover:border-primary hover:text-primary shrink-0"
          >
            ← {t.common.back}
          </button>
          <div className="flex items-center gap-2 shrink-0">
            <SoundToggleButton />
            <button
              onClick={() => setShowModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border-[1.5px] border-border bg-card text-muted-foreground text-xs sm:text-[0.82rem] font-medium transition-all hover:border-primary hover:text-primary"
            >
              <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor">
                <path d="M2 4h12v1.5H2zm0 3.5h12V9H2zm0 3.5h8v1.5H2z" />
              </svg>
              {t.classic.trickListButton}
            </button>
          </div>
        </div>
        <div className="text-center">
          <div className="flex items-center justify-center gap-2.5">
            <LogoIcon size={34} />
            <h1 className="text-2xl sm:text-[2rem] font-extrabold tracking-[-0.5px]">
              {t.gosMenu.title}
            </h1>
          </div>
          <p className="text-muted-foreground text-xs sm:text-[0.9rem] mt-1">{t.gosSolo.subtitle}</p>
        </div>
      </div>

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

      <div className="w-full max-w-[700px] px-5 pt-7 pb-10 flex flex-col gap-5">
        {deckError && (
          <div className="p-3 rounded-xl border border-miss/40 bg-miss/10 text-miss text-sm">
            <strong>{t.classic.deckErrorPrefix}</strong> {deckError}
          </div>
        )}

        {started && phase !== "gameover" && phase !== "win" && (
          <div
            className={`bg-card border rounded-[14px] p-[40px_24px] text-center min-h-[190px] flex flex-col items-center justify-center gap-2.5 relative overflow-hidden transition-all duration-300 ${
              judgeFlash === "hit"
                ? "border-hit shadow-[0_0_32px_rgba(34,197,94,0.4)]"
                : judgeFlash === "miss"
                  ? "border-miss animate-skuffle-shake"
                  : phase === "judging" || phase === "second-chance"
                    ? "border-[#A3FF12] shadow-[0_0_30px_rgba(163,255,18,0.3)]"
                    : "border-border"
            }`}
          >
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(163,255,18,0.06)_0%,transparent_70%)] pointer-events-none" />
            {!currentTrick && (
              <p className="text-muted-foreground text-base">{t.gosSolo.pressRoll}</p>
            )}
            {currentTrick && (
              <>
                {phase !== "spinning" && (
                  (() => {
                    const effectiveLevel = getEffectiveLevel(currentTrick);
                    return (
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    <span
                      className={`text-[0.7rem] font-semibold uppercase tracking-[0.08em] px-2.5 py-[3px] rounded-[20px] border border-current opacity-90 ${LEVEL_STYLES[effectiveLevel].text} ${LEVEL_STYLES[effectiveLevel].border}`}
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
                    );
                  })()
                )}
                <div
                  key={currentTrick.id + (phase === "spinning" ? "-spin" : "-final")}
                  className={`text-[2rem] font-extrabold tracking-[-0.5px] leading-[1.2] ${
                    phase === "spinning"
                      ? "animate-slot-spin text-[#A3FF12] opacity-75"
                      : "animate-skuffle-letter-pop text-foreground opacity-100"
                  }`}
                >
                  {currentTrick.name}
                </div>
                {phase !== "spinning" && (
                  <>
                    {getTrickDescription(currentTrick) && (
                      <p className="text-[0.84rem] text-muted-foreground leading-relaxed max-w-[560px]">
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
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <TrickDeckToggle
                        trickId={currentTrick.id}
                        isLoggedIn={isLoggedIn}
                        isLanded={isLanded}
                        busyTrickId={busyTrickId}
                        onToggleTrick={toggleTrick}
                        onOpenAuth={onOpenAuth}
                      />
                      <button
                        type="button"
                        onClick={() => onOpenTrickDetail(currentTrick)}
                        className="text-[0.74rem] font-semibold px-3 py-1 rounded-full border border-primary/40 bg-primary/10 text-primary hover:bg-primary/20 transition-all"
                      >
                        🎬 {t.proofVideos.openDetailButton}
                      </button>
                    </div>
                  </>
                )}
              </>
            )}
          </div>
        )}

        {(phase === "second-chance" || (phase === "judging" && letters.length === 4)) && (
          <div className="bg-[rgba(249,115,22,0.08)] border border-[rgba(249,115,22,0.4)] rounded-[10px] px-4 py-3 text-[0.85rem] text-primary text-center font-medium">
            {phase === "second-chance"
              ? t.gosSolo.secondAttemptNotice
              : t.gosSolo.lastChanceNotice}
          </div>
        )}

        {!started && (
          <button
            onClick={startGame}
            disabled={filteredPool.length === 0}
            className="w-full p-4 rounded-xl border-2 border-[#A3FF12] bg-[rgba(163,255,18,0.07)] text-[#A3FF12] text-[1.1rem] font-bold tracking-[0.02em] transition-all hover:bg-[rgba(163,255,18,0.14)] hover:shadow-[0_4px_24px_rgba(163,255,18,0.22)] active:scale-[0.97] disabled:opacity-35 disabled:cursor-not-allowed disabled:shadow-none"
          >
            {t.gosSolo.startGame(filteredPool.length)}
          </button>
        )}

        {started && phase === "idle" && (
          <button
            onClick={rollTrick}
            disabled={pool.length === 0}
            className="w-full p-4 rounded-xl bg-primary text-primary-foreground text-[1.1rem] font-bold tracking-[0.02em] transition-all hover:bg-[#ea6c0a] hover:shadow-[0_6px_28px_rgba(249,115,22,0.5)] active:scale-[0.97] disabled:bg-[#333] disabled:text-muted-foreground disabled:cursor-not-allowed disabled:shadow-none"
            style={{ boxShadow: "0 4px 20px rgba(249,115,22,0.35)" }}
          >
            {pool.length === 0 ? t.gosSolo.noTricksLeft : t.gosSolo.rollTrick}
          </button>
        )}

        {started && phase === "spinning" && (
          <button
            disabled
            className="w-full p-4 rounded-xl bg-primary text-primary-foreground text-[1.1rem] font-bold tracking-[0.02em] disabled:bg-[#333] disabled:text-muted-foreground disabled:cursor-not-allowed disabled:shadow-none"
          >
            {t.gosSolo.rolling}
          </button>
        )}

        {(phase === "judging" || phase === "second-chance") && (
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => judge("hit")}
              className="p-[15px] rounded-xl border-2 text-[1rem] font-bold tracking-[0.02em] transition-all bg-[rgba(34,197,94,0.1)] border-hit text-hit hover:bg-[rgba(34,197,94,0.2)] hover:shadow-[0_4px_20px_rgba(34,197,94,0.25)]"
            >
              {t.gosSolo.landedIt}
            </button>
            <button
              onClick={() => judge("miss")}
              className="p-[15px] rounded-xl border-2 text-[1rem] font-bold tracking-[0.02em] transition-all bg-[rgba(239,68,68,0.1)] border-miss text-miss hover:bg-[rgba(239,68,68,0.2)] hover:shadow-[0_4px_20px_rgba(239,68,68,0.25)]"
            >
              {t.gosSolo.missedIt}
            </button>
          </div>
        )}

        {/* SKATE Letters */}
        <div className="bg-card border border-border rounded-[14px] p-3.5 sm:p-5 flex items-center justify-center gap-1.5 sm:gap-2">
          {SKATE.map((l, i) => (
            <div key={l} className="flex items-center gap-1.5 sm:gap-2">
              <div
                className={`w-10 h-11 sm:w-[52px] sm:h-[60px] rounded-[10px] border-2 bg-surface2 flex items-center justify-center text-xl sm:text-[1.6rem] font-black transition-all duration-300 ${
                  i < letters.length
                    ? "border-miss text-miss bg-[rgba(239,68,68,0.08)] animate-letter-pop"
                    : letters.length === 4 && i === 4
                      ? "border-miss animate-danger-pulse text-[#333]"
                      : "border-border text-[#333]"
                }`}
              >
                {l}
              </div>
              {i < 4 && <span className="text-base sm:text-[1.2rem] text-[#333] font-black">·</span>}
            </div>
          ))}
        </div>

        {/* Result Card right below SKATE letters */}
        {phase === "win" && (
          <div className="bg-card border-2 border-[#A3FF12] rounded-[16px] p-5 sm:p-[30px_24px] text-center flex flex-col items-center gap-3 shadow-[0_0_45px_rgba(163,255,18,0.18)] animate-pop-in">
            <span className="text-4xl">🏆</span>
            <div className="text-2xl sm:text-[2rem] font-black text-[#A3FF12] tracking-[0.05em]">
              {t.gosSolo.winTitle}
            </div>
            <div className="text-muted-foreground text-xs sm:text-[0.9rem] leading-[1.4]">
              {letters.length === 0
                ? t.gosSolo.winPerfect(totalTricks)
                : t.gosSolo.winSurvived(totalTricks, letters.join("."))}
            </div>
            <StatsGrid rolled={stats.rolled} hit={stats.hit} missed={stats.missed} />
            <button
              onClick={restart}
              className="w-full p-3.5 sm:p-[15px] rounded-[12px] border-none bg-primary text-primary-foreground text-[1rem] font-bold tracking-[0.02em] transition-all hover:bg-[#ea6c0a] hover:shadow-[0_6px_28px_rgba(249,115,22,0.5)]"
              style={{ boxShadow: "0 4px 20px rgba(249,115,22,0.35)" }}
            >
              {t.gosSolo.playAgain}
            </button>
          </div>
        )}

        {phase === "gameover" && (
          <div className="bg-card border-2 border-miss rounded-[16px] p-5 sm:p-[30px_24px] text-center flex flex-col items-center gap-3 shadow-[0_0_40px_rgba(239,68,68,0.25)] animate-pop-in">
            <div className="text-2xl sm:text-[2.2rem] font-black text-miss tracking-[0.12em]">
              {t.gosSolo.gameOverTitle}
            </div>
            <div className="text-muted-foreground text-xs sm:text-[0.9rem]">{t.gosSolo.gameOverDesc}</div>
            <StatsGrid rolled={stats.rolled} hit={stats.hit} missed={stats.missed} />
            {currentTrick && (
              <p className="text-[0.82rem] text-muted-foreground">
                {t.gosSolo.fellOn}{" "}
                <span className="text-foreground font-semibold">{currentTrick.name}</span>
                {pool.length > 0 && <span> {t.gosSolo.leftUnplayed(pool.length)}</span>}
              </p>
            )}
            <button
              onClick={restart}
              className="w-full p-3.5 sm:p-[15px] rounded-[12px] border-none bg-primary text-primary-foreground text-[1rem] font-bold tracking-[0.02em] transition-all hover:bg-[#ea6c0a] hover:shadow-[0_6px_28px_rgba(249,115,22,0.5)]"
              style={{ boxShadow: "0 4px 20px rgba(249,115,22,0.35)" }}
            >
              {t.gosSolo.playAgain}
            </button>
          </div>
        )}

        {started && phase !== "gameover" && phase !== "win" && (
          <div className="bg-card border border-border rounded-[14px] p-[16px_20px] flex items-center gap-4">
            <div className="flex flex-col gap-[2px] shrink-0">
              <span className="text-[0.72rem] text-muted-foreground font-medium uppercase tracking-[0.06em]">
                {t.gosSolo.tricksRolled}
              </span>
              <span className="text-[1.5rem] font-black text-[#A3FF12] leading-none">
                {rolled}
              </span>
              <span className="text-[0.72rem] text-muted-foreground">
                {t.gosSolo.ofTotalTricks(totalTricks)}
              </span>
            </div>
            <div className="flex-1 h-2 bg-surface2 rounded overflow-hidden">
              <div
                className="h-full bg-[#A3FF12] rounded transition-all duration-500"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        )}

        {!started && (
          <FilterPanel
            filters={filters}
            onChange={setFilters}
            locked={started}
            isLoggedIn={isLoggedIn}
            landedCount={landedIds.size}
          />
        )}

        <div className="bg-card border border-border rounded-[14px] p-[18px_20px]">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[0.75rem] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              {t.gosSolo.thisGame}
            </span>
            <span className="text-[0.75rem] text-muted-foreground">
              {t.gosSolo.summaryCounts(stats.hit, stats.missed)}
            </span>
          </div>
          {history.length === 0 ? (
            <p className="text-muted-foreground text-[0.85rem] text-center p-[10px_0]">
              {t.gosSolo.noTricksYet}
            </p>
          ) : (
            <div className="flex flex-col gap-[6px] max-h-[220px] overflow-y-auto pr-1">
              {history.map((h, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between p-[8px_12px] bg-surface2 rounded-[8px] text-[0.88rem] gap-2"
                >
                  <div className="flex items-center min-w-0">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 mr-1.5 ${
                        h.result === "hit" ? "bg-hit" : "bg-miss"
                      }`}
                    />
                    <span className="text-foreground truncate">{h.trick.name}</span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[0.68rem] text-muted-foreground px-1.5 py-[1px] rounded border border-border">
                      {t.stances[h.trick.stance]}
                    </span>
                    {(() => {
                      const hLvl = getEffectiveLevel(h.trick);
                      return (
                        <span
                          className={`text-[0.7rem] font-medium px-2 py-[2px] rounded-[10px] border border-current opacity-85 ${LEVEL_STYLES[hLvl].text} ${LEVEL_STYLES[hLvl].border}`}
                        >
                          {hLvl}. {getLevelName(hLvl)}
                        </span>
                      );
                    })()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {showModal && (
        <TrickListModal
          onClose={() => setShowModal(false)}
          isLoggedIn={isLoggedIn}
          landedIds={landedIds}
          isLanded={isLanded}
          busyTrickId={busyTrickId}
          deckError={deckError}
          toggleTrick={toggleTrick}
          onOpenAuth={onOpenAuth}
          onOpenTrickDetail={onOpenTrickDetail}
          formatNumber={formatNumber}
        />
      )}
    </div>
  );
};

const StatsGrid = ({ rolled, hit, missed }: { rolled: number; hit: number; missed: number }) => {
  const { t } = useLanguage();
  return (
    <div className="grid grid-cols-3 gap-3 w-full mt-1.5">
      {[
        { value: rolled, label: t.gosSolo.statRolled, color: "text-foreground" },
        { value: hit, label: t.gosSolo.statLanded, color: "text-hit" },
        { value: missed, label: t.gosSolo.statMissed, color: "text-miss" },
      ].map((s) => (
        <div
          key={s.label}
          className="bg-surface2 border border-border rounded-[10px] p-[14px_10px] flex flex-col items-center gap-1"
        >
          <span className={`text-[1.8rem] font-extrabold ${s.color}`}>{s.value}</span>
          <span className="text-[0.72rem] text-muted-foreground font-medium uppercase tracking-[0.06em]">
            {s.label}
          </span>
        </div>
      ))}
    </div>
  );
};

interface TrickListModalProps {
  onClose: () => void;
  isLoggedIn: boolean;
  landedIds: Set<number>;
  isLanded: (id: number) => boolean;
  busyTrickId: number | null;
  deckError: string | null;
  toggleTrick: (id: number) => void;
  onOpenAuth: () => void;
  onOpenTrickDetail: (trick: TrickItem) => void;
  formatNumber: (n: number) => string;
}

const TrickListModal = ({
  onClose,
  isLoggedIn,
  landedIds,
  isLanded,
  busyTrickId,
  deckError,
  toggleTrick,
  onOpenAuth,
  onOpenTrickDetail,
  formatNumber,
}: TrickListModalProps) => {
  const { t, getLevelName, getFamilyLabel, getTrickDescription } = useLanguage();
  const { getEffectiveLevel, tricksByEffectiveLevel } = useCommunityLevels();
  const [search, setSearch] = useState("");
  const [selectedLevel, setSelectedLevel] = useState<TrickLevel | "all">("all");
  const [selectedFamily, setSelectedFamily] = useState<TrickFamily | "all">("all");
  const [selectedStance, setSelectedStance] = useState<TrickStance | "all">("all");
  const [deckMode, setDeckMode] = useState<DeckFilterMode>("all");

  const filteredTricks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return TRICKS_DATA.filter((item) => {
      if (selectedLevel !== "all" && getEffectiveLevel(item) !== selectedLevel) return false;
      if (selectedFamily !== "all" && item.family !== selectedFamily) return false;
      if (selectedStance !== "all" && item.stance !== selectedStance) return false;
      if (deckMode === "landed" && !landedIds.has(item.id)) return false;
      if (deckMode === "not_landed" && landedIds.has(item.id)) return false;
      if (q && !item.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [search, selectedLevel, selectedFamily, selectedStance, deckMode, landedIds, getEffectiveLevel]);

  const groupedByLevel = useMemo(() => {
    const groups: Partial<Record<TrickLevel, TrickItem[]>> = {};
    for (const item of filteredTricks) {
      const lvl = getEffectiveLevel(item);
      if (!groups[lvl]) groups[lvl] = [];
      groups[lvl]!.push(item);
    }
    return LEVELS.filter((lvl) => (groups[lvl]?.length ?? 0) > 0).map((lvl) => ({
      level: lvl,
      items: groups[lvl]!,
    }));
  }, [filteredTricks, getEffectiveLevel]);

  return (
    <div
      className="fixed inset-0 bg-black/75 z-[100] flex items-center justify-center p-4 backdrop-blur-[4px]"
      onClick={onClose}
    >
      <div
        className="bg-card border border-border rounded-[16px] w-full max-w-[760px] max-h-[88vh] flex flex-col overflow-hidden animate-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-[22px] py-[16px] border-b border-border shrink-0">
          <div className="flex flex-col gap-[2px]">
            <h2 className="text-[1.1rem] font-bold text-foreground">{t.trickList.title}</h2>
            <span className="text-[0.76rem] text-muted-foreground">
              {t.common.ofTotal(filteredTricks.length, TRICKS_DATA.length)}
              {isLoggedIn ? ` ${t.trickList.inMyDeck(landedIds.size)}` : ""}
            </span>
          </div>
          <button
            onClick={onClose}
            className="w-[32px] h-[32px] rounded-lg border border-border bg-surface2 text-muted-foreground text-[1.1rem] flex items-center justify-center transition-all hover:border-primary hover:text-primary"
          >
            ✕
          </button>
        </div>

        {/* Filters */}
        <div className="px-[22px] py-3 border-b border-border bg-surface2/50 flex flex-col gap-2.5 shrink-0">
          {deckError && (
            <div className="p-2.5 rounded-lg border border-miss/40 bg-miss/10 text-miss text-xs">
              <strong>{t.common.errorPrefix}</strong> {deckError}
            </div>
          )}
          <input
            type="text"
            placeholder={t.trickList.searchPlaceholder}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-border bg-surface2 text-foreground text-sm focus:border-primary outline-none"
          />
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <select
              value={selectedLevel}
              onChange={(e) => {
                const v = e.target.value;
                setSelectedLevel(v === "all" ? "all" : (Number(v) as TrickLevel));
              }}
              className="px-2.5 py-1.5 rounded-lg border border-border bg-surface2 text-foreground text-xs focus:border-primary outline-none"
            >
              <option value="all">{t.deck.levelAll(LEVELS.length)}</option>
              {LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}. {getLevelName(lvl)} ({tricksByEffectiveLevel[lvl]?.length ?? 0})
                </option>
              ))}
            </select>

            <select
              value={selectedStance}
              onChange={(e) => setSelectedStance(e.target.value as TrickStance | "all")}
              className="px-2.5 py-1.5 rounded-lg border border-border bg-surface2 text-foreground text-xs focus:border-primary outline-none"
            >
              <option value="all">{t.deck.stanceAll}</option>
              {STANCES.map((s) => (
                <option key={s} value={s}>
                  {t.stances[s]}
                </option>
              ))}
            </select>

            <select
              value={selectedFamily}
              onChange={(e) => setSelectedFamily(e.target.value as TrickFamily | "all")}
              className="px-2.5 py-1.5 rounded-lg border border-border bg-surface2 text-foreground text-xs focus:border-primary outline-none"
            >
              <option value="all">{t.deck.familyAll(FAMILIES.length)}</option>
              {FAMILIES.map((f) => (
                <option key={f} value={f}>
                  {getFamilyLabel(f)}
                </option>
              ))}
            </select>

            <select
              value={deckMode}
              onChange={(e) => setDeckMode(e.target.value as DeckFilterMode)}
              disabled={!isLoggedIn}
              className="px-2.5 py-1.5 rounded-lg border border-border bg-surface2 text-foreground text-xs focus:border-primary outline-none disabled:opacity-50"
            >
              <option value="all">{t.trickList.deckAll}</option>
              <option value="landed">{t.trickList.deckLanded}</option>
              <option value="not_landed">{t.trickList.deckNotLanded}</option>
            </select>
          </div>
          {isLoggedIn ? (
            <p className="text-[0.7rem] text-muted-foreground">{t.trickList.tapHint}</p>
          ) : (
            <div className="flex items-center justify-between gap-2 text-[0.72rem] text-muted-foreground">
              <span>{t.trickList.signInHint}</span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAuth();
                }}
                className="text-primary font-semibold hover:underline shrink-0"
              >
                {t.common.enterNow}
              </button>
            </div>
          )}
        </div>

        {/* List grouped by 10 Levels */}
        <div className="overflow-y-auto px-[22px] py-5 flex flex-col gap-5">
          {groupedByLevel.length === 0 ? (
            <p className="text-center text-muted-foreground text-sm py-8">
              {t.trickList.emptyFilter}
            </p>
          ) : (
            groupedByLevel.map(({ level, items }, i) => {
              const lvlStyle = LEVEL_STYLES[level];
              return (
                <div key={level} className="flex flex-col gap-[10px]">
                  {i > 0 && <div className="h-px bg-border my-1" />}
                  <div className="flex items-center gap-[10px]">
                    <span className={`w-[9px] h-[9px] rounded-full shrink-0 ${lvlStyle.dot}`} />
                    <h3 className={`text-[0.92rem] font-bold ${lvlStyle.text}`}>
                      {t.trickList.levelHeader(level, getLevelName(level))}
                    </h3>
                    <span className="text-[0.7rem] px-2 py-[2px] rounded-[10px] bg-surface2 text-muted-foreground border border-border">
                      {formatNumber(items.length)}
                    </span>
                  </div>
                  <div className="flex flex-col gap-2">
                    {items.map((item) => {
                      const landed = isLoggedIn && isLanded(item.id);
                      const isBusy = busyTrickId === item.id;
                      const desc = getTrickDescription(item);
                      return (
                        <div
                          key={item.id}
                          className={`p-3 rounded-xl border transition-all flex items-start justify-between gap-3 ${
                            landed
                              ? "bg-[rgba(34,197,94,0.08)] border-hit/50"
                              : "bg-surface2 border-border"
                          }`}
                        >
                          <div className="flex flex-col gap-1.5 min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${lvlStyle.dot}`} />
                              <span className="text-sm font-bold text-foreground">{item.name}</span>
                              <CommunityLevelBadge trick={item} compact />
                              <span className="text-[0.68rem] text-muted-foreground">
                                · {t.stances[item.stance]} · {getFamilyLabel(item.family)}
                              </span>
                            </div>
                            {desc && (
                              <p className="text-xs text-muted-foreground leading-relaxed">{desc}</p>
                            )}
                            <TrickReportDescriptionControl
                              trick={item}
                              isLoggedIn={isLoggedIn}
                              onOpenAuth={onOpenAuth}
                              compact
                              align="start"
                            />
                            <TrickLevelVoteControl
                              trick={item}
                              isLoggedIn={isLoggedIn}
                              onOpenAuth={onOpenAuth}
                              compact
                              align="start"
                            />
                            <div className="flex items-center gap-2 flex-wrap">
                              <TrickVideoButtons trick={item} compact align="start" />
                              <button
                                type="button"
                                onClick={() => onOpenTrickDetail(item)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-primary/40 bg-primary/10 text-primary text-[0.7rem] font-semibold hover:bg-primary/20 transition-all"
                              >
                                🎬 {t.proofVideos.openDetailButton}
                              </button>
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              if (!isLoggedIn) {
                                onClose();
                                onOpenAuth();
                                return;
                              }
                              toggleTrick(item.id);
                            }}
                            className={`text-[0.72rem] font-bold px-3 py-1.5 rounded-lg border transition-all shrink-0 disabled:opacity-50 ${
                              landed
                                ? "border-hit text-hit bg-[rgba(34,197,94,0.12)] hover:bg-[rgba(34,197,94,0.2)]"
                                : "border-border text-muted-foreground bg-card hover:border-primary hover:text-foreground"
                            }`}
                          >
                            {isBusy
                              ? "..."
                              : landed
                                ? t.deck.landedBadge
                                : t.deck.notLandedBadge}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

type Screen = AppScreen;

const HIDE_BOTTOM_NAV_SCREENS = new Set<Screen>([
  "gos-solo",
  "gos-local",
  "gos-online",
]);

export default function App() {
  const { t, formatNumber } = useLanguage();
  const initialRoute = useMemo(
    () =>
      typeof window !== "undefined"
        ? parseRoute(window.location.pathname)
        : { screen: "home" as Screen, showTrickList: false, trickId: null, inviteToken: null },
    []
  );
  const [screen, setScreenState] = useState<Screen>(initialRoute.screen);
  const [inDeckMatch, setInDeckMatch] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined" && window.location.pathname === "/batalha") {
      navigateToPath("/deck/batalha", true);
    }
  }, []);
  const [inviteToken, setInviteToken] = useState<string | null>(initialRoute.inviteToken);
  const [initialOnlineGameId, setInitialOnlineGameId] = useState<string | null>(null);
  const [initialDeckGameId, setInitialDeckGameId] = useState<string | null>(null);
  const [showTrickList, setShowTrickList] = useState(initialRoute.showTrickList);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showExitAppConfirm, setShowExitAppConfirm] = useState(false);
  const [savedGames, setSavedGames] = useState<SavedGameRecord[]>(() => {
    migrateLegacyLocalGame();
    return listSavedGames();
  });
  const [resumingGame, setResumingGame] = useState<SavedGameRecord | null>(null);
  const childBackHandlerRef = useRef<(() => boolean) | null>(null);

  const [detailTrick, setDetailTrick] = useState<TrickItem | null>(() =>
    initialRoute.trickId !== null ? trickById.get(initialRoute.trickId) ?? null : null
  );

  const setScreen = useCallback((next: Screen) => {
    setShowTrickList(false);
    setDetailTrick(null);
    setScreenState(next);
    navigateToPath(screenToPath(next));
  }, []);

  const openTrickList = useCallback(() => {
    setDetailTrick(null);
    setShowTrickList(true);
    navigateToPath("/lista");
  }, []);

  const closeTrickList = useCallback(() => {
    setShowTrickList(false);
    navigateToPath(screenToPath(screen));
  }, [screen]);

  const openTrickDetail = useCallback((tr: TrickItem) => {
    setDetailTrick(tr);
    navigateToPath(`/manobra/${tr.id}`);
  }, []);

  const closeTrickDetail = useCallback(() => {
    setDetailTrick(null);
    if (
      typeof window !== "undefined" &&
      window.location.pathname.startsWith("/manobra/")
    ) {
      navigateToPath(showTrickList ? "/lista" : screenToPath(screen));
    }
  }, [screen, showTrickList]);

  useEffect(() => {
    const onPopState = () => {
      const parsed = parseRoute(window.location.pathname);
      if (parsed.trickId !== null) {
        setDetailTrick(trickById.get(parsed.trickId) ?? null);
        return;
      }
      setDetailTrick(null);
      setShowTrickList(parsed.showTrickList);
      setInviteToken(parsed.inviteToken);
      setScreenState(parsed.screen);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const refreshSavedGames = useCallback(() => {
    setSavedGames(listSavedGames());
  }, []);

  const registerBackHandler = useCallback((fn: (() => boolean) | null) => {
    childBackHandlerRef.current = fn;
  }, []);

  const navStateRef = useRef({
    screen,
    showTrickList,
    detailTrick,
    showAuthModal,
    showExitAppConfirm,
  });
  navStateRef.current = {
    screen,
    showTrickList,
    detailTrick,
    showAuthModal,
    showExitAppConfirm,
  };

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let listenerHandle: { remove: () => Promise<void> } | null = null;

    CapacitorApp.addListener("backButton", () => {
      const cur = navStateRef.current;

      if (childBackHandlerRef.current && childBackHandlerRef.current()) {
        return;
      }

      if (cur.showAuthModal) {
        setShowAuthModal(false);
        return;
      }
      if (cur.detailTrick) {
        closeTrickDetail();
        return;
      }
      if (cur.showTrickList) {
        closeTrickList();
        return;
      }
      if (cur.showExitAppConfirm) {
        setShowExitAppConfirm(false);
        return;
      }

      if (
        cur.screen === "gos-solo" ||
        cur.screen === "gos-local" ||
        cur.screen === "gos-online" ||
        cur.screen === "gos-saved"
      ) {
        setResumingGame(null);
        setScreen("gos-menu");
        return;
      }
      if (cur.screen !== "home") {
        setScreen("home");
        return;
      }

      setShowExitAppConfirm(true);
    }).then((handle) => {
      listenerHandle = handle;
    });

    return () => {
      listenerHandle?.remove();
    };
  }, [closeTrickDetail, closeTrickList, setScreen]);

  const {
    user,
    authReady,
    isAdmin,
    landedIds,
    unverifiedIds,
    proofVideos,
    consistencyVideos,
    bestApprovedVideos,
    trickPercentages,
    loading: deckLoading,
    busyTrickId,
    deckError,
    isLanded,
    toggleTrick,
    saveProofVideo,
    saveConsistencyVideo,
    removeProofVideo,
    markTricksLanded,
    refreshDeck,
  } = useUserDeck();

  useEffect(() => {
    if (!user) return;
    if (screen === "invite" && inviteToken) return;
    const pending = getPendingInviteToken();
    if (pending) {
      clearPendingInviteToken();
      setInviteToken(pending);
      setScreenState("invite");
      navigateToPath(`/convite/${pending}`);
    }
  }, [user, screen, inviteToken]);

  const [feedRevision, setFeedRevision] = useState(0);
  const [pendingAdminCount, setPendingAdminCount] = useState(0);
  const [myProfile, setMyProfile] = useState<ProfileItem | null>(null);
  const [showCompleteProfileModal, setShowCompleteProfileModal] = useState(false);
  const [showShareDeckModal, setShowShareDeckModal] = useState(false);
  const [myRankingPos, setMyRankingPos] = useState<number | null>(null);
  const [deckAttentionCount, setDeckAttentionCount] = useState(0);
  const [swUpdateWaiting, setSwUpdateWaiting] = useState(false);
  const [bootReady, setBootReady] = useState(false);

  useEffect(() => {
    if (bootReady) return;
    if (authReady && (!user || !deckLoading)) {
      setBootReady(true);
    }
  }, [bootReady, authReady, user, deckLoading]);

  const isInActiveMatch =
    inDeckMatch ||
    screen === "gos-solo" ||
    screen === "gos-local" ||
    screen === "gos-online";

  useEffect(() => {
    return subscribeSwUpdate(setSwUpdateWaiting);
  }, []);

  useEffect(() => {
    if (swUpdateWaiting && !isInActiveMatch) {
      applySwUpdate();
    }
  }, [swUpdateWaiting, isInActiveMatch]);

  useEffect(() => {
    if (!user?.id) {
      setMyRankingPos(null);
      return;
    }
    fetchDeckGameLeaderboard()
      .then((rows) => {
        const idx = rows.findIndex((r) => r.user_id === user.id);
        setMyRankingPos(idx >= 0 ? idx + 1 : null);
      })
      .catch(() => {});
  }, [user?.id, feedRevision]);

  const refreshDeckAttention = useCallback(async (uid: string) => {
    try {
      const list = await listMyDeckGames(uid);
      const count = list.filter((g) => {
        if (g.status === "waiting" && g.guest_id === uid) return true;
        if (g.status === "rps") {
          const myChoice = g.host_id === uid ? g.host_rps : g.guest_rps;
          if (myChoice === null) return true;
        }
        if (g.status === "active" && g.turn_user_id === uid) return true;
        return false;
      }).length;
      setDeckAttentionCount(count);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!user?.id) {
      setDeckAttentionCount(0);
      return;
    }
    const uid = user.id;
    refreshDeckAttention(uid);
    const ch = supabase
      .channel(`deck-attention-${uid}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "deck_games" },
        () => {
          refreshDeckAttention(uid);
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [user?.id, refreshDeckAttention]);

  useEffect(() => {
    if (!user?.id) {
      setMyProfile(null);
      setShowCompleteProfileModal(false);
      return;
    }
    let cancelled = false;
    getMyProfile(user.id)
      .then((prof) => {
        if (cancelled) return;
        setMyProfile(prof);
        if (prof && !prof.is_profile_complete && screen !== "invite") {
          const skipKey = `skuffle_profile_prompt_skipped_${user.id}`;
          if (typeof window !== "undefined" && !window.localStorage.getItem(skipKey)) {
            setShowCompleteProfileModal(true);
          }
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  useEffect(() => {
    if (!isAdmin) {
      setPendingAdminCount(0);
      return;
    }
    fetchPendingValidationCount().then(setPendingAdminCount).catch(() => {});
  }, [isAdmin, feedRevision]);

  const handleSaveProofVideo = useCallback(
    async (
      trick: TrickItem,
      effectiveLevel: TrickLevel,
      url: string,
      startSeconds?: number | null,
      endSeconds?: number | null
    ) => {
      const saved = await saveProofVideo(
        trick,
        effectiveLevel,
        url,
        startSeconds,
        endSeconds
      );
      setFeedRevision((r) => r + 1);
      return saved;
    },
    [saveProofVideo]
  );

  const handleSaveConsistencyVideo = useCallback(
    async (
      trick: TrickItem,
      effectiveLevel: TrickLevel,
      url: string,
      startSeconds?: number | null,
      endSeconds?: number | null
    ) => {
      const saved = await saveConsistencyVideo(
        trick,
        effectiveLevel,
        url,
        startSeconds,
        endSeconds
      );
      setFeedRevision((r) => r + 1);
      return saved;
    },
    [saveConsistencyVideo]
  );

  const handleRemoveProofVideo = useCallback(
    async (trickId: number) => {
      await removeProofVideo(trickId);
      setFeedRevision((r) => r + 1);
    },
    [removeProofVideo]
  );

  const handleToggleTrick = useCallback(
    async (trickId: number) => {
      const result = await toggleTrick(trickId);
      if (result === "NEEDS_PROOF") {
        const found = trickById.get(trickId);
        if (found) openTrickDetail(found);
      } else if (result === "REMOVED") {
        setFeedRevision((r) => r + 1);
      }
    },
    [toggleTrick, openTrickDetail]
  );

  const isLoggedIn = Boolean(user);

  const renderTrickDetailModal = () => (
    <TrickDetailModal
      trick={detailTrick}
      isOpen={Boolean(detailTrick)}
      onClose={closeTrickDetail}
      userId={user?.id ?? null}
      myProofVideo={detailTrick ? proofVideos.get(detailTrick.id) : undefined}
      myConsistencyVideo={detailTrick ? consistencyVideos.get(detailTrick.id) : undefined}
      effectivePct={detailTrick ? trickPercentages.get(detailTrick.id) ?? 0 : 0}
      isUnverified={detailTrick ? unverifiedIds.has(detailTrick.id) : false}
      onSaveProofVideo={handleSaveProofVideo}
      onSaveConsistencyVideo={handleSaveConsistencyVideo}
      onRemoveProofVideo={handleRemoveProofVideo}
      onOpenAuth={() => setShowAuthModal(true)}
    />
  );

  const showBottomNav = !HIDE_BOTTOM_NAV_SCREENS.has(screen) && !inDeckMatch;
  const activeBottomTab: BottomNavTab = showTrickList
    ? "list"
    : isDeckHubScreen(screen)
    ? "deck"
    : screen === "feed"
    ? "feed"
    : "home";

  const handleBottomNavSelect = (tab: BottomNavTab) => {
    if (tab === "home") setScreen("home");
    else if (tab === "deck") {
      if (landedIds.size >= 10 && Boolean(myProfile?.is_profile_complete)) {
        setScreen("deck-battle");
      } else {
        setScreen("deck");
      }
    } else if (tab === "feed") setScreen("feed");
    else if (tab === "list") openTrickList();
  };

  const renderActiveScreen = () => {
    if (screen === "settings") {
      return (
        <SettingsScreen
          onBack={() => setScreen("home")}
          onOpenDonate={() => setScreen("donate")}
          onShareDeck={() => setShowShareDeckModal(true)}
          userId={user?.id ?? null}
          profile={myProfile}
          onProfileUpdated={(updated) => setMyProfile(updated)}
        />
      );
    }

    if (screen === "classic") {
      return (
        <>
          <AuthModal isOpen={showAuthModal} onClose={() => setShowAuthModal(false)} onSuccess={() => {}} />
          <ClassicScreen
            onBack={() => setScreen("home")}
            isLoggedIn={isLoggedIn}
            landedIds={landedIds}
            isLanded={isLanded}
            busyTrickId={busyTrickId}
            deckError={deckError}
            toggleTrick={handleToggleTrick}
            onOpenAuth={() => setShowAuthModal(true)}
            onOpenTrickDetail={openTrickDetail}
          />
        </>
      );
    }
  if (screen === "gos-menu") {
    return (
      <div className="w-full flex flex-col items-center min-h-screen p-6">
        <div className="w-full max-w-[700px] flex items-center justify-between mb-6">
          <button
            onClick={() => setScreen("home")}
            className="px-3.5 py-2 rounded-lg border-[1.5px] border-border bg-card text-muted-foreground text-[0.82rem] font-medium hover:border-primary hover:text-primary transition-all"
          >
            ← {t.common.back}
          </button>
          <div className="flex items-center gap-2.5">
            <LogoIcon size={32} />
            <h1 className="text-xl font-extrabold tracking-[-0.4px]">{t.gosMenu.title}</h1>
          </div>
          <div className="w-[76px]" />
        </div>

        <div className="w-full max-w-[700px] flex flex-col gap-4 pt-2">
          <p className="text-center text-muted-foreground text-sm mb-1">{t.gosMenu.chooseMode}</p>

          {/* Solo */}
          <button
            onClick={() => {
              setResumingGame(null);
              setScreen("gos-solo");
            }}
            className="w-full bg-card border-[1.5px] border-border rounded-[16px] p-[22px] text-left flex items-center justify-between gap-4 transition-all duration-200 hover:-translate-y-[2px] hover:border-insane hover:shadow-[0_8px_28px_rgba(236,72,153,0.25)] group"
          >
            <div className="flex items-center gap-4">
              <span className="text-3xl">🏆</span>
              <div>
                <div className="text-[1.1rem] font-extrabold text-insane">{t.gosMenu.soloTitle}</div>
                <div className="text-[0.82rem] text-muted-foreground mt-0.5">{t.gosMenu.soloDesc}</div>
              </div>
            </div>
            <span className="text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-insane border border-insane/50 rounded-[20px] px-2.5 py-1 shrink-0">
              {t.gosMenu.soloBadge}
            </span>
          </button>

          {/* Local */}
          <button
            onClick={() => {
              setResumingGame(null);
              setScreen("gos-local");
            }}
            className="w-full bg-card border-[1.5px] border-border rounded-[16px] p-[22px] text-left flex items-center justify-between gap-4 transition-all duration-200 hover:-translate-y-[2px] hover:border-primary hover:shadow-[0_8px_28px_rgba(249,115,22,0.25)] group"
          >
            <div className="flex items-center gap-4">
              <span className="text-3xl">🤝</span>
              <div>
                <div className="text-[1.1rem] font-extrabold text-primary">{t.gosMenu.localTitle}</div>
                <div className="text-[0.82rem] text-muted-foreground mt-0.5">{t.gosMenu.localDesc}</div>
              </div>
            </div>
            <span className="text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-primary border border-primary/50 rounded-[20px] px-2.5 py-1 shrink-0">
              {t.gosMenu.localBadge}
            </span>
          </button>

          {/* Online 1x1 */}
          <button
            type="button"
            onClick={() => setScreen("gos-online")}
            className="w-full bg-card border-[1.5px] border-border rounded-[16px] p-[22px] text-left flex items-center justify-between gap-4 transition-all duration-200 hover:-translate-y-[2px] hover:border-[#A3FF12] hover:shadow-[0_8px_28px_rgba(163,255,18,0.2)] group"
          >
            <div className="flex items-center gap-4">
              <span className="text-3xl">🌐</span>
              <div>
                <div className="text-[1.1rem] font-extrabold text-[#A3FF12]">{t.gosMenu.onlineTitle}</div>
                <div className="text-[0.82rem] text-muted-foreground mt-0.5">{t.gosMenu.onlineDesc}</div>
              </div>
            </div>
            <span className="text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-[#A3FF12] border border-[#A3FF12]/50 rounded-[20px] px-2.5 py-1 shrink-0">
              {t.gosMenu.onlineBadge}
            </span>
          </button>

          {/* Saved games */}
          <button
            type="button"
            onClick={() => {
              refreshSavedGames();
              setScreen("gos-saved");
            }}
            className="w-full bg-card border-[1.5px] border-border rounded-[16px] p-[18px_22px] text-left flex items-center justify-between gap-4 transition-all duration-200 hover:-translate-y-[2px] hover:border-foreground/50 group"
          >
            <div className="flex items-center gap-3.5">
              <span className="text-2xl">💾</span>
              <div>
                <div className="text-[0.98rem] font-bold text-foreground">{t.gosMenu.savedTitle}</div>
                <div className="text-[0.76rem] text-muted-foreground">{t.gosMenu.savedDesc}</div>
              </div>
            </div>
            <span className="text-[0.72rem] font-bold text-foreground bg-surface2 border border-border rounded-[12px] px-2.5 py-0.5 shrink-0">
              {savedGames.length}
            </span>
          </button>
        </div>
      </div>
    );
  }
  if (screen === "gos-saved") {
    return (
      <SavedGamesScreen
        games={savedGames}
        onResume={(game) => {
          setResumingGame(game);
          setScreen(game.mode === "solo" ? "gos-solo" : "gos-local");
        }}
        onDelete={(id) => {
          setSavedGames(deleteSavedGame(id));
        }}
        onBack={() => setScreen("gos-menu")}
      />
    );
  }
  if (screen === "gos-online") {
    return (
      <>
        <AuthModal isOpen={showAuthModal} onClose={() => setShowAuthModal(false)} onSuccess={() => {}} />
        <OnlineGameOfSkate
          onBack={() => {
            setInitialOnlineGameId(null);
            setScreen("gos-menu");
          }}
          userId={user?.id ?? null}
          landedIds={landedIds}
          markTricksLanded={markTricksLanded}
          initialGameId={initialOnlineGameId}
          isProfileComplete={Boolean(myProfile?.is_profile_complete)}
          onOpenCompleteProfile={() => setShowCompleteProfileModal(true)}
          onOpenAuth={() => setShowAuthModal(true)}
          onOpenTrickDetail={openTrickDetail}
          onRegisterBackHandler={registerBackHandler}
        />
      </>
    );
  }
  if (screen === "invite" && inviteToken) {
    return (
      <>
        <AuthModal isOpen={showAuthModal} onClose={() => setShowAuthModal(false)} onSuccess={() => {}} />
        <InviteLandingScreen
          token={inviteToken}
          userId={user?.id ?? null}
          landedCount={landedIds.size}
          isProfileComplete={Boolean(myProfile?.is_profile_complete)}
          onOpenCompleteProfile={() => setShowCompleteProfileModal(true)}
          onOpenAuth={() => setShowAuthModal(true)}
          onGoHome={() => {
            clearPendingInviteToken();
            setInviteToken(null);
            setScreen("home");
          }}
          onGoToDeck={() => setScreen("deck")}
          onAccepted={(mode, gameId) => {
            clearPendingInviteToken();
            setInviteToken(null);
            if (mode === "online_gos") {
              setInitialOnlineGameId(gameId);
              setScreen("gos-online");
            } else {
              setInitialDeckGameId(gameId);
              setScreen("deck-battle");
            }
          }}
        />
      </>
    );
  }
  if (screen === "gos-solo") {
    return (
      <>
        <AuthModal isOpen={showAuthModal} onClose={() => setShowAuthModal(false)} onSuccess={() => {}} />
        <GameOfSkateScreen
          key={resumingGame?.id || "solo-new"}
          onBack={() => {
            setResumingGame(null);
            setScreen("gos-menu");
          }}
          isLoggedIn={isLoggedIn}
          landedIds={landedIds}
          isLanded={isLanded}
          busyTrickId={busyTrickId}
          deckError={deckError}
          toggleTrick={handleToggleTrick}
          onOpenAuth={() => setShowAuthModal(true)}
          onOpenTrickDetail={openTrickDetail}
          initialSavedGame={resumingGame?.mode === "solo" ? resumingGame : null}
          onSavedGamesChange={refreshSavedGames}
          onRegisterBackHandler={registerBackHandler}
        />
      </>
    );
  }
  if (screen === "gos-local") {
    return (
      <>
        <AuthModal isOpen={showAuthModal} onClose={() => setShowAuthModal(false)} onSuccess={() => {}} />
        <LocalGameOfSkate
          key={resumingGame?.id || "local-new"}
          onBack={() => {
            setResumingGame(null);
            setScreen("gos-menu");
          }}
          userId={user?.id ?? null}
          landedIds={landedIds}
          markTricksLanded={markTricksLanded}
          initialSavedGame={resumingGame?.mode === "local" ? resumingGame : null}
          onSavedGamesChange={refreshSavedGames}
          onRegisterBackHandler={registerBackHandler}
          onOpenAuth={() => setShowAuthModal(true)}
          onOpenTrickDetail={openTrickDetail}
        />
      </>
    );
  }
  if (screen === "deck-import") {
    return (
      <>
        <AuthModal isOpen={showAuthModal} onClose={() => setShowAuthModal(false)} onSuccess={() => {}} />
        <BulkImportScreen
          onBack={() => setScreen("deck")}
          userId={user?.id ?? null}
          proofVideos={proofVideos}
          onOpenAuth={() => setShowAuthModal(true)}
          onImportComplete={async () => {
            await refreshDeck();
            setFeedRevision((r) => r + 1);
          }}
        />
      </>
    );
  }
  if (isDeckHubScreen(screen)) {
    return (
      <>
        <AuthModal isOpen={showAuthModal} onClose={() => setShowAuthModal(false)} onSuccess={() => {}} />
        <DeckHubScreen
          activeTab={deckHubTabFromScreen(screen)}
          onSelectTab={(tab) => setScreen(screenFromDeckHubTab(tab))}
          onBack={() => {
            setInitialDeckGameId(null);
            setInDeckMatch(false);
            setScreen("home");
          }}
          userId={user?.id ?? null}
          userEmail={user?.email || undefined}
          landedIds={landedIds}
          unverifiedIds={unverifiedIds}
          proofVideos={bestApprovedVideos}
          consistencyVideos={consistencyVideos}
          trickPercentages={trickPercentages}
          deckLoading={deckLoading}
          deckError={deckError}
          busyTrickId={busyTrickId}
          isProfileComplete={Boolean(myProfile?.is_profile_complete)}
          initialGameId={initialDeckGameId}
          attentionCount={deckAttentionCount}
          onToggleTrick={handleToggleTrick}
          onOpenTrickDetail={openTrickDetail}
          onOpenBulkImport={() => setScreen("deck-import")}
          onShareDeck={() => setShowShareDeckModal(true)}
          onOpenCompleteProfile={() => setShowCompleteProfileModal(true)}
          onOpenAuth={() => setShowAuthModal(true)}
          onRegisterBackHandler={registerBackHandler}
          onInMatchChange={setInDeckMatch}
        />
      </>
    );
  }
  if (screen === "feed") {
    return (
      <>
        <AuthModal isOpen={showAuthModal} onClose={() => setShowAuthModal(false)} onSuccess={() => {}} />
        <FeedScreen
          onBack={() => setScreen("home")}
          userId={user?.id ?? null}
          feedRevision={feedRevision}
          onOpenAuth={() => setShowAuthModal(true)}
          onOpenFriends={() => setScreen("friends")}
          onOpenTrickDetail={openTrickDetail}
          onRegisterBackHandler={registerBackHandler}
        />
      </>
    );
  }
  if (screen === "admin-validation" && isAdmin) {
    return (
      <AdminValidationQueue
        onBack={() => {
          setFeedRevision((r) => r + 1);
          setScreen("home");
        }}
        onPendingCountChange={setPendingAdminCount}
      />
    );
  }
  if (screen === "donate") return <Donate onBack={() => setScreen("home")} />;
  if (screen === "friends") {
    return (
      <Friends
        onBack={() => setScreen("home")}
        onRegisterBackHandler={registerBackHandler}
      />
    );
  }

  return (
    <div className="w-full flex flex-col items-center min-h-screen relative">
      <AuthModal isOpen={showAuthModal} onClose={() => setShowAuthModal(false)} onSuccess={() => setScreen("friends")} />

      {/* Top Bar: Settings + Admin Queue (if admin) + Auth/Friends */}
      <div className="w-full max-w-[700px] px-6 pt-4 flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setScreen("settings")}
            className="px-3 py-1.5 rounded-lg border border-border bg-card text-muted-foreground text-xs font-semibold hover:border-primary hover:text-primary transition-all"
          >
            ⚙️ {t.home.settings}
          </button>
          {isAdmin && (
            <button
              onClick={() => setScreen("admin-validation")}
              className="px-3 py-1.5 rounded-lg border border-amber-400/50 bg-amber-400/10 text-amber-300 text-xs font-bold hover:bg-amber-400/20 transition-all"
            >
              🛡️ {t.deckGame.adminButton(pendingAdminCount)}
            </button>
          )}
        </div>

        {user ? (
          <button
            onClick={() => setScreen("friends")}
            className="px-3.5 py-1.5 rounded-lg border border-border bg-card text-muted-foreground text-xs font-semibold hover:border-primary hover:text-primary transition-all"
          >
            👤 {user.email || t.friends.title}
          </button>
        ) : (
          <button
            onClick={() => setShowAuthModal(true)}
            className="px-3.5 py-1.5 rounded-lg border border-border bg-card text-muted-foreground text-xs font-semibold hover:border-primary hover:text-primary transition-all"
          >
            👤 {t.home.accountFriends}
          </button>
        )}
      </div>

      {/* Header */}
      <div className="w-full px-[24px] pt-[24px] pb-0 text-center flex flex-col items-center">
        <SkuffleLogo className="w-[210px] sm:w-[240px] mb-2" />
        <p className="text-muted-foreground text-[0.9rem] mt-1">
          {t.home.subtitle(TRICKS_DATA.length, LEVELS.length, FAMILIES.length)}
        </p>
      </div>

      {/* Main */}
      <div className="w-full max-w-[700px] px-5 pt-6 pb-[60px] flex flex-col gap-5">
        <TournamentGoalBanner
          userId={user?.id ?? null}
          landedCount={landedIds.size}
          isProfileComplete={Boolean(myProfile?.is_profile_complete)}
          onGoToDeck={() => setScreen("deck")}
          onOpenCompleteProfile={() => setShowCompleteProfileModal(true)}
          onOpenAuth={() => setShowAuthModal(true)}
        />

        <p className="text-center text-muted-foreground text-[0.95rem] mb-1">{t.home.chooseMode}</p>

        <div className="grid grid-cols-2 gap-4 max-[500px]:grid-cols-1">
          {/* Classic Card */}
          <button
            onClick={() => setScreen("classic")}
            className="bg-card border-[1.5px] border-border rounded-[16px] p-[28px_22px] text-left flex flex-col gap-[10px] relative overflow-hidden transition-all duration-200 hover:-translate-y-[3px] hover:border-primary hover:shadow-[0_8px_30px_rgba(249,115,22,0.35)] group"
          >
            <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity bg-[radial-gradient(ellipse_at_50%_0%,rgba(249,115,22,0.08)_0%,transparent_70%)] pointer-events-none" />
            <span className="text-[2.2rem]">🎲</span>
            <div className="text-[1.15rem] font-extrabold tracking-[-0.3px] text-primary">
              {t.home.classicTitle}
            </div>
            <div className="text-[0.82rem] text-muted-foreground leading-[1.5]">
              {t.home.classicDesc}
            </div>
            <span className="text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-primary border border-current rounded-[20px] px-[9px] py-[3px] w-fit mt-1">
              {t.home.classicBadge}
            </span>
          </button>

          {/* Game of Skate Card */}
          <button
            onClick={() => setScreen("gos-menu")}
            className="bg-card border-[1.5px] border-border rounded-[16px] p-[28px_22px] text-left flex flex-col gap-[10px] relative overflow-hidden transition-all duration-200 hover:-translate-y-[3px] hover:border-insane hover:shadow-[0_8px_30px_rgba(236,72,153,0.3)] group"
          >
            <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity bg-[radial-gradient(ellipse_at_50%_0%,rgba(236,72,153,0.08)_0%,transparent_70%)] pointer-events-none" />
            <span className="text-[2.2rem]">🏆</span>
            <div className="text-[1.15rem] font-extrabold tracking-[-0.3px] text-insane">
              {t.home.gosTitle}
            </div>
            <div className="text-[0.82rem] text-muted-foreground leading-[1.5]">
              {t.home.gosDesc}
            </div>
            <span className="text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-insane border border-current rounded-[20px] px-[9px] py-[3px] w-fit mt-1">
              {t.home.gosBadge}
            </span>
          </button>
        </div>

        {/* Deck Battle 1v1 Highlight Card */}
        {(() => {
          const canBattle =
            Boolean(user) &&
            landedIds.size >= 10 &&
            Boolean(myProfile?.is_profile_complete);
          const hasAttention = deckAttentionCount > 0;
          const descText = hasAttention
            ? t.deckHub.homeCardInviteWaiting
            : user && landedIds.size < 10
              ? t.deckHub.homeCardNeedTricks(landedIds.size)
              : user && !myProfile?.is_profile_complete
                ? t.deckHub.homeCardNeedProfile
                : t.deckBattle.homeDesc;
          const targetScreen: Screen =
            !user || canBattle || hasAttention ? "deck-battle" : "deck";

          return (
            <button
              onClick={() => setScreen(targetScreen)}
              className="w-full bg-card border-[1.5px] border-border rounded-[16px] p-[28px_22px] text-left flex flex-col gap-[10px] relative overflow-hidden transition-all duration-200 hover:-translate-y-[3px] hover:border-amber-400 hover:shadow-[0_8px_30px_rgba(251,191,36,0.28)] group"
            >
              <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity bg-[radial-gradient(ellipse_at_50%_0%,rgba(251,191,36,0.08)_0%,transparent_70%)] pointer-events-none" />
              <div className="flex items-center justify-between gap-2">
                <span className="text-[2.2rem]">⚔️</span>
                {hasAttention && (
                  <span className="text-[0.68rem] font-extrabold px-2.5 py-1 rounded-full bg-amber-400 text-black">
                    {deckAttentionCount}
                  </span>
                )}
              </div>
              <div className="text-[1.15rem] font-extrabold tracking-[-0.3px] text-amber-300">
                {t.deckBattle.homeTitle}
              </div>
              <div
                className={`text-[0.82rem] leading-[1.5] ${
                  hasAttention ? "text-amber-200 font-semibold" : "text-muted-foreground"
                }`}
              >
                {descText}
              </div>
              <span className="text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-amber-300 border border-amber-400/50 rounded-[20px] px-[9px] py-[3px] w-fit mt-1">
                {t.deckHub.homeCardBadge}
              </span>
            </button>
          );
        })()}

        {/* Challenge Tiago Card */}
        <ChallengeTiagoCard
          userId={user?.id ?? null}
          landedCount={landedIds.size}
          isProfileComplete={Boolean(myProfile?.is_profile_complete)}
          onOpenAuth={() => setShowAuthModal(true)}
          onGoToDeck={() => setScreen("deck")}
          onOpenCompleteProfile={() => setShowCompleteProfileModal(true)}
          onGameCreated={(game) => {
            setInitialDeckGameId(game.id);
            setScreen("deck-battle");
          }}
        />

        <InstallPrompt variant="banner" />

        {/* Discreet Donate Link (full card also inside Settings) */}
        <div className="flex justify-center pt-2">
          <button
            type="button"
            onClick={() => setScreen("donate")}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-border bg-card text-xs font-semibold text-muted-foreground hover:border-hit hover:text-hit transition-all"
          >
            <span>💚</span>
            <span>{t.home.supportTitle}</span>
            <span className="text-[0.65rem] font-bold uppercase text-hit">Pix</span>
          </button>
        </div>
      </div>

      {showExitAppConfirm && (
        <div
          className="fixed inset-0 bg-black/75 z-[110] flex items-center justify-center p-4 backdrop-blur-[4px]"
          onClick={() => setShowExitAppConfirm(false)}
        >
          <div
            className="bg-card border border-border rounded-2xl w-full max-w-[340px] p-6 flex flex-col gap-4 animate-modal-in"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-foreground">{t.home.exitAppTitle}</h3>
            <p className="text-xs text-muted-foreground">{t.home.exitAppDesc}</p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setShowExitAppConfirm(false)}
                className="py-2.5 rounded-xl border border-border bg-surface2 text-foreground text-sm font-semibold"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                onClick={() => CapacitorApp.exitApp()}
                className="py-2.5 rounded-xl bg-miss text-white text-sm font-bold"
              >
                {t.home.exitAppConfirm}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
  };

  if (!bootReady) {
    return (
      <div className="min-h-screen w-full bg-background flex flex-col items-center justify-center p-6">
        <div className="motion-safe:animate-pulse flex flex-col items-center gap-3">
          <SkuffleLogo className="w-[180px] sm:w-[210px]" />
        </div>
      </div>
    );
  }

  return (
    <div className={showBottomNav ? "pb-[calc(76px+env(safe-area-inset-bottom))]" : ""}>
      {swUpdateWaiting && isInActiveMatch && (
        <div className="fixed top-3 inset-x-0 z-[140] flex justify-center px-4 pointer-events-none">
          <button
            type="button"
            onClick={() => applySwUpdate()}
            className="pointer-events-auto px-4 py-2 rounded-full bg-card border border-primary text-xs font-extrabold text-primary shadow-lg hover:bg-primary hover:text-black transition-all"
          >
            ↻ {t.pwa.updateAvailableBanner} — {t.pwa.updateNowButton}
          </button>
        </div>
      )}
      {renderActiveScreen()}
      {showTrickList && (
        <TrickListModal
          onClose={closeTrickList}
          isLoggedIn={isLoggedIn}
          landedIds={landedIds}
          isLanded={isLanded}
          busyTrickId={busyTrickId}
          deckError={deckError}
          toggleTrick={handleToggleTrick}
          onOpenAuth={() => setShowAuthModal(true)}
          onOpenTrickDetail={openTrickDetail}
          formatNumber={formatNumber}
        />
      )}
      {renderTrickDetailModal()}
      {user?.id && (
        <>
          <CompleteProfileModal
            isOpen={showCompleteProfileModal}
            userId={user.id}
            profile={myProfile}
            onClose={() => setShowCompleteProfileModal(false)}
            onSkip={() => {
              if (typeof window !== "undefined") {
                window.localStorage.setItem(
                  `skuffle_profile_prompt_skipped_${user.id}`,
                  "1"
                );
              }
              setShowCompleteProfileModal(false);
            }}
            onSaved={(updated) => {
              setMyProfile(updated);
              setShowCompleteProfileModal(false);
            }}
          />
          {(() => {
            let maxPct = 0;
            for (const p of trickPercentages.values()) {
              if (p > maxPct) maxPct = p;
            }
            let countAtMax = 0;
            for (const p of trickPercentages.values()) {
              if (p === maxPct) countAtMax++;
            }
            return (
              <ShareDeckCardModal
                isOpen={showShareDeckModal}
                onClose={() => setShowShareDeckModal(false)}
                profile={myProfile}
                provenCount={landedIds.size}
                bestConsistencyPct={maxPct}
                bestConsistencyCount={countAtMax}
                rankingPosition={myRankingPos}
              />
            );
          })()}
        </>
      )}
      {showBottomNav && (
        <BottomNav
          activeTab={activeBottomTab}
          isLoggedIn={isLoggedIn}
          landedCount={landedIds.size}
          totalTricks={TRICKS_DATA.length}
          attentionCount={deckAttentionCount}
          onSelect={handleBottomNavSelect}
        />
      )}
    </div>
  );
}
