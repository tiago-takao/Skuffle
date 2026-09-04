import { useState, useRef, useCallback } from "react";
import { TRICKS, CAT_LABELS, getPool, type TrickItem } from "@/data/tricks";

const CATEGORIES = Object.keys(TRICKS);

interface HistoryItem {
  name: string;
  cat: string;
}

const ClassicScreen = ({ onBack }: { onBack: () => void }) => {
  const [activeFilters, setActiveFilters] = useState<Set<string>>(new Set(CATEGORIES));
  const [currentTrick, setCurrentTrick] = useState<TrickItem | null>(null);
  const [isSpinning, setIsSpinning] = useState(false);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [totalFromPool, setTotalFromPool] = useState(0);
  const [showModal, setShowModal] = useState(false);
  const spinRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const trickNameRef = useRef<string>("");

  const toggleFilter = (cat: string) => {
    setActiveFilters(prev => {
      const next = new Set(prev);
      if (next.has(cat)) {
        if (next.size === 1) return prev;
        next.delete(cat);
      } else {
        next.add(cat);
      }
      return next;
    });
  };

  const roll = useCallback(() => {
    if (isSpinning) return;
    const pool = getPool(activeFilters);
    if (!pool.length) return;

    setTotalFromPool(pool.length);
    setIsSpinning(true);

    const finalPick = pool[Math.floor(Math.random() * pool.length)];
    const start = Date.now();

    spinRef.current = setInterval(() => {
      const elapsed = Date.now() - start;
      if (elapsed >= 1000) {
        clearInterval(spinRef.current!);
        setCurrentTrick(finalPick);
        trickNameRef.current = finalPick.name;
        setIsSpinning(false);
        setHistory(prev => [{ name: finalPick.name, cat: finalPick.cat }, ...prev]);
      } else {
        const rnd = pool[Math.floor(Math.random() * pool.length)];
        trickNameRef.current = rnd.name;
        setCurrentTrick({ ...rnd, name: rnd.name });
      }
    }, 80);
  }, [activeFilters, isSpinning]);

  const catColorClass = (cat: string) => {
    const map: Record<string, string> = {
      beginner: "text-beginner border-beginner",
      amateur1: "text-amateur1 border-amateur1",
      amateur2: "text-amateur2 border-amateur2",
      amateur3: "text-amateur3 border-amateur3",
      professional: "text-professional border-professional",
      insane: "text-insane border-insane",
    };
    return map[cat] || "";
  };

  const dotColor = (cat: string) => {
    const map: Record<string, string> = {
      beginner: "bg-beginner",
      amateur1: "bg-amateur1",
      amateur2: "bg-amateur2",
      amateur3: "bg-amateur3",
      professional: "bg-professional",
      insane: "bg-insane",
    };
    return map[cat] || "";
  };

  return (
    <div className="w-full flex flex-col items-center">
      {/* Header */}
      <div className="w-full px-6 pt-7 text-center relative">
        <button onClick={onBack} className="absolute left-6 top-7 flex items-center gap-1.5 px-3.5 py-2 rounded-lg border-[1.5px] border-border bg-card text-muted-foreground text-[0.82rem] font-medium transition-all hover:border-primary hover:text-primary">
          ← Home
        </button>
        <SkuffleLogoSmall id="cls" label="Randomizer" />
        <p className="text-muted-foreground text-sm mt-1">338 tricks across 6 categories</p>
        <button onClick={() => setShowModal(true)} className="absolute right-6 top-7 flex items-center gap-1.5 px-3.5 py-2 rounded-lg border-[1.5px] border-border bg-card text-muted-foreground text-[0.82rem] font-medium transition-all hover:border-primary hover:text-primary">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M2 4h12v1.5H2zm0 3.5h12V9H2zm0 3.5h8v1.5H2z"/></svg>
          Trick List
        </button>
      </div>

      {/* Content */}
      <div className="w-full max-w-[700px] px-5 pt-7 pb-10 flex flex-col gap-5">
        {/* Filters */}
        <div className="bg-card border border-border rounded-[14px] p-[18px_20px]">
          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">Categories</div>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-2">
            {CATEGORIES.map(cat => (
              <button
                key={cat}
                onClick={() => toggleFilter(cat)}
                className={`flex items-center gap-2 px-3.5 py-2.5 rounded-lg border-[1.5px] bg-surface2 text-[0.82rem] font-medium transition-all select-none ${
                  activeFilters.has(cat) ? catColorClass(cat) : "border-border text-muted-foreground hover:border-[#444] hover:text-foreground"
                }`}
              >
                <span className={`w-2 h-2 rounded-full shrink-0 ${dotColor(cat)}`}></span>
                {CAT_LABELS[cat]}
                <span className="ml-auto text-[0.72rem] opacity-60">{TRICKS[cat].length}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Result Card */}
        <div className={`bg-card border rounded-[14px] p-10 text-center min-h-[180px] flex flex-col items-center justify-center gap-2.5 relative overflow-hidden transition-all duration-300 ${
          currentTrick && !isSpinning ? "border-primary shadow-[0_0_30px_hsl(var(--primary)/0.35)]" : "border-border"
        }`}>
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,hsl(var(--primary)/0.06)_0%,transparent_70%)] pointer-events-none" />
          {!currentTrick && !isSpinning && (
            <p className="text-muted-foreground text-base">Press the button to get a random trick</p>
          )}
          {currentTrick && (
            <>
              {!isSpinning && (
                <span className={`text-[0.72rem] font-semibold uppercase tracking-widest px-2.5 py-0.5 rounded-full border border-current opacity-85 ${catColorClass(currentTrick.cat)}`}>
                  {CAT_LABELS[currentTrick.cat]}
                </span>
              )}
              <div className={`text-[2rem] font-extrabold tracking-tight leading-tight ${
                isSpinning ? "animate-slot-spin text-primary opacity-75" : "animate-pop-in text-foreground"
              }`}>
                {currentTrick.name}
              </div>
              {!isSpinning && totalFromPool > 0 && (
                <p className="text-[0.78rem] text-muted-foreground">from {totalFromPool} tricks</p>
              )}
            </>
          )}
        </div>

        {/* Roll Button */}
        <button
          onClick={roll}
          disabled={isSpinning || getPool(activeFilters).length === 0}
          className="w-full py-4 rounded-xl bg-primary text-primary-foreground text-lg font-bold tracking-wide transition-all hover:opacity-90 active:scale-[0.97] disabled:bg-muted disabled:text-muted-foreground disabled:cursor-not-allowed disabled:shadow-none"
          style={{ boxShadow: isSpinning ? "none" : "0 4px 20px hsl(var(--primary) / 0.35)" }}
        >
          {isSpinning ? "Rolling..." : "🎲 Roll a Trick"}
        </button>

        {/* History */}
        <div className="bg-card border border-border rounded-[14px] p-[18px_20px]">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">History</span>
            {history.length > 0 && (
              <button onClick={() => setHistory([])} className="text-xs text-muted-foreground hover:text-primary transition-colors px-2 py-0.5 rounded">
                Clear
              </button>
            )}
          </div>
          {history.length === 0 ? (
            <p className="text-muted-foreground text-sm text-center py-2.5">No tricks rolled yet</p>
          ) : (
            <div className="flex flex-col gap-1.5 max-h-[220px] overflow-y-auto">
              {history.map((h, i) => (
                <div key={i} className="flex items-center justify-between px-3 py-2 bg-surface2 rounded-lg text-sm">
                  <span className="text-foreground">{h.name}</span>
                  <span className={`text-[0.7rem] font-medium px-2 py-0.5 rounded-[10px] border border-current opacity-75 ${catColorClass(h.cat)}`}>
                    {CAT_LABELS[h.cat]}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Modal */}
      {showModal && <TrickListModal onClose={() => setShowModal(false)} />}
    </div>
  );
};

/* ===== Game of Skate ===== */
type GosPhase = "idle" | "spinning" | "judging" | "second-chance" | "gameover" | "win";

interface GosHistory {
  trick: TrickItem;
  result: "hit" | "miss";
}

const GameOfSkateScreen = ({ onBack }: { onBack: () => void }) => {
  const [activeFilters, setActiveFilters] = useState<Set<string>>(new Set(CATEGORIES));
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

  const toggleFilter = (cat: string) => {
    if (started) return;
    setActiveFilters(prev => {
      const next = new Set(prev);
      if (next.has(cat)) {
        if (next.size === 1) return prev;
        next.delete(cat);
      } else {
        next.add(cat);
      }
      return next;
    });
  };

  const startGame = () => {
    const rawPool = getPool(activeFilters);
    if (!rawPool.length) return;
    const shuffled = rawPool.slice().sort(() => Math.random() - 0.5);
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

    const spinPool = newPool.length > 0 ? newPool : getPool(activeFilters);
    const start = Date.now();

    const iv = setInterval(() => {
      const elapsed = Date.now() - start;
      if (elapsed >= 1000) {
        clearInterval(iv);
        setCurrentTrick(picked);
        setStats(prev => ({ ...prev, rolled: prev.rolled + 1 }));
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
      setStats(prev => ({ ...prev, hit: prev.hit + 1 }));
      setHistory(prev => [{ trick: currentTrick!, result: "hit" }, ...prev]);

      const remaining = pool.length;
      if (remaining === 0) {
        setPhase("win");
      } else {
        setPhase("idle");
      }
    } else {
      if (phase === "judging" && letters.length === 4) {
        setPhase("second-chance");
      } else if (phase === "second-chance") {
        setStats(prev => ({ ...prev, missed: prev.missed + 1 }));
        setHistory(prev => [{ trick: currentTrick!, result: "miss" }, ...prev]);
        const newLetters = [...letters, SKATE[letters.length]];
        setLetters(newLetters);
        if (newLetters.length === 5) {
          setPhase("gameover");
        } else if (pool.length === 0) {
          setPhase("win");
        } else {
          setPhase("idle");
        }
      } else {
        setStats(prev => ({ ...prev, missed: prev.missed + 1 }));
        setHistory(prev => [{ trick: currentTrick!, result: "miss" }, ...prev]);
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

  const catColorClass = (cat: string) => {
    const map: Record<string, string> = {
      beginner: "text-beginner border-beginner",
      amateur1: "text-amateur1 border-amateur1",
      amateur2: "text-amateur2 border-amateur2",
      amateur3: "text-amateur3 border-amateur3",
      professional: "text-professional border-professional",
      insane: "text-insane border-insane",
    };
    return map[cat] || "";
  };

  const dotColor = (cat: string) => {
    const map: Record<string, string> = {
      beginner: "bg-beginner",
      amateur1: "bg-amateur1",
      amateur2: "bg-amateur2",
      amateur3: "bg-amateur3",
      professional: "bg-professional",
      insane: "bg-insane",
    };
    return map[cat] || "";
  };

  return (
    <div className="w-full flex flex-col items-center">
      {/* Header */}
      <div className="w-full px-6 pt-7 text-center relative">
        <button onClick={onBack} className="absolute left-6 top-7 flex items-center gap-1.5 px-3.5 py-2 rounded-lg border-[1.5px] border-border bg-card text-muted-foreground text-[0.82rem] font-medium transition-all hover:border-primary hover:text-primary">
          ← Home
        </button>
        <SkuffleLogoSmall id="gos" label="Game of Skate" />
        <p className="text-muted-foreground text-sm mt-1">Solo challenge — spell S.K.A.T.E to lose</p>
        <button onClick={() => setShowModal(true)} className="absolute right-6 top-7 flex items-center gap-1.5 px-3.5 py-2 rounded-lg border-[1.5px] border-border bg-card text-muted-foreground text-[0.82rem] font-medium transition-all hover:border-primary hover:text-primary">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M2 4h12v1.5H2zm0 3.5h12V9H2zm0 3.5h8v1.5H2z"/></svg>
          Trick List
        </button>
      </div>

      <div className="w-full max-w-[700px] px-5 pt-7 pb-10 flex flex-col gap-5">
        {/* Result Card (when game started) */}
        {started && phase !== "gameover" && phase !== "win" && (
          <div className={`bg-card border rounded-[14px] p-10 text-center min-h-[180px] flex flex-col items-center justify-center gap-2.5 relative overflow-hidden transition-all duration-300 ${
            phase === "judging" || phase === "second-chance"
              ? "border-primary shadow-[0_0_30px_hsl(var(--primary)/0.35)]"
              : "border-border"
          }`}>
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,hsl(var(--primary)/0.06)_0%,transparent_70%)] pointer-events-none" />
            {!currentTrick && (
              <p className="text-muted-foreground text-base">Press Roll to draw your next trick</p>
            )}
            {currentTrick && (
              <>
                {phase !== "spinning" && (
                  <span className={`text-[0.72rem] font-semibold uppercase tracking-widest px-2.5 py-0.5 rounded-full border border-current opacity-85 ${catColorClass(currentTrick.cat)}`}>
                    {CAT_LABELS[currentTrick.cat]}
                  </span>
                )}
                <div className={`text-[2rem] font-extrabold tracking-tight leading-tight ${
                  phase === "spinning" ? "animate-slot-spin text-primary opacity-75" : "animate-pop-in text-foreground"
                }`}>
                  {currentTrick.name}
                </div>
              </>
            )}
          </div>
        )}

        {/* Second chance notice */}
        {(phase === "second-chance" || (phase === "judging" && letters.length === 4)) && (
          <div className="bg-[hsl(var(--primary)/0.08)] border border-[hsl(var(--primary)/0.4)] rounded-[10px] px-4 py-3 text-sm text-primary text-center font-medium">
            {phase === "second-chance"
              ? "⚡ Second attempt — last chance to land this trick!"
              : "⚡ Last chance — you have S.K.A.T! Land it or get the E."}
          </div>
        )}

        {/* Action Buttons */}
        {!started && (
          <button
            onClick={startGame}
            disabled={getPool(activeFilters).length === 0}
            className="w-full py-4 rounded-xl border-2 border-neon bg-[hsl(var(--neon)/0.07)] text-neon text-lg font-bold transition-all hover:bg-[hsl(var(--neon)/0.14)] hover:shadow-[0_4px_24px_hsl(var(--neon)/0.22)] active:scale-[0.97] disabled:opacity-35 disabled:cursor-not-allowed"
          >
            Start Game — {getPool(activeFilters).length} tricks
          </button>
        )}

        {started && phase === "idle" && (
          <button
            onClick={rollTrick}
            disabled={pool.length === 0}
            className="w-full py-4 rounded-xl bg-primary text-primary-foreground text-lg font-bold transition-all hover:opacity-90 active:scale-[0.97] disabled:bg-muted disabled:text-muted-foreground disabled:cursor-not-allowed"
            style={{ boxShadow: "0 4px 20px hsl(var(--primary) / 0.35)" }}
          >
            {pool.length === 0 ? "No tricks left" : "Roll a Trick"}
          </button>
        )}

        {started && phase === "spinning" && (
          <button disabled className="w-full py-4 rounded-xl bg-primary text-primary-foreground text-lg font-bold opacity-80">
            Rolling...
          </button>
        )}

        {(phase === "judging" || phase === "second-chance") && (
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => judge("hit")}
              className="py-4 rounded-xl border-2 border-hit bg-[hsl(var(--hit)/0.1)] text-hit text-base font-bold transition-all hover:bg-[hsl(var(--hit)/0.2)] hover:shadow-[0_4px_20px_hsl(var(--hit)/0.25)]"
            >
              ✓ Landed it
            </button>
            <button
              onClick={() => judge("miss")}
              className="py-4 rounded-xl border-2 border-miss bg-[hsl(var(--miss)/0.1)] text-miss text-base font-bold transition-all hover:bg-[hsl(var(--miss)/0.2)] hover:shadow-[0_4px_20px_hsl(var(--miss)/0.25)]"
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
                  ? "border-miss text-miss bg-[hsl(var(--miss)/0.08)] animate-letter-pop"
                  : letters.length === 4 && i === 4
                    ? "border-miss animate-danger-pulse text-[#333]"
                    : "border-border text-[#333]"
              }`}>
                {l}
              </div>
              {i < 4 && <span className="text-xl text-[#333] font-black">·</span>}
            </div>
          ))}
        </div>

        {/* Progress */}
        {started && phase !== "gameover" && phase !== "win" && (
          <div className="bg-card border border-border rounded-[14px] p-4 px-5 flex items-center gap-4">
            <div className="flex flex-col gap-0.5 shrink-0">
              <span className="text-[0.72rem] text-muted-foreground font-medium uppercase tracking-wider">Tricks Rolled</span>
              <span className="text-2xl font-black text-neon leading-none">{rolled}</span>
              <span className="text-[0.72rem] text-muted-foreground">of {totalTricks} total</span>
            </div>
            <div className="flex-1 h-2 bg-surface2 rounded overflow-hidden">
              <div className="h-full bg-neon rounded transition-all duration-500" style={{ width: `${pct}%` }} />
            </div>
          </div>
        )}

        {/* Filters */}
        <div className={`bg-card border border-border rounded-[14px] p-[18px_20px] ${started ? "opacity-45 pointer-events-none" : ""}`}>
          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
            Categories{started ? " — locked" : ""}
          </div>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-2">
            {CATEGORIES.map(cat => (
              <button
                key={cat}
                onClick={() => toggleFilter(cat)}
                className={`flex items-center gap-2 px-3.5 py-2.5 rounded-lg border-[1.5px] bg-surface2 text-[0.82rem] font-medium transition-all select-none ${
                  activeFilters.has(cat) ? catColorClass(cat) : "border-border text-muted-foreground hover:border-[#444] hover:text-foreground"
                }`}
              >
                <span className={`w-2 h-2 rounded-full shrink-0 ${dotColor(cat)}`}></span>
                {CAT_LABELS[cat]}
                <span className="ml-auto text-[0.72rem] opacity-60">{TRICKS[cat].length}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Win Card */}
        {phase === "win" && (
          <div className="bg-card border-2 border-neon rounded-2xl p-9 text-center flex flex-col items-center gap-3.5 shadow-[0_0_45px_hsl(var(--neon)/0.18)] animate-pop-in">
            <span className="text-5xl">🏆</span>
            <div className="text-[2rem] font-black text-neon tracking-wide">YOU WIN!</div>
            <div className="text-muted-foreground text-sm leading-relaxed">
              {letters.length === 0
                ? `Perfect run — you rolled all ${totalTricks} tricks without a single miss!`
                : `You rolled all ${totalTricks} tricks with ${letters.join(".")}. on the board. You survived!`}
            </div>
            <StatsGrid rolled={stats.rolled} hit={stats.hit} missed={stats.missed} />
            <button onClick={restart} className="w-full py-4 rounded-xl bg-primary text-primary-foreground text-base font-bold transition-all hover:opacity-90" style={{ boxShadow: "0 4px 20px hsl(var(--primary) / 0.35)" }}>
              Play Again
            </button>
          </div>
        )}

        {/* Game Over Card */}
        {phase === "gameover" && (
          <div className="bg-card border-2 border-miss rounded-2xl p-9 text-center flex flex-col items-center gap-3.5 shadow-[0_0_40px_hsl(var(--miss)/0.25)] animate-pop-in">
            <div className="text-[2.2rem] font-black text-miss tracking-[0.15em]">S·K·A·T·E</div>
            <div className="text-muted-foreground text-sm">You spelled SKATE — game over!</div>
            <StatsGrid rolled={stats.rolled} hit={stats.hit} missed={stats.missed} />
            {currentTrick && (
              <p className="text-sm text-muted-foreground">
                Fell on: <span className="text-foreground font-semibold">{currentTrick.name}</span>
                {pool.length > 0 && <span> · {pool.length} trick{pool.length > 1 ? "s" : ""} left unplayed</span>}
              </p>
            )}
            <button onClick={restart} className="w-full py-4 rounded-xl bg-primary text-primary-foreground text-base font-bold transition-all hover:opacity-90" style={{ boxShadow: "0 4px 20px hsl(var(--primary) / 0.35)" }}>
              Play Again
            </button>
          </div>
        )}

        {/* History */}
        <div className="bg-card border border-border rounded-[14px] p-[18px_20px]">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">This Game</span>
            <span className="text-xs text-muted-foreground">{stats.hit} landed · {stats.missed} missed</span>
          </div>
          {history.length === 0 ? (
            <p className="text-muted-foreground text-sm text-center py-2.5">No tricks rolled yet</p>
          ) : (
            <div className="flex flex-col gap-1.5 max-h-[220px] overflow-y-auto">
              {history.map((h, i) => (
                <div key={i} className="flex items-center gap-1 px-3 py-2 bg-surface2 rounded-lg text-sm">
                  <span className={`w-2 h-2 rounded-full shrink-0 ${h.result === "hit" ? "bg-hit" : "bg-miss"}`} />
                  <span className="text-foreground ml-1">{h.trick.name}</span>
                  <span className={`ml-auto text-[0.7rem] font-medium px-2 py-0.5 rounded-[10px] border border-current opacity-75 ${catColorClass(h.trick.cat)}`}>
                    {CAT_LABELS[h.trick.cat]}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {showModal && <TrickListModal onClose={() => setShowModal(false)} />}
    </div>
  );
};

/* ===== Stats Grid ===== */
const StatsGrid = ({ rolled, hit, missed }: { rolled: number; hit: number; missed: number }) => (
  <div className="grid grid-cols-3 gap-3 w-full mt-1.5">
    {[
      { value: rolled, label: "Rolled", color: "text-foreground" },
      { value: hit, label: "Landed", color: "text-hit" },
      { value: missed, label: "Missed", color: "text-miss" },
    ].map(s => (
      <div key={s.label} className="bg-surface2 border border-border rounded-[10px] p-3.5 flex flex-col items-center gap-1">
        <span className={`text-3xl font-extrabold ${s.color}`}>{s.value}</span>
        <span className="text-[0.72rem] text-muted-foreground font-medium uppercase tracking-wider">{s.label}</span>
      </div>
    ))}
  </div>
);

/* ===== Trick List Modal ===== */
const TrickListModal = ({ onClose }: { onClose: () => void }) => {
  const catColorHex: Record<string, string> = {
    beginner: "#22c55e", amateur1: "#3b82f6", amateur2: "#a855f7",
    amateur3: "#f59e0b", professional: "#ef4444", insane: "#ec4899"
  };

  return (
    <div className="fixed inset-0 bg-black/75 z-[100] flex items-center justify-center p-5 backdrop-blur-[4px]" onClick={onClose}>
      <div className="bg-card border border-border rounded-2xl w-full max-w-[680px] max-h-[85vh] flex flex-col overflow-hidden animate-modal-in" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-[22px] py-[18px] border-b border-border shrink-0">
          <div>
            <h2 className="text-lg font-bold text-foreground">Full Trick List</h2>
            <span className="text-[0.78rem] text-muted-foreground">338 tricks across 6 categories</span>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-lg border border-border bg-surface2 text-muted-foreground text-lg flex items-center justify-center transition-all hover:border-primary hover:text-primary">
            ✕
          </button>
        </div>
        <div className="overflow-y-auto px-[22px] py-5 flex flex-col gap-5">
          {Object.keys(TRICKS).map((cat, i) => (
            <div key={cat}>
              {i > 0 && <div className="h-px bg-border mb-5" />}
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center gap-2.5">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: catColorHex[cat] }} />
                  <h3 className="text-sm font-bold" style={{ color: catColorHex[cat] }}>{CAT_LABELS[cat]}</h3>
                  <span className="text-[0.7rem] px-2 py-0.5 rounded-[10px] bg-surface2 text-muted-foreground border border-border">
                    {TRICKS[cat].length} tricks
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {TRICKS[cat].map(t => (
                    <span key={t} className="text-[0.8rem] px-2.5 py-1 rounded-md bg-surface2 border border-border text-muted-foreground">
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/* ===== Small Logo with label ===== */
import logoFinal from "@/assets/logo-final-skuffle.png";
const SkuffleLogoSmall = ({ id, label }: { id: string; label?: string }) => (
  <div className="flex flex-col items-center gap-1">
    <img src={logoFinal} alt="Skuffle" width={120} height={56} className="object-contain" />
    {label && <span className="text-sm font-bold tracking-wide text-foreground">{label}</span>}
  </div>
);

/* ===== Home Screen ===== */
import SkuffleLogo from "@/components/SkuffleLogo";
import InstallPrompt from "@/components/InstallPrompt";

import Donate from "@/pages/Donate";

type Screen = "home" | "classic" | "gos" | "donate";

const Index = () => {
  const [screen, setScreen] = useState<Screen>("home");
  const [showTrickList, setShowTrickList] = useState(false);

  if (screen === "classic") return <ClassicScreen onBack={() => setScreen("home")} />;
  if (screen === "gos") return <GameOfSkateScreen onBack={() => setScreen("home")} />;
  if (screen === "donate") return <Donate onBack={() => setScreen("home")} />;

  return (
    <div className="w-full flex flex-col items-center min-h-screen">
      <InstallPrompt />

      {/* Header */}
      <div className="w-full px-6 pt-7 text-center">
        <img src={logoFinal} alt="Skuffle" width={220} height={80} className="object-contain mx-auto" />
        <p className="text-muted-foreground text-sm mt-1">338 tricks across 6 categories</p>
      </div>

      {/* Main */}
      <div className="w-full max-w-[700px] px-5 pt-10 pb-14 flex flex-col gap-5">
        <p className="text-center text-muted-foreground text-[0.95rem] mb-2.5">Choose your mode</p>

        <div className="grid grid-cols-2 gap-4 max-[500px]:grid-cols-1">
          {/* Classic Card */}
          <button
            onClick={() => setScreen("classic")}
            className="bg-card border-[1.5px] border-border rounded-2xl p-7 text-left flex flex-col gap-2.5 relative overflow-hidden transition-all duration-200 hover:-translate-y-[3px] hover:border-primary hover:shadow-[0_8px_30px_hsl(var(--primary)/0.35)] group"
          >
            <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity bg-[radial-gradient(ellipse_at_50%_0%,hsl(var(--primary)/0.08)_0%,transparent_70%)] pointer-events-none" />
            <span className="text-[2.2rem]">🎲</span>
            <div className="text-[1.15rem] font-extrabold tracking-tight text-primary">Classic</div>
            <div className="text-[0.82rem] text-muted-foreground leading-relaxed">
              Roll random tricks from selected categories. Filter by difficulty and track your history.
            </div>
            <span className="text-[0.68rem] font-semibold uppercase tracking-widest text-primary border border-current rounded-full px-2.5 py-0.5 w-fit mt-1">
              Randomizer
            </span>
          </button>

          {/* Game of Skate Card */}
          <button
            onClick={() => setScreen("gos")}
            className="bg-card border-[1.5px] border-border rounded-2xl p-7 text-left flex flex-col gap-2.5 relative overflow-hidden transition-all duration-200 hover:-translate-y-[3px] hover:border-insane hover:shadow-[0_8px_30px_hsl(var(--insane)/0.3)] group"
          >
            <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity bg-[radial-gradient(ellipse_at_50%_0%,hsl(var(--insane)/0.08)_0%,transparent_70%)] pointer-events-none" />
            <span className="text-[2.2rem]">🏆</span>
            <div className="text-[1.15rem] font-extrabold tracking-tight text-insane">Game of Skate</div>
            <div className="text-[0.82rem] text-muted-foreground leading-relaxed">
              Solo challenge. Land tricks or collect letters. Spell S.K.A.T.E and it's game over.
            </div>
            <span className="text-[0.68rem] font-semibold uppercase tracking-widest text-insane border border-current rounded-full px-2.5 py-0.5 w-fit mt-1">
              Solo Challenge
            </span>
          </button>
        </div>

        {/* Full Trick List Button */}
        <button
          onClick={() => setShowTrickList(true)}
          className="w-full bg-card border-[1.5px] border-border rounded-2xl p-4 flex items-center justify-center gap-3 transition-all duration-200 hover:-translate-y-[2px] hover:border-primary hover:shadow-[0_6px_24px_hsl(var(--primary)/0.2)] group"
        >
          <svg width="18" height="18" viewBox="0 0 16 16" fill="currentColor" className="text-muted-foreground group-hover:text-primary transition-colors"><path d="M2 4h12v1.5H2zm0 3.5h12V9H2zm0 3.5h8v1.5H2z"/></svg>
          <span className="text-[0.95rem] font-bold text-muted-foreground group-hover:text-primary transition-colors">Full Trick List</span>
          <span className="text-[0.72rem] font-semibold text-muted-foreground bg-muted rounded-full px-2 py-0.5">338</span>
        </button>

        {/* Donate Button */}
        <button
          onClick={() => setScreen("donate")}
          className="w-full bg-card border-[1.5px] border-border rounded-2xl p-4 flex items-center justify-center gap-3 transition-all duration-200 hover:-translate-y-[2px] hover:border-green-500 hover:shadow-[0_6px_24px_rgba(34,197,94,0.2)] group"
        >
          <span className="text-xl">💚</span>
          <span className="text-[0.95rem] font-bold text-muted-foreground group-hover:text-green-500 transition-colors">Support Skuffle</span>
          <span className="text-[0.68rem] font-semibold uppercase tracking-widest text-green-500 border border-green-500/40 rounded-full px-2.5 py-0.5">Pix</span>
        </button>
      </div>

      {showTrickList && <TrickListModal onClose={() => setShowTrickList(false)} />}
    </div>
  );
};

export default Index;
