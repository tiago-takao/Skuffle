import { useState, useRef, useCallback, useMemo, useEffect } from "react";
import { Capacitor } from "@capacitor/core";
import { App as CapacitorApp } from "@capacitor/app";
import {
  TRICKS_DATA,
  TRICKS_BY_LEVEL,
  FAMILIES,
  STANCES,
  LEVELS,
  FAMILY_LABELS,
  STANCE_LABELS,
  LEVEL_NAMES,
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
import { useUserDeck } from "./data/userDeck";
import InstallPrompt from "./components/InstallPrompt";
import Donate from "./pages/Donate";
import { AuthModal } from "./components/AuthModal";
import { Friends } from "./components/Friends";
import { DeckView } from "./components/DeckView";
import { TrickVideoButtons } from "./components/TrickVideoButtons";
import { FilterPanel } from "./components/FilterPanel";
import { LocalGameOfSkate } from "./components/LocalGameOfSkate";
import { OnlineGameOfSkate } from "./components/OnlineGameOfSkate";
import { SavedGamesScreen } from "./components/SavedGamesScreen";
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

const trickById = new Map<number, TrickItem>(TRICKS_DATA.map((t) => [t.id, t]));

interface HistoryItem {
  trick: TrickItem;
}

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
  if (!isLoggedIn) {
    return (
      <button
        type="button"
        onClick={onOpenAuth}
        className="text-[0.72rem] font-semibold px-3 py-1 rounded-full border border-border bg-surface2 text-muted-foreground hover:border-primary hover:text-primary transition-all"
      >
        🔒 Entre para marcar no Meu Deck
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
      {busyTrickId === trickId ? "Salvando..." : landed ? "✓ Mando" : "Não mando"}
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
}: TrickScreenProps) => {
  const [filters, setFilters] = useState<TrickFilters>(createDefaultFilters);
  const [currentTrick, setCurrentTrick] = useState<TrickItem | null>(null);
  const [isSpinning, setIsSpinning] = useState(false);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [totalFromPool, setTotalFromPool] = useState(0);
  const [showModal, setShowModal] = useState(false);
  const spinRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const activePool = useMemo(() => getPool(filters, landedIds), [filters, landedIds]);

  const roll = useCallback(() => {
    if (isSpinning) return;
    if (!activePool.length) return;

    setTotalFromPool(activePool.length);
    setIsSpinning(true);

    const finalPick = activePool[Math.floor(Math.random() * activePool.length)];
    const start = Date.now();

    spinRef.current = setInterval(() => {
      const elapsed = Date.now() - start;
      if (elapsed >= 1000) {
        clearInterval(spinRef.current!);
        setCurrentTrick(finalPick);
        setIsSpinning(false);
        setHistory((prev) => {
          const newHist = [{ trick: finalPick }, ...prev];
          if (newHist.length > 20) newHist.pop();
          return newHist;
        });
      } else {
        const rnd = activePool[Math.floor(Math.random() * activePool.length)];
        setCurrentTrick({ ...rnd });
      }
    }, 80);
  }, [activePool, isSpinning]);

  return (
    <div className="w-full flex flex-col items-center">
      {/* Header */}
      <div className="w-full px-6 pt-7 pb-0 text-center relative">
        <button onClick={onBack} className="absolute left-6 top-7 flex items-center gap-1.5 px-[14px] py-2 rounded-lg border-[1.5px] border-border bg-card text-muted-foreground text-[0.82rem] font-medium transition-all hover:border-primary hover:text-primary">
          ← Voltar
        </button>
        <div className="flex items-center justify-center gap-[14px] mb-1.5">
          <LogoIcon size={40} />
          <h1 className="text-[2rem] font-extrabold tracking-[-0.5px]">Sk<span className="text-primary">uffle</span> Classic</h1>
        </div>
        <p className="text-muted-foreground text-[0.9rem] mt-1">
          {TRICKS_DATA.length} manobras · {LEVELS.length} níveis · {FAMILIES.length} categorias
        </p>
        <button onClick={() => setShowModal(true)} className="absolute right-6 top-7 flex items-center gap-1.5 px-[14px] py-2 rounded-lg border-[1.5px] border-border bg-card text-muted-foreground text-[0.82rem] font-medium transition-all hover:border-primary hover:text-primary">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M2 4h12v1.5H2zm0 3.5h12V9H2zm0 3.5h8v1.5H2z"/></svg>
          Trick List
        </button>
      </div>

      {/* Content */}
      <div className="w-full max-w-[700px] px-5 pt-7 pb-10 flex flex-col gap-5">
        {deckError && (
          <div className="p-3 rounded-xl border border-miss/40 bg-miss/10 text-miss text-sm">
            <strong>Erro Meu Deck:</strong> {deckError}
          </div>
        )}

        <FilterPanel
          filters={filters}
          onChange={setFilters}
          isLoggedIn={isLoggedIn}
          landedCount={landedIds.size}
        />

        {/* Result Card */}
        <div className={`bg-card border rounded-[14px] p-[40px_24px] text-center min-h-[190px] flex flex-col items-center justify-center gap-2.5 relative overflow-hidden transition-all duration-300 ${
          currentTrick && !isSpinning ? "border-primary shadow-[0_0_30px_rgba(249,115,22,0.35)]" : "border-border"
        }`}>
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(249,115,22,0.06)_0%,transparent_70%)] pointer-events-none" />
          {!currentTrick && !isSpinning && (
            <p className="text-muted-foreground text-base">Press the button to get a random trick</p>
          )}
          {currentTrick && (
            <>
              {!isSpinning && (
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  <span className={`text-[0.7rem] font-semibold uppercase tracking-[0.08em] px-2.5 py-[3px] rounded-[20px] border border-current opacity-90 ${LEVEL_STYLES[currentTrick.level].text} ${LEVEL_STYLES[currentTrick.level].border}`}>
                    Nível {currentTrick.level} · {currentTrick.level_name}
                  </span>
                  <span className="text-[0.7rem] font-semibold uppercase tracking-[0.08em] px-2.5 py-[3px] rounded-[20px] border border-border text-foreground bg-surface2">
                    {STANCE_LABELS[currentTrick.stance]}
                  </span>
                  <span className="text-[0.7rem] font-semibold uppercase tracking-[0.08em] px-2.5 py-[3px] rounded-[20px] border border-[#A3FF12]/40 text-[#A3FF12]">
                    {FAMILY_LABELS[currentTrick.family]}
                  </span>
                </div>
              )}
              <div className={`text-[2rem] font-extrabold tracking-[-0.5px] leading-[1.2] ${
                isSpinning ? "animate-slot-spin text-primary opacity-75" : "animate-pop-in text-foreground opacity-100"
              }`}>
                {currentTrick.name}
              </div>
              {!isSpinning && (
                <>
                  {currentTrick.description && (
                    <p className="text-[0.84rem] text-muted-foreground leading-relaxed max-w-[560px]">
                      {currentTrick.description}
                    </p>
                  )}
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
                    {totalFromPool > 0 && (
                      <span className="text-[0.78rem] text-muted-foreground">{totalFromPool} tricks in pool</span>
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
          {isSpinning ? "Rolling..." : (activePool.length === 0 ? "No Tricks Selected" : `Roll a Trick (${activePool.length})`)}
        </button>

        {/* History */}
        <div className="bg-card border border-border rounded-[14px] p-[18px_20px]">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[0.75rem] font-semibold uppercase tracking-[0.08em] text-muted-foreground">Recent Tricks</span>
            {history.length > 0 && (
              <button onClick={() => setHistory([])} className="text-[0.75rem] text-muted-foreground bg-transparent border-none cursor-pointer p-[2px_8px] rounded transition-colors hover:text-primary">
                Clear
              </button>
            )}
          </div>
          {history.length === 0 ? (
            <p className="text-muted-foreground text-[0.85rem] text-center p-[10px_0]">No tricks rolled yet</p>
          ) : (
            <div className="flex flex-col gap-1.5 max-h-[220px] overflow-y-auto pr-1">
              {history.map((h, i) => (
                <div key={i} className="flex items-center justify-between p-[8px_12px] bg-surface2 rounded-lg text-[0.88rem] gap-2">
                  <span className="text-foreground truncate">{h.trick.name}</span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[0.68rem] text-muted-foreground px-1.5 py-[1px] rounded border border-border">
                      {STANCE_LABELS[h.trick.stance]}
                    </span>
                    <span className={`text-[0.7rem] font-medium px-2 py-[2px] rounded-[10px] border border-current opacity-85 ${LEVEL_STYLES[h.trick.level].text} ${LEVEL_STYLES[h.trick.level].border}`}>
                      {h.trick.level}. {h.trick.level_name}
                    </span>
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
        />
      )}
    </div>
  );
};

/* ===== Game of Skate ===== */
type GosPhase = "idle" | "spinning" | "judging" | "second-chance" | "gameover" | "win";

interface GosHistory {
  trick: TrickItem;
  result: "hit" | "miss";
}

interface SoloGosScreenProps extends TrickScreenProps {
  initialSavedGame?: SavedGameRecord | null;
  onSavedGamesChange?: () => void;
  onRegisterBackHandler?: (fn: (() => boolean) | null) => void;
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
}: SoloGosScreenProps) => {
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
      .filter((t): t is TrickItem => Boolean(t));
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
        poolIds: pool.map((t) => t.id),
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

  const filteredPool = useMemo(() => getPool(filters, landedIds), [filters, landedIds]);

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

  const rollTrick = () => {
    if (phase !== "idle" || pool.length === 0) return;
    const idx = Math.floor(Math.random() * pool.length);
    const picked = pool[idx];
    const newPool = [...pool];
    newPool.splice(idx, 1);
    setPool(newPool);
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
      } else {
        const rnd = spinPool[Math.floor(Math.random() * spinPool.length)];
        setCurrentTrick({ ...rnd });
      }
    }, 80);
  };

  const judge = (result: "hit" | "miss") => {
    if (phase !== "judging" && phase !== "second-chance") return;

    if (result === "hit") {
      setStats((prev) => ({ ...prev, hit: prev.hit + 1 }));
      if (currentTrick) {
        setHistory((prev) => [{ trick: currentTrick, result: "hit" }, ...prev]);
      }

      const remaining = pool.length;
      if (remaining === 0) {
        setPhase("win");
      } else {
        setPhase("idle");
      }
    } else {
      if (phase === "judging" && letters.length === 4) {
        setPhase("second-chance");
      } else {
        setStats((prev) => ({ ...prev, missed: prev.missed + 1 }));
        if (currentTrick) {
          setHistory((prev) => [{ trick: currentTrick, result: "miss" }, ...prev]);
        }
        const newLetters = [...letters, SKATE[letters.length]];
        setLetters(newLetters);
        if (newLetters.length === 5) {
          setPhase("gameover");
        } else if (pool.length === 0) {
          setPhase("win");
        } else {
          setPhase("idle");
        }
      }
    }
  };

  const restart = () => {
    setStarted(false);
    setPhase("idle");
    setLetters([]);
    setCurrentTrick(null);
    setPool([]);
    setTotalTricks(0);
    setStats({ rolled: 0, hit: 0, missed: 0 });
    setHistory([]);
  };

  const rolled = totalTricks - pool.length;
  const pct = totalTricks > 0 ? (rolled / totalTricks) * 100 : 0;

  return (
    <div className="w-full flex flex-col items-center">
      {/* Header */}
      <div className="w-full px-6 pt-7 pb-0 text-center relative">
        <button onClick={handleBackClick} className="absolute left-6 top-7 flex items-center gap-1.5 px-[14px] py-2 rounded-lg border-[1.5px] border-border bg-card text-muted-foreground text-[0.82rem] font-medium transition-all hover:border-primary hover:text-primary">
          ← Voltar
        </button>
        <div className="flex items-center justify-center gap-[14px] mb-1.5">
          <LogoIcon size={40} />
          <h1 className="text-[2rem] font-extrabold tracking-[-0.5px]">Game of <span className="text-primary">Skate</span></h1>
        </div>
        <p className="text-muted-foreground text-[0.9rem] mt-1">Solo challenge — spell S.K.A.T.E to lose</p>
        <button onClick={() => setShowModal(true)} className="absolute right-6 top-7 flex items-center gap-1.5 px-[14px] py-2 rounded-lg border-[1.5px] border-border bg-card text-muted-foreground text-[0.82rem] font-medium transition-all hover:border-primary hover:text-primary">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M2 4h12v1.5H2zm0 3.5h12V9H2zm0 3.5h8v1.5H2z"/></svg>
          Trick List
        </button>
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
            <h3 className="text-base font-bold text-foreground">Sair da partida?</h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Você pode salvar esta partida para retomar depois em <strong>Games salvos</strong>, ou sair sem salvar (outros games salvos continuam lá).
            </p>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setShowExitConfirm(false)}
                className="w-full py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-bold"
              >
                Continuar jogando
              </button>
              <button
                type="button"
                onClick={handleSaveAndExit}
                className="w-full py-2.5 rounded-xl border border-hit/50 bg-hit/15 text-hit text-sm font-bold hover:bg-hit/25"
              >
                Salvar e sair
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowExitConfirm(false);
                  onBack();
                }}
                className="w-full py-2.5 rounded-xl border border-miss/40 bg-miss/10 text-miss text-sm font-semibold"
              >
                Sair sem salvar
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="w-full max-w-[700px] px-5 pt-7 pb-10 flex flex-col gap-5">
        {deckError && (
          <div className="p-3 rounded-xl border border-miss/40 bg-miss/10 text-miss text-sm">
            <strong>Erro Meu Deck:</strong> {deckError}
          </div>
        )}

        {started && phase !== "gameover" && phase !== "win" && (
          <div className={`bg-card border rounded-[14px] p-[40px_24px] text-center min-h-[190px] flex flex-col items-center justify-center gap-2.5 relative overflow-hidden transition-all duration-300 ${
            phase === "judging" || phase === "second-chance"
              ? "border-[#A3FF12] shadow-[0_0_30px_rgba(163,255,18,0.3)]"
              : "border-border"
          }`}>
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(163,255,18,0.06)_0%,transparent_70%)] pointer-events-none" />
            {!currentTrick && (
              <p className="text-muted-foreground text-base">Press Roll to draw your next trick</p>
            )}
            {currentTrick && (
              <>
                {phase !== "spinning" && (
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    <span className={`text-[0.7rem] font-semibold uppercase tracking-[0.08em] px-2.5 py-[3px] rounded-[20px] border border-current opacity-90 ${LEVEL_STYLES[currentTrick.level].text} ${LEVEL_STYLES[currentTrick.level].border}`}>
                      Nível {currentTrick.level} · {currentTrick.level_name}
                    </span>
                    <span className="text-[0.7rem] font-semibold uppercase tracking-[0.08em] px-2.5 py-[3px] rounded-[20px] border border-border text-foreground bg-surface2">
                      {STANCE_LABELS[currentTrick.stance]}
                    </span>
                    <span className="text-[0.7rem] font-semibold uppercase tracking-[0.08em] px-2.5 py-[3px] rounded-[20px] border border-[#A3FF12]/40 text-[#A3FF12]">
                      {FAMILY_LABELS[currentTrick.family]}
                    </span>
                  </div>
                )}
                <div className={`text-[2rem] font-extrabold tracking-[-0.5px] leading-[1.2] ${
                  phase === "spinning" ? "animate-slot-spin text-[#A3FF12] opacity-75" : "animate-pop-in text-foreground opacity-100"
                }`}>
                  {currentTrick.name}
                </div>
                {phase !== "spinning" && (
                  <>
                    {currentTrick.description && (
                      <p className="text-[0.84rem] text-muted-foreground leading-relaxed max-w-[560px]">
                        {currentTrick.description}
                      </p>
                    )}
                    <TrickVideoButtons trick={currentTrick} />
                    <TrickDeckToggle
                      trickId={currentTrick.id}
                      isLoggedIn={isLoggedIn}
                      isLanded={isLanded}
                      busyTrickId={busyTrickId}
                      onToggleTrick={toggleTrick}
                      onOpenAuth={onOpenAuth}
                    />
                  </>
                )}
              </>
            )}
          </div>
        )}

        {(phase === "second-chance" || (phase === "judging" && letters.length === 4)) && (
          <div className="bg-[rgba(249,115,22,0.08)] border border-[rgba(249,115,22,0.4)] rounded-[10px] px-4 py-3 text-[0.85rem] text-primary text-center font-medium">
            {phase === "second-chance"
              ? "⚡ Second attempt — last chance to land this trick!"
              : "⚡ Last chance — you have S.K.A.T! Land it or get the E."}
          </div>
        )}

        {!started && (
          <button
            onClick={startGame}
            disabled={filteredPool.length === 0}
            className="w-full p-4 rounded-xl border-2 border-[#A3FF12] bg-[rgba(163,255,18,0.07)] text-[#A3FF12] text-[1.1rem] font-bold tracking-[0.02em] transition-all hover:bg-[rgba(163,255,18,0.14)] hover:shadow-[0_4px_24px_rgba(163,255,18,0.22)] active:scale-[0.97] disabled:opacity-35 disabled:cursor-not-allowed disabled:shadow-none"
          >
            Start Game — {filteredPool.length} tricks
          </button>
        )}

        {started && phase === "idle" && (
          <button
            onClick={rollTrick}
            disabled={pool.length === 0}
            className="w-full p-4 rounded-xl bg-primary text-primary-foreground text-[1.1rem] font-bold tracking-[0.02em] transition-all hover:bg-[#ea6c0a] hover:shadow-[0_6px_28px_rgba(249,115,22,0.5)] active:scale-[0.97] disabled:bg-[#333] disabled:text-muted-foreground disabled:cursor-not-allowed disabled:shadow-none"
            style={{ boxShadow: "0 4px 20px rgba(249,115,22,0.35)" }}
          >
            {pool.length === 0 ? "No tricks left" : "Roll a Trick"}
          </button>
        )}

        {started && phase === "spinning" && (
          <button disabled className="w-full p-4 rounded-xl bg-primary text-primary-foreground text-[1.1rem] font-bold tracking-[0.02em] disabled:bg-[#333] disabled:text-muted-foreground disabled:cursor-not-allowed disabled:shadow-none">
            Rolling...
          </button>
        )}

        {(phase === "judging" || phase === "second-chance") && (
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => judge("hit")}
              className="p-[15px] rounded-xl border-2 text-[1rem] font-bold tracking-[0.02em] transition-all bg-[rgba(34,197,94,0.1)] border-hit text-hit hover:bg-[rgba(34,197,94,0.2)] hover:shadow-[0_4px_20px_rgba(34,197,94,0.25)]"
            >
              ✓ Landed it
            </button>
            <button
              onClick={() => judge("miss")}
              className="p-[15px] rounded-xl border-2 text-[1rem] font-bold tracking-[0.02em] transition-all bg-[rgba(239,68,68,0.1)] border-miss text-miss hover:bg-[rgba(239,68,68,0.2)] hover:shadow-[0_4px_20px_rgba(239,68,68,0.25)]"
            >
              ✗ Missed it
            </button>
          </div>
        )}

        {/* SKATE Letters */}
        <div className="bg-card border border-border rounded-[14px] p-5 flex items-center justify-center gap-2">
          {SKATE.map((l, i) => (
            <div key={l} className="flex items-center gap-2">
              <div className={`w-[52px] h-[60px] rounded-[10px] border-2 bg-surface2 flex items-center justify-center text-[1.6rem] font-black transition-all duration-300 ${
                i < letters.length
                  ? "border-miss text-miss bg-[rgba(239,68,68,0.08)] animate-letter-pop"
                  : letters.length === 4 && i === 4
                    ? "border-miss animate-danger-pulse text-[#333]"
                    : "border-border text-[#333]"
              }`}>
                {l}
              </div>
              {i < 4 && <span className="text-[1.2rem] text-[#333] font-black">·</span>}
            </div>
          ))}
        </div>

        {started && phase !== "gameover" && phase !== "win" && (
          <div className="bg-card border border-border rounded-[14px] p-[16px_20px] flex items-center gap-4">
            <div className="flex flex-col gap-[2px] shrink-0">
              <span className="text-[0.72rem] text-muted-foreground font-medium uppercase tracking-[0.06em]">Tricks Rolled</span>
              <span className="text-[1.5rem] font-black text-[#A3FF12] leading-none">{rolled}</span>
              <span className="text-[0.72rem] text-muted-foreground">of {totalTricks} total</span>
            </div>
            <div className="flex-1 h-2 bg-surface2 rounded overflow-hidden">
              <div className="h-full bg-[#A3FF12] rounded transition-all duration-500" style={{ width: `${pct}%` }} />
            </div>
          </div>
        )}

        <FilterPanel
          filters={filters}
          onChange={setFilters}
          locked={started}
          isLoggedIn={isLoggedIn}
          landedCount={landedIds.size}
        />

        {phase === "win" && (
          <div className="bg-card border-2 border-[#A3FF12] rounded-[16px] p-[36px_24px] text-center flex flex-col items-center gap-[14px] shadow-[0_0_45px_rgba(163,255,18,0.18)] animate-pop-in">
            <span className="text-[2.8rem]">🏆</span>
            <div className="text-[2rem] font-black text-[#A3FF12] tracking-[0.05em]">YOU WIN!</div>
            <div className="text-muted-foreground text-[0.9rem] leading-[1.5]">
              {letters.length === 0
                ? `Perfect run — you rolled all ${totalTricks} tricks without a single miss!`
                : `You rolled all ${totalTricks} tricks with ${letters.join(".")} on the board. You survived!`}
            </div>
            <StatsGrid rolled={stats.rolled} hit={stats.hit} missed={stats.missed} />
            <button onClick={restart} className="w-full p-[15px] rounded-[12px] border-none bg-primary text-primary-foreground text-[1rem] font-bold tracking-[0.02em] transition-all hover:bg-[#ea6c0a] hover:shadow-[0_6px_28px_rgba(249,115,22,0.5)]" style={{ boxShadow: "0 4px 20px rgba(249,115,22,0.35)" }}>
              Play Again
            </button>
          </div>
        )}

        {phase === "gameover" && (
          <div className="bg-card border-2 border-miss rounded-[16px] p-[36px_24px] text-center flex flex-col items-center gap-[14px] shadow-[0_0_40px_rgba(239,68,68,0.25)] animate-pop-in">
            <div className="text-[2.2rem] font-black text-miss tracking-[0.15em]">S·K·A·T·E</div>
            <div className="text-muted-foreground text-[0.9rem]">You spelled SKATE — game over!</div>
            <StatsGrid rolled={stats.rolled} hit={stats.hit} missed={stats.missed} />
            {currentTrick && (
              <p className="text-[0.82rem] text-muted-foreground mt-[6px]">
                Fell on: <span className="text-foreground font-semibold">{currentTrick.name}</span>
                {pool.length > 0 && <span> · {pool.length} trick{pool.length > 1 ? "s" : ""} left unplayed</span>}
              </p>
            )}
            <button onClick={restart} className="w-full p-[15px] rounded-[12px] border-none bg-primary text-primary-foreground text-[1rem] font-bold tracking-[0.02em] transition-all hover:bg-[#ea6c0a] hover:shadow-[0_6px_28px_rgba(249,115,22,0.5)]" style={{ boxShadow: "0 4px 20px rgba(249,115,22,0.35)" }}>
              Play Again
            </button>
          </div>
        )}

        <div className="bg-card border border-border rounded-[14px] p-[18px_20px]">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[0.75rem] font-semibold uppercase tracking-[0.08em] text-muted-foreground">This Game</span>
            <span className="text-[0.75rem] text-muted-foreground">{stats.hit} landed · {stats.missed} missed</span>
          </div>
          {history.length === 0 ? (
            <p className="text-muted-foreground text-[0.85rem] text-center p-[10px_0]">No tricks rolled yet</p>
          ) : (
            <div className="flex flex-col gap-[6px] max-h-[220px] overflow-y-auto pr-1">
              {history.map((h, i) => (
                <div key={i} className="flex items-center justify-between p-[8px_12px] bg-surface2 rounded-[8px] text-[0.88rem] gap-2">
                  <div className="flex items-center min-w-0">
                    <span className={`w-2 h-2 rounded-full shrink-0 mr-1.5 ${h.result === "hit" ? "bg-hit" : "bg-miss"}`} />
                    <span className="text-foreground truncate">{h.trick.name}</span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[0.68rem] text-muted-foreground px-1.5 py-[1px] rounded border border-border">
                      {STANCE_LABELS[h.trick.stance]}
                    </span>
                    <span className={`text-[0.7rem] font-medium px-2 py-[2px] rounded-[10px] border border-current opacity-85 ${LEVEL_STYLES[h.trick.level].text} ${LEVEL_STYLES[h.trick.level].border}`}>
                      {h.trick.level}. {h.trick.level_name}
                    </span>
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
        />
      )}
    </div>
  );
};

const StatsGrid = ({ rolled, hit, missed }: { rolled: number; hit: number; missed: number }) => (
  <div className="grid grid-cols-3 gap-3 w-full mt-1.5">
    {[
      { value: rolled, label: "Rolled", color: "text-foreground" },
      { value: hit, label: "Landed", color: "text-hit" },
      { value: missed, label: "Missed", color: "text-miss" },
    ].map((s) => (
      <div key={s.label} className="bg-surface2 border border-border rounded-[10px] p-[14px_10px] flex flex-col items-center gap-1">
        <span className={`text-[1.8rem] font-extrabold ${s.color}`}>{s.value}</span>
        <span className="text-[0.72rem] text-muted-foreground font-medium uppercase tracking-[0.06em]">{s.label}</span>
      </div>
    ))}
  </div>
);

interface TrickListModalProps {
  onClose: () => void;
  isLoggedIn: boolean;
  landedIds: Set<number>;
  isLanded: (id: number) => boolean;
  busyTrickId: number | null;
  deckError: string | null;
  toggleTrick: (id: number) => void;
  onOpenAuth: () => void;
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
}: TrickListModalProps) => {
  const [search, setSearch] = useState("");
  const [selectedLevel, setSelectedLevel] = useState<TrickLevel | "all">("all");
  const [selectedFamily, setSelectedFamily] = useState<TrickFamily | "all">("all");
  const [selectedStance, setSelectedStance] = useState<TrickStance | "all">("all");
  const [deckMode, setDeckMode] = useState<DeckFilterMode>("all");

  const filteredTricks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return TRICKS_DATA.filter((t) => {
      if (selectedLevel !== "all" && t.level !== selectedLevel) return false;
      if (selectedFamily !== "all" && t.family !== selectedFamily) return false;
      if (selectedStance !== "all" && t.stance !== selectedStance) return false;
      if (deckMode === "landed" && !landedIds.has(t.id)) return false;
      if (deckMode === "not_landed" && landedIds.has(t.id)) return false;
      if (q && !t.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [search, selectedLevel, selectedFamily, selectedStance, deckMode, landedIds]);

  const groupedByLevel = useMemo(() => {
    const groups: Partial<Record<TrickLevel, TrickItem[]>> = {};
    for (const t of filteredTricks) {
      if (!groups[t.level]) groups[t.level] = [];
      groups[t.level]!.push(t);
    }
    return LEVELS.filter((lvl) => (groups[lvl]?.length ?? 0) > 0).map((lvl) => ({
      level: lvl,
      items: groups[lvl]!,
    }));
  }, [filteredTricks]);

  return (
    <div className="fixed inset-0 bg-black/75 z-[100] flex items-center justify-center p-4 backdrop-blur-[4px]" onClick={onClose}>
      <div className="bg-card border border-border rounded-[16px] w-full max-w-[760px] max-h-[88vh] flex flex-col overflow-hidden animate-modal-in" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-[22px] py-[16px] border-b border-border shrink-0">
          <div className="flex flex-col gap-[2px]">
            <h2 className="text-[1.1rem] font-bold text-foreground">Lista de Manobras / Full Trick List</h2>
            <span className="text-[0.76rem] text-muted-foreground">
              {filteredTricks.length} de {TRICKS_DATA.length} manobras
              {isLoggedIn ? ` · ${landedIds.size} no Meu Deck` : ""}
            </span>
          </div>
          <button onClick={onClose} className="w-[32px] h-[32px] rounded-lg border border-border bg-surface2 text-muted-foreground text-[1.1rem] flex items-center justify-center transition-all hover:border-primary hover:text-primary">
            ✕
          </button>
        </div>

        {/* Filters */}
        <div className="px-[22px] py-3 border-b border-border bg-surface2/50 flex flex-col gap-2.5 shrink-0">
          {deckError && (
            <div className="p-2.5 rounded-lg border border-miss/40 bg-miss/10 text-miss text-xs">
              <strong>Erro:</strong> {deckError}
            </div>
          )}
          <input
            type="text"
            placeholder="Buscar manobra... / Search trick..."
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
              <option value="all">Nível: Todos (10)</option>
              {LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}. {LEVEL_NAMES[lvl]} ({TRICKS_BY_LEVEL[lvl]?.length ?? 0})
                </option>
              ))}
            </select>

            <select
              value={selectedStance}
              onChange={(e) => setSelectedStance(e.target.value as TrickStance | "all")}
              className="px-2.5 py-1.5 rounded-lg border border-border bg-surface2 text-foreground text-xs focus:border-primary outline-none"
            >
              <option value="all">Stance: Todas</option>
              {STANCES.map((s) => (
                <option key={s} value={s}>
                  {STANCE_LABELS[s]}
                </option>
              ))}
            </select>

            <select
              value={selectedFamily}
              onChange={(e) => setSelectedFamily(e.target.value as TrickFamily | "all")}
              className="px-2.5 py-1.5 rounded-lg border border-border bg-surface2 text-foreground text-xs focus:border-primary outline-none"
            >
              <option value="all">Categoria: Todas ({FAMILIES.length})</option>
              {FAMILIES.map((f) => (
                <option key={f} value={f}>
                  {FAMILY_LABELS[f]}
                </option>
              ))}
            </select>

            <select
              value={deckMode}
              onChange={(e) => setDeckMode(e.target.value as DeckFilterMode)}
              disabled={!isLoggedIn}
              className="px-2.5 py-1.5 rounded-lg border border-border bg-surface2 text-foreground text-xs focus:border-primary outline-none disabled:opacity-50"
            >
              <option value="all">Deck: Todas</option>
              <option value="landed">Só que eu mando</option>
              <option value="not_landed">Só que não mando</option>
            </select>
          </div>
          {isLoggedIn ? (
            <p className="text-[0.7rem] text-muted-foreground">
              Toque em uma manobra para alternar entre <strong className="text-hit">Mando</strong> e <strong className="text-foreground">Não mando</strong>.
            </p>
          ) : (
            <div className="flex items-center justify-between gap-2 text-[0.72rem] text-muted-foreground">
              <span>Entre na sua conta para marcar manobras no Meu Deck.</span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAuth();
                }}
                className="text-primary font-semibold hover:underline shrink-0"
              >
                Entrar agora →
              </button>
            </div>
          )}
        </div>

        {/* List grouped by 10 Levels */}
        <div className="overflow-y-auto px-[22px] py-5 flex flex-col gap-5">
          {groupedByLevel.length === 0 ? (
            <p className="text-center text-muted-foreground text-sm py-8">
              Nenhuma manobra encontrada com esses filtros.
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
                      Nível {level} — {LEVEL_NAMES[level]}
                    </h3>
                    <span className="text-[0.7rem] px-2 py-[2px] rounded-[10px] bg-surface2 text-muted-foreground border border-border">
                      {items.length}
                    </span>
                  </div>
                  <div className="flex flex-col gap-2">
                    {items.map((t) => {
                      const landed = isLoggedIn && isLanded(t.id);
                      const isBusy = busyTrickId === t.id;
                      return (
                        <div
                          key={t.id}
                          className={`p-3 rounded-xl border transition-all flex items-start justify-between gap-3 ${
                            landed
                              ? "bg-[rgba(34,197,94,0.08)] border-hit/50"
                              : "bg-surface2 border-border"
                          }`}
                        >
                          <div className="flex flex-col gap-1.5 min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${lvlStyle.dot}`} />
                              <span className="text-sm font-bold text-foreground">{t.name}</span>
                              <span className="text-[0.68rem] text-muted-foreground">
                                · {STANCE_LABELS[t.stance]} · {FAMILY_LABELS[t.family]}
                              </span>
                            </div>
                            {t.description && (
                              <p className="text-xs text-muted-foreground leading-relaxed">
                                {t.description}
                              </p>
                            )}
                            <TrickVideoButtons trick={t} compact align="start" />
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
                              toggleTrick(t.id);
                            }}
                            className={`text-[0.72rem] font-bold px-3 py-1.5 rounded-lg border transition-all shrink-0 disabled:opacity-50 ${
                              landed
                                ? "border-hit text-hit bg-[rgba(34,197,94,0.12)] hover:bg-[rgba(34,197,94,0.2)]"
                                : "border-border text-muted-foreground bg-card hover:border-primary hover:text-foreground"
                            }`}
                          >
                            {isBusy ? "..." : landed ? "✓ Mando" : "Não mando"}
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

type Screen =
  | "home"
  | "classic"
  | "gos-menu"
  | "gos-solo"
  | "gos-local"
  | "gos-online"
  | "gos-saved"
  | "deck"
  | "donate"
  | "friends";

export default function App() {
  const [screen, setScreen] = useState<Screen>("home");
  const [showTrickList, setShowTrickList] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showExitAppConfirm, setShowExitAppConfirm] = useState(false);
  const [savedGames, setSavedGames] = useState<SavedGameRecord[]>(() => {
    migrateLegacyLocalGame();
    return listSavedGames();
  });
  const [resumingGame, setResumingGame] = useState<SavedGameRecord | null>(null);
  const childBackHandlerRef = useRef<(() => boolean) | null>(null);

  const refreshSavedGames = useCallback(() => {
    setSavedGames(listSavedGames());
  }, []);

  const registerBackHandler = useCallback((fn: (() => boolean) | null) => {
    childBackHandlerRef.current = fn;
  }, []);

  // Android hardware back button handling (native Capacitor only; web unchanged)
  const navStateRef = useRef({ screen, showTrickList, showAuthModal, showExitAppConfirm });
  navStateRef.current = { screen, showTrickList, showAuthModal, showExitAppConfirm };

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let listenerHandle: { remove: () => Promise<void> } | null = null;

    CapacitorApp.addListener("backButton", () => {
      const cur = navStateRef.current;

      // 1. Let active child screen handle its own modal / exit confirm / subview
      if (childBackHandlerRef.current && childBackHandlerRef.current()) {
        return;
      }

      // 2. Close App-level modals
      if (cur.showTrickList) {
        setShowTrickList(false);
        return;
      }
      if (cur.showAuthModal) {
        setShowAuthModal(false);
        return;
      }
      if (cur.showExitAppConfirm) {
        setShowExitAppConfirm(false);
        return;
      }

      // 3. Navigate back according to screen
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

      // 4. Only on Home with no modal -> confirm exit
      setShowExitAppConfirm(true);
    }).then((handle) => {
      listenerHandle = handle;
    });

    return () => {
      listenerHandle?.remove();
    };
  }, []);
  const {
    user,
    landedIds,
    loading: deckLoading,
    busyTrickId,
    deckError,
    isLanded,
    toggleTrick,
    markTricksLanded,
  } = useUserDeck();

  const isLoggedIn = Boolean(user);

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
          toggleTrick={toggleTrick}
          onOpenAuth={() => setShowAuthModal(true)}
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
            ← Voltar
          </button>
          <div className="flex items-center gap-2.5">
            <LogoIcon size={32} />
            <h1 className="text-xl font-extrabold tracking-[-0.4px]">
              Game of <span className="text-primary">Skate</span>
            </h1>
          </div>
          <div className="w-[76px]" />
        </div>

        <div className="w-full max-w-[700px] flex flex-col gap-4 pt-2">
          <p className="text-center text-muted-foreground text-sm mb-1">
            Escolha como quer jogar
          </p>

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
                <div className="text-[1.1rem] font-extrabold text-insane">Solo</div>
                <div className="text-[0.82rem] text-muted-foreground mt-0.5">
                  Desafio individual. Acerte as manobras ou colete letras até S.K.A.T.E.
                </div>
              </div>
            </div>
            <span className="text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-insane border border-insane/50 rounded-[20px] px-2.5 py-1 shrink-0">
              1 Jogador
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
                <div className="text-[1.1rem] font-extrabold text-primary">Local</div>
                <div className="text-[0.82rem] text-muted-foreground mt-0.5">
                  2 a 5 skatistas num celular só na pista.
                </div>
              </div>
            </div>
            <span className="text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-primary border border-primary/50 rounded-[20px] px-2.5 py-1 shrink-0">
              2–5 Jogadores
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
                <div className="text-[1.1rem] font-extrabold text-[#A3FF12]">Online</div>
                <div className="text-[0.82rem] text-muted-foreground mt-0.5">
                  1x1 contra um amigo, cada um no seu celular, com chat ao vivo.
                </div>
              </div>
            </div>
            <span className="text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-[#A3FF12] border border-[#A3FF12]/50 rounded-[20px] px-2.5 py-1 shrink-0">
              1x1 · Chat
            </span>
          </button>

          {/* Games salvos (Solo e Local) */}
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
                <div className="text-[0.98rem] font-bold text-foreground">Games salvos</div>
                <div className="text-[0.76rem] text-muted-foreground">
                  Partidas Solo e Local salvas neste aparelho
                </div>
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
          onBack={() => setScreen("gos-menu")}
          userId={user?.id ?? null}
          landedIds={landedIds}
          markTricksLanded={markTricksLanded}
          onOpenAuth={() => setShowAuthModal(true)}
          onRegisterBackHandler={registerBackHandler}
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
          toggleTrick={toggleTrick}
          onOpenAuth={() => setShowAuthModal(true)}
          initialSavedGame={resumingGame?.mode === "solo" ? resumingGame : null}
          onSavedGamesChange={refreshSavedGames}
          onRegisterBackHandler={registerBackHandler}
        />
      </>
    );
  }
  if (screen === "gos-local") {
    return (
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
      />
    );
  }
  if (screen === "deck") {
    if (!user) {
      return (
        <div className="w-full flex flex-col items-center p-6">
          <AuthModal isOpen={showAuthModal} onClose={() => setShowAuthModal(false)} onSuccess={() => {}} />
          <div className="w-full max-w-[700px] flex items-center justify-between mb-6">
            <button
              onClick={() => setScreen("home")}
              className="px-3.5 py-2 rounded-lg border border-border bg-card text-muted-foreground text-sm hover:border-primary hover:text-primary transition-all"
            >
              ← Voltar
            </button>
            <h2 className="text-xl font-extrabold text-foreground">Meu Deck</h2>
            <div className="w-[72px]" />
          </div>
          <div className="w-full max-w-[700px] bg-card border border-border rounded-2xl p-8 text-center flex flex-col items-center gap-4">
            <span className="text-4xl">🛹</span>
            <h3 className="text-lg font-bold text-foreground">Entre para acessar seu Deck</h3>
            <p className="text-sm text-muted-foreground max-w-md">
              Seu progresso fica salvo na sua conta e sincronizado entre site e app. Faça login ou cadastre-se para marcar as manobras que você manda.
            </p>
            <button
              onClick={() => setShowAuthModal(true)}
              className="px-6 py-3 rounded-xl bg-primary text-primary-foreground font-bold text-sm hover:opacity-90 transition-all"
            >
              Entrar / Criar Conta
            </button>
          </div>
        </div>
      );
    }

    return (
      <DeckView
        title="Meu Deck"
        subtitle={user.email || undefined}
        landedIds={landedIds}
        loading={deckLoading}
        errorMsg={deckError}
        busyTrickId={busyTrickId}
        onToggleTrick={toggleTrick}
        onBack={() => setScreen("home")}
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
      <InstallPrompt />
      <AuthModal isOpen={showAuthModal} onClose={() => setShowAuthModal(false)} onSuccess={() => setScreen("friends")} />

      {/* Top Auth Bar */}
      <div className="w-full max-w-[700px] px-6 pt-4 flex justify-end gap-2">
        {user ? (
          <button
            onClick={() => setScreen("friends")}
            className="px-3.5 py-1.5 rounded-lg border border-border bg-card text-muted-foreground text-xs font-semibold hover:border-primary hover:text-primary transition-all"
          >
            👤 {user.email || "Amigos"}
          </button>
        ) : (
          <button
            onClick={() => setShowAuthModal(true)}
            className="px-3.5 py-1.5 rounded-lg border border-border bg-card text-muted-foreground text-xs font-semibold hover:border-primary hover:text-primary transition-all"
          >
            👤 Conta / Amigos
          </button>
        )}
      </div>

      {/* Header */}
      <div className="w-full px-[24px] pt-[24px] pb-0 text-center flex flex-col items-center">
        <SkuffleLogo className="w-[210px] sm:w-[240px] mb-2" />
        <p className="text-muted-foreground text-[0.9rem] mt-1">
          {TRICKS_DATA.length} manobras · {LEVELS.length} níveis · {FAMILIES.length} categorias
        </p>
      </div>

      {/* Main */}
      <div className="w-full max-w-[700px] px-5 pt-10 pb-[60px] flex flex-col gap-5">
        <p className="text-center text-muted-foreground text-[0.95rem] mb-2.5">Choose your mode</p>

        <div className="grid grid-cols-2 gap-4 max-[500px]:grid-cols-1">
          {/* Classic Card */}
          <button
            onClick={() => setScreen("classic")}
            className="bg-card border-[1.5px] border-border rounded-[16px] p-[28px_22px] text-left flex flex-col gap-[10px] relative overflow-hidden transition-all duration-200 hover:-translate-y-[3px] hover:border-primary hover:shadow-[0_8px_30px_rgba(249,115,22,0.35)] group"
          >
            <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity bg-[radial-gradient(ellipse_at_50%_0%,rgba(249,115,22,0.08)_0%,transparent_70%)] pointer-events-none" />
            <span className="text-[2.2rem]">🎲</span>
            <div className="text-[1.15rem] font-extrabold tracking-[-0.3px] text-primary">Classic</div>
            <div className="text-[0.82rem] text-muted-foreground leading-[1.5]">
              Roll random tricks from selected levels, stances, and categories.
            </div>
            <span className="text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-primary border border-current rounded-[20px] px-[9px] py-[3px] w-fit mt-1">
              Randomizer
            </span>
          </button>

          {/* Game of Skate Card */}
          <button
            onClick={() => setScreen("gos-menu")}
            className="bg-card border-[1.5px] border-border rounded-[16px] p-[28px_22px] text-left flex flex-col gap-[10px] relative overflow-hidden transition-all duration-200 hover:-translate-y-[3px] hover:border-insane hover:shadow-[0_8px_30px_rgba(236,72,153,0.3)] group"
          >
            <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity bg-[radial-gradient(ellipse_at_50%_0%,rgba(236,72,153,0.08)_0%,transparent_70%)] pointer-events-none" />
            <span className="text-[2.2rem]">🏆</span>
            <div className="text-[1.15rem] font-extrabold tracking-[-0.3px] text-insane">Game of Skate</div>
            <div className="text-[0.82rem] text-muted-foreground leading-[1.5]">
              Jogue Solo ou Local (2 a 5 skatistas na pista). Acerte ou leve letras até S.K.A.T.E.
            </div>
            <span className="text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-insane border border-current rounded-[20px] px-[9px] py-[3px] w-fit mt-1">
              Solo · Local
            </span>
          </button>
        </div>

        {/* Meu Deck Button */}
        <button
          onClick={() => setScreen("deck")}
          className="w-full bg-card border-[1.5px] border-border rounded-[16px] p-[16px_22px] flex items-center justify-center gap-3 transition-all duration-200 hover:-translate-y-[2px] hover:border-[#A3FF12] hover:shadow-[0_6px_24px_rgba(163,255,18,0.18)] group"
        >
          <span className="text-xl">🛹</span>
          <span className="text-[0.95rem] font-bold text-foreground group-hover:text-[#A3FF12] transition-colors">Meu Deck</span>
          <span className="text-[0.72rem] font-semibold text-[#A3FF12] bg-surface2 border border-[#A3FF12]/40 rounded-[10px] px-2 py-0.5">
            {isLoggedIn ? `${landedIds.size} / ${TRICKS_DATA.length}` : "Entrar"}
          </span>
        </button>

        {/* Full Trick List Button */}
        <button
          onClick={() => setShowTrickList(true)}
          className="w-full bg-card border-[1.5px] border-border rounded-[16px] p-[16px_22px] flex items-center justify-center gap-3 transition-all duration-200 hover:-translate-y-[2px] hover:border-primary hover:shadow-[0_6px_24px_rgba(249,115,22,0.2)] group"
        >
          <svg width="18" height="18" viewBox="0 0 16 16" fill="currentColor" className="text-muted-foreground group-hover:text-primary transition-colors"><path d="M2 4h12v1.5H2zm0 3.5h12V9H2zm0 3.5h8v1.5H2z"/></svg>
          <span className="text-[0.95rem] font-bold text-muted-foreground group-hover:text-primary transition-colors">Full Trick List</span>
          <span className="text-[0.72rem] font-semibold text-muted-foreground bg-surface2 border border-border rounded-[10px] px-2 py-0.5">
            {TRICKS_DATA.length}
          </span>
        </button>

        {/* Download Android APK Button (web browser only) */}
        {!Capacitor.isNativePlatform() && (
          <a
            href="/skuffle.apk"
            download="skuffle.apk"
            className="w-full bg-card border-[1.5px] border-border rounded-[16px] p-[16px_22px] flex items-center justify-between gap-3 transition-all duration-200 hover:-translate-y-[2px] hover:border-[#A3FF12] hover:shadow-[0_6px_24px_rgba(163,255,18,0.18)] group"
          >
            <div className="flex items-center gap-3 text-left min-w-0">
              <span className="text-xl shrink-0">📲</span>
              <div className="min-w-0">
                <div className="text-[0.95rem] font-bold text-foreground group-hover:text-[#A3FF12] transition-colors">
                  Baixar o app Android
                </div>
                <div className="text-[0.72rem] text-muted-foreground leading-snug">
                  Android · ao instalar, autorize fontes desconhecidas se o celular pedir
                </div>
              </div>
            </div>
            <span className="text-[0.68rem] font-semibold uppercase tracking-widest text-[#A3FF12] border border-[#A3FF12]/40 rounded-full px-2.5 py-0.5 shrink-0">
              APK
            </span>
          </a>
        )}

        {/* Donate Button */}
        <button
          onClick={() => setScreen("donate")}
          className="w-full bg-card border-[1.5px] border-border rounded-[16px] p-[16px_22px] flex items-center justify-center gap-3 transition-all duration-200 hover:-translate-y-[2px] hover:border-hit hover:shadow-[0_6px_24px_rgba(34,197,94,0.2)] group"
        >
          <span className="text-xl">💚</span>
          <span className="text-[0.95rem] font-bold text-muted-foreground group-hover:text-hit transition-colors">Support Skuffle</span>
          <span className="text-[0.68rem] font-semibold uppercase tracking-widest text-hit border border-[rgba(34,197,94,0.4)] rounded-full px-2.5 py-0.5">Pix</span>
        </button>
      </div>

      {showTrickList && (
        <TrickListModal
          onClose={() => setShowTrickList(false)}
          isLoggedIn={isLoggedIn}
          landedIds={landedIds}
          isLanded={isLanded}
          busyTrickId={busyTrickId}
          deckError={deckError}
          toggleTrick={toggleTrick}
          onOpenAuth={() => setShowAuthModal(true)}
        />
      )}

      {showExitAppConfirm && (
        <div
          className="fixed inset-0 bg-black/75 z-[110] flex items-center justify-center p-4 backdrop-blur-[4px]"
          onClick={() => setShowExitAppConfirm(false)}
        >
          <div
            className="bg-card border border-border rounded-2xl w-full max-w-[340px] p-6 flex flex-col gap-4 animate-modal-in"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-foreground">Sair do Skuffle?</h3>
            <p className="text-xs text-muted-foreground">
              Deseja fechar o aplicativo?
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setShowExitAppConfirm(false)}
                className="py-2.5 rounded-xl border border-border bg-surface2 text-foreground text-sm font-semibold"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => CapacitorApp.exitApp()}
                className="py-2.5 rounded-xl bg-miss text-white text-sm font-bold"
              >
                Sair
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
