import React, { useEffect, useState } from 'react';
import { useLanguage } from '../i18n';
import {
  playMatchDraw,
  playMatchLose,
  playMatchWin,
} from '../utils/gameSounds';

interface GameResultCardProps {
  outcome: 'win' | 'lose' | 'draw';
  winnerLabel?: string;
  endReasonText?: string | null;
  hostName: string;
  guestName: string;
  hostPointsBefore?: number | null;
  hostPointsAfter?: number | null;
  guestPointsBefore?: number | null;
  guestPointsAfter?: number | null;
  onRematch?: () => void;
  rematchBusy?: boolean;
  onBack: () => void;
}

const CONFETTI_PIECES = [
  { left: '8%', color: '#A3FF12', delay: '0s' },
  { left: '20%', color: '#f97316', delay: '0.15s' },
  { left: '34%', color: '#38bdf8', delay: '0.08s' },
  { left: '48%', color: '#A3FF12', delay: '0.22s' },
  { left: '62%', color: '#facc15', delay: '0.05s' },
  { left: '76%', color: '#f97316', delay: '0.18s' },
  { left: '89%', color: '#38bdf8', delay: '0.1s' },
];

export const GameResultCard: React.FC<GameResultCardProps> = ({
  outcome,
  winnerLabel,
  endReasonText,
  hostName,
  guestName,
  hostPointsBefore,
  hostPointsAfter,
  guestPointsBefore,
  guestPointsAfter,
  onRematch,
  rematchBusy = false,
  onBack,
}) => {
  const { t } = useLanguage();
  const [displayHostPts, setDisplayHostPts] = useState(hostPointsBefore ?? 0);
  const [displayGuestPts, setDisplayGuestPts] = useState(guestPointsBefore ?? 0);

  useEffect(() => {
    if (outcome === 'win') playMatchWin();
    else if (outcome === 'lose') playMatchLose();
    else playMatchDraw();
  }, [outcome]);

  useEffect(() => {
    if (
      hostPointsBefore == null ||
      hostPointsAfter == null ||
      guestPointsBefore == null ||
      guestPointsAfter == null
    ) {
      return;
    }

    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setDisplayHostPts(hostPointsAfter);
      setDisplayGuestPts(guestPointsAfter);
      return;
    }

    const start = performance.now();
    const duration = 900;
    let raf = 0;

    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 2);
      setDisplayHostPts(
        Math.round(hostPointsBefore + (hostPointsAfter - hostPointsBefore) * eased)
      );
      setDisplayGuestPts(
        Math.round(guestPointsBefore + (guestPointsAfter - guestPointsBefore) * eased)
      );
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [hostPointsBefore, hostPointsAfter, guestPointsBefore, guestPointsAfter]);

  const hasPoints =
    hostPointsBefore != null &&
    hostPointsAfter != null &&
    guestPointsBefore != null &&
    guestPointsAfter != null;

  return (
    <div
      className={`relative overflow-hidden bg-card border rounded-2xl p-6 text-center flex flex-col items-center gap-3 ${
        outcome === 'win'
          ? 'border-[#A3FF12]/60 shadow-[0_0_24px_rgba(163,255,18,0.16)]'
          : outcome === 'lose'
            ? 'border-border'
            : 'border-amber-400/50'
      }`}
    >
      {outcome === 'win' &&
        CONFETTI_PIECES.map((c, idx) => (
          <span
            key={idx}
            aria-hidden="true"
            className="pointer-events-none absolute top-0 w-2 h-3 rounded-sm animate-skuffle-confetti"
            style={{
              left: c.left,
              backgroundColor: c.color,
              animationDelay: c.delay,
            }}
          />
        ))}

      <div className="text-3xl">
        {outcome === 'win' ? '🏆' : outcome === 'lose' ? '🛹' : '🤝'}
      </div>

      <div
        className={`text-xl font-extrabold ${
          outcome === 'win'
            ? 'text-[#A3FF12]'
            : outcome === 'lose'
              ? 'text-foreground'
              : 'text-amber-300'
        }`}
      >
        {outcome === 'win'
          ? t.gamePolish.resultVictoryTitle
          : outcome === 'lose'
            ? t.gamePolish.resultDefeatTitle
            : t.gamePolish.resultDrawTitle}
      </div>

      {winnerLabel && (
        <div className="text-xs font-semibold text-muted-foreground">
          {winnerLabel}
        </div>
      )}

      {endReasonText && (
        <div className="text-xs text-muted-foreground">{endReasonText}</div>
      )}

      {hasPoints && (
        <div className="w-full max-w-[320px] bg-surface2 border border-border rounded-xl p-3 text-xs flex flex-col gap-1.5 mt-1">
          <div className="flex justify-between">
            <span className="font-semibold text-foreground">{hostName}</span>
            <span className="font-extrabold text-primary tabular-nums">
              {displayHostPts} pts (
              {hostPointsAfter! - hostPointsBefore! >= 0 ? '+' : ''}
              {hostPointsAfter! - hostPointsBefore!})
            </span>
          </div>
          <div className="flex justify-between">
            <span className="font-semibold text-foreground">{guestName}</span>
            <span className="font-extrabold text-primary tabular-nums">
              {displayGuestPts} pts (
              {guestPointsAfter! - guestPointsBefore! >= 0 ? '+' : ''}
              {guestPointsAfter! - guestPointsBefore!})
            </span>
          </div>
        </div>
      )}

      <div className="flex items-center justify-center gap-2.5 pt-2 flex-wrap">
        {onRematch && (
          <button
            type="button"
            disabled={rematchBusy}
            onClick={onRematch}
            className="px-5 py-2.5 rounded-xl bg-primary text-black text-xs font-extrabold hover:opacity-90 disabled:opacity-50"
          >
            {t.gamePolish.resultRematchButton}
          </button>
        )}
        <button
          type="button"
          onClick={onBack}
          className="px-5 py-2.5 rounded-xl border border-border bg-surface2 text-foreground text-xs font-bold hover:border-primary"
        >
          {t.gamePolish.resultBackButton}
        </button>
      </div>
    </div>
  );
};
