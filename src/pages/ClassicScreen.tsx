import React, { useState, useRef, useCallback } from 'react';
import { TRICKS, CAT_LABELS, CAT_COLORS, getPool, type TrickItem, CategoryKey } from '@/data/tricks';
import { Header } from '@/components/Header';
import { CategoryBadge } from '@/components/CategoryBadge';
import { Dices, RotateCcw, Sparkles, Filter, Trash2 } from 'lucide-react';
import { triggerHaptic } from '@/services/haptics';

const CATEGORIES = Object.keys(TRICKS) as CategoryKey[];

interface HistoryItem {
  name: string;
  cat: CategoryKey;
  stance?: string;
  timestamp: string;
}

export const ClassicScreen: React.FC<{
  onBack: () => void;
  onOpenTrickList: () => void;
  onOpenDonate: () => void;
}> = ({
  onBack,
  onOpenTrickList,
  onOpenDonate,
}) => {
  const [activeFilters, setActiveFilters] = useState<Set<CategoryKey>>(new Set(CATEGORIES));
  const [selectedStance, setSelectedStance] = useState<'All' | 'Regular' | 'Fakie' | 'Nollie' | 'Switch'>('All');
  const [currentTrick, setCurrentTrick] = useState<TrickItem | null>(null);
  const [isSpinning, setIsSpinning] = useState(false);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [totalFromPool, setTotalFromPool] = useState(0);
  const spinRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const toggleFilter = (cat: CategoryKey) => {
    triggerHaptic('light');
    setActiveFilters(prev => {
      const next = new Set(prev);
      if (next.has(cat)) {
        if (next.size === 1) return prev; // Keep at least one category
        next.delete(cat);
      } else {
        next.add(cat);
      }
      return next;
    });
  };

  const currentPool = getPool(activeFilters, selectedStance);

  const roll = useCallback(() => {
    if (isSpinning) return;
    const pool = getPool(activeFilters, selectedStance);
    if (!pool.length) return;

    triggerHaptic('medium');
    setTotalFromPool(pool.length);
    setIsSpinning(true);

    const finalPick = pool[Math.floor(Math.random() * pool.length)];
    const start = Date.now();

    spinRef.current = setInterval(() => {
      const elapsed = Date.now() - start;
      if (elapsed >= 1000) {
        if (spinRef.current) clearInterval(spinRef.current);
        setCurrentTrick(finalPick);
        setIsSpinning(false);
        triggerHaptic('success');
        
        const now = new Date();
        const timeStr = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
        
        setHistory(prev => [
          {
            name: finalPick.name,
            cat: finalPick.cat,
            stance: finalPick.stance,
            timestamp: timeStr,
          },
          ...prev,
        ]);
      } else {
        const rnd = pool[Math.floor(Math.random() * pool.length)];
        setCurrentTrick({ ...rnd });
      }
    }, 75);
  }, [activeFilters, selectedStance, isSpinning]);

  const currentColor = currentTrick ? CAT_COLORS[currentTrick.cat] : null;

  return (
    <div className="w-full max-w-[720px] mx-auto px-4 pb-24 flex flex-col items-center">
      <Header
        title="Modo Clássico"
        subtitle={`${currentPool.length} manobras disponíveis no filtro`}
        showBack
        onBack={onBack}
        onOpenTrickList={onOpenTrickList}
        onOpenDonate={onOpenDonate}
      />

      <div className="w-full flex flex-col gap-4 mt-2">
        {/* Category Filters */}
        <div className="bg-card border border-border/80 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between mb-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
              <Filter size={13} className="text-primary" />
              <span>Categorias</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  triggerHaptic('light');
                  setActiveFilters(new Set(CATEGORIES));
                }}
                className="text-[11px] text-primary hover:underline font-semibold"
              >
                Todas
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {CATEGORIES.map(cat => {
              const isActive = activeFilters.has(cat);
              const color = CAT_COLORS[cat];
              const count = TRICKS[cat].length;

              return (
                <button
                  key={cat}
                  onClick={() => toggleFilter(cat)}
                  className={`flex items-center justify-between px-3 py-2 rounded-xl border text-xs font-semibold transition-all select-none active:scale-[0.98] ${
                    isActive
                      ? `${color.text} ${color.border} bg-surface2`
                      : 'border-border/60 bg-surface2/40 text-muted-foreground hover:text-foreground'
                  }`}
                  style={isActive ? { boxShadow: `0 0 12px ${color.hex}25` } : undefined}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 transition-transform ${
                        isActive ? 'scale-110' : 'opacity-40'
                      }`}
                      style={{ backgroundColor: color.hex }}
                    />
                    <span className="truncate">{CAT_LABELS[cat]}</span>
                  </div>
                  <span className="text-[10px] opacity-70 ml-1 font-mono">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Stance Selector */}
          <div className="mt-3 pt-3 border-t border-border/50 flex items-center justify-between">
            <span className="text-[11px] text-muted-foreground font-semibold">Base:</span>
            <div className="flex items-center gap-1">
              {(['All', 'Regular', 'Fakie', 'Nollie', 'Switch'] as const).map(st => (
                <button
                  key={st}
                  onClick={() => {
                    triggerHaptic('light');
                    setSelectedStance(st);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all ${
                    selectedStance === st
                      ? 'bg-primary text-primary-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground bg-surface2/60 border border-border/50'
                  }`}
                >
                  {st === 'All' ? 'Todas' : st}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Result Card */}
        <div
          className={`bg-card border rounded-2xl p-7 sm:p-9 text-center min-h-[190px] flex flex-col items-center justify-center gap-2.5 relative overflow-hidden transition-all duration-300 ${
            currentTrick && !isSpinning
              ? 'border-primary/80 shadow-[0_0_35px_hsl(var(--primary)/0.3)]'
              : 'border-border/80'
          }`}
        >
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,hsl(var(--primary)/0.08)_0%,transparent_70%)] pointer-events-none" />

          {!currentTrick && !isSpinning && (
            <div className="flex flex-col items-center gap-2 text-muted-foreground py-4">
              <Dices size={36} className="text-muted-foreground/60 animate-bounce" />
              <p className="text-sm font-medium">Toque no botão abaixo para sortear uma manobra</p>
              <span className="text-[11px] opacity-60">Prepare seu skate e foco no drop!</span>
            </div>
          )}

          {currentTrick && (
            <>
              {!isSpinning && (
                <div className="flex items-center gap-2">
                  <CategoryBadge category={currentTrick.cat} size="md" />
                  {currentTrick.stance && currentTrick.stance !== 'Regular' && (
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-card border border-border text-foreground">
                      {currentTrick.stance}
                    </span>
                  )}
                </div>
              )}

              <div
                className={`text-2xl sm:text-3xl md:text-4xl font-black tracking-tight leading-snug px-2 ${
                  isSpinning
                    ? 'animate-slot-spin text-primary opacity-80'
                    : 'animate-pop-in text-foreground'
                }`}
                style={{
                  textShadow: currentTrick && !isSpinning && currentColor ? `0 0 25px ${currentColor.hex}40` : undefined,
                }}
              >
                {currentTrick.name}
              </div>

              {!isSpinning && totalFromPool > 0 && (
                <p className="text-[11px] text-muted-foreground font-medium flex items-center gap-1 mt-1">
                  <Sparkles size={12} className="text-primary" />
                  Sorteada de um total de {totalFromPool} manobras
                </p>
              )}
            </>
          )}
        </div>

        {/* Big Roll Action Button */}
        <button
          onClick={roll}
          disabled={isSpinning || currentPool.length === 0}
          className="w-full py-4.5 rounded-2xl bg-gradient-to-r from-primary via-indigo-500 to-primary text-primary-foreground text-base sm:text-lg font-black tracking-wide shadow-[0_6px_25px_hsl(var(--primary)/0.35)] transition-all hover:opacity-95 active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed disabled:shadow-none flex items-center justify-center gap-2.5"
        >
          {isSpinning ? (
            <>
              <RotateCcw size={20} className="animate-spin" />
              <span>Sorteando Manobra...</span>
            </>
          ) : (
            <>
              <Dices size={22} />
              <span>🎲 Sortear Manobra</span>
            </>
          )}
        </button>

        {/* Roll History */}
        <div className="bg-card border border-border/80 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
              <span>Histórico de Sorteios</span>
              {history.length > 0 && (
                <span className="text-[10px] bg-surface2 px-1.5 py-0.2 rounded-full border border-border">
                  {history.length}
                </span>
              )}
            </div>
            {history.length > 0 && (
              <button
                onClick={() => {
                  triggerHaptic('light');
                  setHistory([]);
                }}
                className="flex items-center gap-1 text-[11px] text-muted-foreground hover:text-miss transition-colors px-2 py-0.5 rounded-lg hover:bg-surface2"
              >
                <Trash2 size={12} />
                <span>Limpar</span>
              </button>
            )}
          </div>

          {history.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-4">
              Nenhuma manobra sorteada ainda nesta sessão.
            </p>
          ) : (
            <div className="flex flex-col gap-1.5 max-h-[220px] overflow-y-auto pr-1">
              {history.map((h, i) => {
                const color = CAT_COLORS[h.cat];
                return (
                  <div
                    key={i}
                    className="flex items-center justify-between px-3 py-2 bg-surface2/60 rounded-xl text-xs border border-border/50 hover:border-border transition-all"
                  >
                    <div className="flex items-center gap-2 overflow-hidden">
                      <span
                        className="w-1.5 h-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: color.hex }}
                      />
                      <span className="font-semibold text-foreground truncate">
                        {h.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 ml-2">
                      <span
                        className="text-[10px] font-bold px-2 py-0.5 rounded-full border"
                        style={{
                          color: color.hex,
                          borderColor: `${color.hex}50`,
                          backgroundColor: `${color.hex}10`,
                        }}
                      >
                        {CAT_LABELS[h.cat]}
                      </span>
                      <span className="text-[10px] text-muted-foreground font-mono">
                        {h.timestamp}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

    </div>
  );
};
