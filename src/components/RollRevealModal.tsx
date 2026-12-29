import React, { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../i18n';
import { playHit, playMiss, playRollTick } from '../utils/gameSounds';

interface RollRevealModalProps {
  title: string;
  trickName: string;
  chancePct: number;
  targetRoll: number;
  hit: boolean;
  onReveal?: () => void;
  onDone: () => void;
}

export const RollRevealModal: React.FC<RollRevealModalProps> = ({
  title,
  trickName,
  chancePct,
  targetRoll,
  hit,
  onReveal,
  onDone,
}) => {
  const { t } = useLanguage();
  const [displayRoll, setDisplayRoll] = useState<number>(0);
  const [settled, setSettled] = useState(false);
  const revealedRef = useRef(false);
  const doneRef = useRef(false);
  const onRevealRef = useRef(onReveal);
  onRevealRef.current = onReveal;
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  const triggerReveal = () => {
    if (revealedRef.current) return;
    revealedRef.current = true;
    setDisplayRoll(targetRoll);
    setSettled(true);
    if (hit) playHit();
    else playMiss();
    onRevealRef.current?.();
  };

  const finish = () => {
    if (doneRef.current) return;
    if (!revealedRef.current) triggerReveal();
    doneRef.current = true;
    onDoneRef.current();
  };

  useEffect(() => {
    revealedRef.current = false;
    doneRef.current = false;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (reduced) {
      triggerReveal();
      const tEnd = setTimeout(finish, 900);
      return () => clearTimeout(tEnd);
    }

    const totalDuration = 1650;
    const startTime = performance.now();
    let lastTick = 0;
    let rafId = 0;
    let endTimer: ReturnType<typeof setTimeout> | null = null;

    const frame = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / totalDuration);

      if (progress < 1) {
        // Easing desacelerando até parar perto do valor real
        const eased = 1 - Math.pow(1 - progress, 3);
        const stepInterval = 45 + eased * 130;
        if (now - lastTick >= stepInterval) {
          lastTick = now;
          const randomVal = Math.floor(Math.random() * 100) + 1;
          setDisplayRoll(randomVal);
          playRollTick();
        }
        rafId = requestAnimationFrame(frame);
      } else {
        triggerReveal();
        endTimer = setTimeout(finish, 950);
      }
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      if (endTimer) clearTimeout(endTimer);
    };
  }, [targetRoll, hit]);

  const clampedMarker = Math.max(0.5, Math.min(100, displayRoll));
  const hitZoneWidth = chancePct > 0 ? Math.max(1, Math.min(100, chancePct)) : 0;

  return (
    <div
      onClick={finish}
      className="fixed inset-0 z-[125] bg-black/80 backdrop-blur-[4px] flex items-center justify-center p-4 cursor-pointer"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-[400px] bg-card border rounded-2xl p-6 flex flex-col items-center gap-4 ${
          settled
            ? hit
              ? 'border-[#A3FF12] shadow-[0_0_28px_rgba(163,255,18,0.28)]'
              : 'border-miss animate-skuffle-shake'
            : 'border-primary/50'
        }`}
      >
        <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground text-center">
          {title}
        </div>

        <div className="text-lg font-extrabold text-foreground text-center">
          {trickName}
        </div>

        <div
          className={`text-5xl font-black tabular-nums transition-colors ${
            settled
              ? hit
                ? 'text-[#A3FF12]'
                : 'text-miss'
              : 'text-primary'
          }`}
        >
          {displayRoll}
        </div>

        {/* Barra 0 - 100 com zona de acerto marcada */}
        <div className="w-full flex flex-col gap-1.5">
          <div className="relative w-full h-4 rounded-full bg-surface2 border border-border overflow-hidden">
            <div
              className="absolute inset-y-0 left-0 bg-[#A3FF12]/35 border-r-2 border-[#A3FF12]"
              style={{ width: `${hitZoneWidth}%` }}
            />
            <div
              className={`absolute top-0 bottom-0 w-1.5 -ml-0.5 rounded-full transition-all duration-75 ${
                settled
                  ? hit
                    ? 'bg-[#A3FF12]'
                    : 'bg-miss'
                  : 'bg-white'
              }`}
              style={{ left: `${clampedMarker}%` }}
            />
          </div>
          <div className="flex justify-between text-[0.68rem] text-muted-foreground">
            <span>1</span>
            <span className="font-bold text-[#A3FF12]">
              {t.gamePolish.rollChanceLabel(chancePct)}
            </span>
            <span>100</span>
          </div>
        </div>

        {settled && (
          <div
            className={`text-sm font-black tracking-wide px-4 py-1.5 rounded-full ${
              hit
                ? 'bg-[#A3FF12]/20 text-[#A3FF12] border border-[#A3FF12]/50'
                : 'bg-miss/20 text-miss border border-miss/50'
            }`}
          >
            {hit ? t.gamePolish.rollHitLabel : t.gamePolish.rollMissLabel} ·{' '}
            {t.gamePolish.rollNumberLabel(targetRoll)}
          </div>
        )}

        <button
          type="button"
          onClick={finish}
          className="text-xs font-semibold text-muted-foreground hover:text-foreground underline"
        >
          {t.gamePolish.skipAnimation}
        </button>
      </div>
    </div>
  );
};
