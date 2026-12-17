import { useState, useRef, useCallback, useMemo } from "react";
import {
  TRICKS_DATA,
  TRICKS_BY_FAMILY,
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

interface HistoryItem {
  trick: TrickItem;
}

const LogoIcon = ({ size = 48 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" className="shrink-0 flex items-center">
    <defs>
      <marker id={`arr-${size}`} markerWidth="8" markerHeight="8" refX="7" refY="3.5" orient="auto">
        <path d="M0,0.5 L7,3.5 L0,6.5 Z" fill="#A3FF12"/>
      </marker>
    </defs>
    <circle cx="50" cy="50" r="48" fill="#121212"/>
    <circle cx="50" cy="50" r="46.5" fill="none" stroke="#A3FF12" strokeWidth="1" strokeOpacity="0.3"/>
    <path d="M 34,57 C 22,40 65,22 68,37" fill="none" stroke="#A3FF12" strokeWidth="4.5" strokeLinecap="round" markerEnd={`url(#arr-${size})`}/>
    <path d="M 66,43 C 78,60 35,78 32,63" fill="none" stroke="#A3FF12" strokeWidth="4.5" strokeLinecap="round" markerEnd={`url(#arr-${size})`}/>
    <circle cx="50" cy="50" r="5.5" fill="#A3FF12"/>
    <circle cx="50" cy="50" r="2.2" fill="#121212"/>
    <line x1="50" y1="44.5" x2="50" y2="47.8" stroke="#121212" strokeWidth="1.3"/>
    <line x1="50" y1="52.2" x2="50" y2="55.5" stroke="#121212" strokeWidth="1.3"/>
    <line x1="44.5" y1="50" x2="47.8" y2="50" stroke="#121212" strokeWidth="1.3"/>
    <line x1="52.2" y1="50" x2="55.5" y2="50" stroke="#121212" strokeWidth="1.3"/>
  </svg>
);

interface FilterPanelProps {
  filters: TrickFilters;
  onChange: (next: TrickFilters) => void;
  locked?: boolean;
  isLoggedIn: boolean;
  landedCount: number;
}

const FilterPanel = ({
  filters,
  onChange,
  locked = false,
  isLoggedIn,
  landedCount,
}: FilterPanelProps) => {
  const [showFamilies, setShowFamilies] = useState(false);

  const stanceCounts = useMemo(() => {
    const map: Record<TrickStance, number> = { regular: 0, fakie: 0, nollie: 0, switch: 0 };
    for (const t of TRICKS_DATA) map[t.stance]++;
    return map;
  }, []);

  const toggleLevel = (level: TrickLevel) => {
    if (locked) return;
    const next = new Set(filters.levels);
    if (next.has(level)) {
      if (next.size === 1) return;
      next.delete(level);
    } else {
      next.add(level);
    }
    onChange({ ...filters, levels: next });
  };

  const selectAllLevels = () => {
    if (locked) return;
    onChange({ ...filters, levels: new Set(LEVELS) });
  };

  const selectOnlyMirim = () => {
    if (locked) return;
    onChange({ ...filters, levels: new Set<TrickLevel>([1]) });
  };

  const toggleStance = (stance: TrickStance) => {
    if (locked) return;
    const next = new Set(filters.stances);
    if (next.has(stance)) {
      if (next.size === 1) return;
      next.delete(stance);
    } else {
      next.add(stance);
    }
    onChange({ ...filters, stances: next });
  };

  const toggleFamily = (family: TrickFamily) => {
    if (locked) return;
    const next = new Set(filters.families);
    if (next.has(family)) {
      if (next.size === 1) return;
      next.delete(family);
    } else {
      next.add(family);
    }
    onChange({ ...filters, families: next });
  };

  const selectAllFamilies = () => {
    if (locked) return;
    onChange({ ...filters, families: new Set(FAMILIES) });
  };

  const selectSingleFamily = () => {
    if (locked) return;
    onChange({ ...filters, families: new Set<TrickFamily>(["ollie"]) });
  };

  const setDeckMode = (mode: DeckFilterMode) => {
    if (locked) return;
    if (!isLoggedIn && mode !== "all") return;
    onChange({ ...filters, deckMode: mode });
  };

  return (
    <div className={`bg-card border border-border rounded-[14px] p-[18px_20px] flex flex-col gap-4 ${locked ? "opacity-45 pointer-events-none" : ""}`}>
      {/* Meu Deck filter */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <div className="text-[0.75rem] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
            Meu Deck
          </div>
          {!isLoggedIn && (
            <span className="text-[0.7rem] text-muted-foreground">
              Entre na conta para filtrar por Meu Deck
            </span>
          )}
        </div>
        <div className="grid grid-cols-3 gap-2">
          {[
            { id: "all" as const, label: "Todas" },
            { id: "landed" as const, label: `Só que eu mando (${landedCount})` },
            { id: "not_landed" as const, label: "Só que não mando" },
          ].map((opt) => {
            const disabled = !isLoggedIn && opt.id !== "all";
            const active = filters.deckMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                disabled={disabled}
                onClick={() => setDeckMode(opt.id)}
                className={`px-2.5 py-2 rounded-lg border-[1.5px] bg-surface2 text-[0.75rem] font-semibold transition-all truncate ${
                  active
                    ? "border-hit text-hit"
                    : "border-border text-muted-foreground hover:border-[#444] hover:text-foreground"
                } disabled:opacity-40 disabled:cursor-not-allowed`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 10 Levels */}
      <div>
        <div className="flex items-center justify-between mb-2.5 gap-2 flex-wrap">
          <div className="text-[0.75rem] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
            Nível / Level ({filters.levels.size}/{LEVELS.length}){locked ? " — locked" : ""}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={selectAllLevels}
              className="text-[0.7rem] px-2 py-1 rounded border border-border bg-surface2 text-muted-foreground hover:text-primary hover:border-primary transition-colors"
            >
              Todos / All
            </button>
            <button
              type="button"
              onClick={selectOnlyMirim}
              className="text-[0.7rem] px-2 py-1 rounded border border-border bg-surface2 text-muted-foreground hover:text-primary hover:border-primary transition-colors"
            >
              Só Mirim
            </button>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {LEVELS.map((level) => {
            const active = filters.levels.has(level);
            const style = LEVEL_STYLES[level];
            const count = TRICKS_BY_LEVEL[level]?.length ?? 0;
            return (
              <button
                key={level}
                onClick={() => toggleLevel(level)}
                className={`flex items-center gap-1.5 px-2.5 py-2 rounded-lg border-[1.5px] bg-surface2 text-[0.76rem] font-medium transition-all select-none ${
                  active
                    ? `${style.text} ${style.border}`
                    : "border-border text-muted-foreground hover:border-[#444] hover:text-foreground"
                }`}
              >
                <span className={`w-2 h-2 rounded-full shrink-0 ${style.dot}`} />
                <span className="truncate">
                  {level}. {LEVEL_NAMES[level]}
                </span>
                <span className="ml-auto text-[0.68rem] opacity-65 shrink-0">{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Stance */}
      <div>
        <div className="text-[0.75rem] font-semibold uppercase tracking-[0.08em] text-muted-foreground mb-2.5">
          Stance
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {STANCES.map((stance) => {
            const active = filters.stances.has(stance);
            return (
              <button
                key={stance}
                onClick={() => toggleStance(stance)}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg border-[1.5px] bg-surface2 text-[0.8rem] font-medium transition-all select-none ${
                  active
                    ? "border-primary text-primary"
                    : "border-border text-muted-foreground hover:border-[#444] hover:text-foreground"
                }`}
              >
                <span>{STANCE_LABELS[stance]}</span>
                <span className="ml-auto text-[0.7rem] opacity-60">{stanceCounts[stance]}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Families (24 categories) */}
      <div>
        <div className="flex items-center justify-between mb-2.5 gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setShowFamilies((v) => !v)}
            className="flex items-center gap-2 text-[0.75rem] font-semibold uppercase tracking-[0.08em] text-muted-foreground hover:text-foreground transition-colors"
          >
            <span>
              Categorias / Families ({filters.families.size}/{FAMILIES.length})
            </span>
            <span className="text-[0.7rem] text-primary">{showFamilies ? "▲ Ocultar" : "▼ Expandir"}</span>
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={selectAllFamilies}
              className="text-[0.7rem] px-2 py-1 rounded border border-border bg-surface2 text-muted-foreground hover:text-primary hover:border-primary transition-colors"
            >
              Todas / All
            </button>
            <button
              type="button"
              onClick={selectSingleFamily}
              className="text-[0.7rem] px-2 py-1 rounded border border-border bg-surface2 text-muted-foreground hover:text-primary hover:border-primary transition-colors"
            >
              Só Ollie
            </button>
          </div>
        </div>

        {showFamilies && (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-2 max-h-[260px] overflow-y-auto pr-1">
            {FAMILIES.map((family) => {
              const active = filters.families.has(family);
              return (
                <button
                  key={family}
                  onClick={() => toggleFamily(family)}
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg border-[1.5px] bg-surface2 text-[0.78rem] font-medium transition-all select-none text-left ${
                    active
                      ? "border-[#A3FF12] text-[#A3FF12]"
                      : "border-border text-muted-foreground hover:border-[#444] hover:text-foreground"
                  }`}
                >
                  <span className="truncate">{FAMILY_LABELS[family]}</span>
                  <span className="ml-auto text-[0.7rem] opacity-60 shrink-0">
                    {TRICKS_BY_FAMILY[family]?.length ?? 0}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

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
          ← Home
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

const GameOfSkateScreen = ({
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
  const [started, setStarted] = useState(false);
  const [phase, setPhase] = useState<GosPhase>("idle");
  const [letters, setLetters] = useState<string[]>([]);
  const [currentTrick, setCurrentTrick] = useState<TrickItem | null>(null);
  const [pool, setPool] = useState<TrickItem[]>([]);
  const [totalTricks, setTotalTricks] = useState(0);
  const [stats, setStats] = useState({ rolled: 0, hit: 0, missed: 0 });
  const [history, setHistory] = useState<GosHistory[]>([]);
  const [showModal, setShowModal] = useState(false);
  const SKATE = ["S", "K", "A", "T", "E"];

  const filteredPool = useMemo(() => getPool(filters, landedIds), [filters, landedIds]);

  const startGame = () => {
    if (!filteredPool.length) return;
    const shuffled = filteredPool.slice().sort(() => Math.random() - 0.5);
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
        <button onClick={onBack} className="absolute left-6 top-7 flex items-center gap-1.5 px-[14px] py-2 rounded-lg border-[1.5px] border-border bg-card text-muted-foreground text-[0.82rem] font-medium transition-all hover:border-primary hover:text-primary">
          ← Home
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

type Screen = "home" | "classic" | "gos" | "deck" | "donate" | "friends";

export default function App() {
  const [screen, setScreen] = useState<Screen>("home");
  const [showTrickList, setShowTrickList] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const {
    user,
    landedIds,
    loading: deckLoading,
    busyTrickId,
    deckError,
    isLanded,
    toggleTrick,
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
  if (screen === "gos") {
    return (
      <>
        <AuthModal isOpen={showAuthModal} onClose={() => setShowAuthModal(false)} onSuccess={() => {}} />
        <GameOfSkateScreen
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
  if (screen === "friends") return <Friends onBack={() => setScreen("home")} />;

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
      <div className="w-full px-[24px] pt-[28px] pb-0 text-center">
        <div className="flex items-center justify-center gap-[14px] mb-1.5">
          <LogoIcon size={48} />
          <h1 className="text-[2rem] font-extrabold tracking-[-0.5px]">Sk<span className="text-primary">uffle</span></h1>
        </div>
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
            onClick={() => setScreen("gos")}
            className="bg-card border-[1.5px] border-border rounded-[16px] p-[28px_22px] text-left flex flex-col gap-[10px] relative overflow-hidden transition-all duration-200 hover:-translate-y-[3px] hover:border-insane hover:shadow-[0_8px_30px_rgba(236,72,153,0.3)] group"
          >
            <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity bg-[radial-gradient(ellipse_at_50%_0%,rgba(236,72,153,0.08)_0%,transparent_70%)] pointer-events-none" />
            <span className="text-[2.2rem]">🏆</span>
            <div className="text-[1.15rem] font-extrabold tracking-[-0.3px] text-insane">Game of Skate</div>
            <div className="text-[0.82rem] text-muted-foreground leading-[1.5]">
              Solo challenge. Land tricks or collect letters. Spell S.K.A.T.E and it's game over.
            </div>
            <span className="text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-insane border border-current rounded-[20px] px-[9px] py-[3px] w-fit mt-1">
              Solo Challenge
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
    </div>
  );
}
