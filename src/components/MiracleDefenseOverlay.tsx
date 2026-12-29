import React, { useEffect, useRef } from 'react';
import { useLanguage } from '../i18n';
import {
  playMiracleDefenseEpic,
  playMiracleDefenseLow,
  playMiracleDefenseMid,
} from '../utils/gameSounds';

interface MiracleDefenseOverlayProps {
  skaterName: string;
  trickName: string;
  level: number;
  chancePct: number;
  onDone: () => void;
}

const EPIC_CONFETTI = [
  { left: '8%', color: '#A3FF12', delay: '0s' },
  { left: '18%', color: '#f97316', delay: '0.1s' },
  { left: '30%', color: '#facc15', delay: '0.05s' },
  { left: '44%', color: '#38bdf8', delay: '0.18s' },
  { left: '58%', color: '#A3FF12', delay: '0.08s' },
  { left: '72%', color: '#f97316', delay: '0.14s' },
  { left: '86%', color: '#facc15', delay: '0.04s' },
];

export const MiracleDefenseOverlay: React.FC<MiracleDefenseOverlayProps> = ({
  skaterName,
  trickName,
  level,
  chancePct,
  onDone,
}) => {
  const { lang, t } = useLanguage();
  const doneRef = useRef(false);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  const finish = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    onDoneRef.current();
  };

  const tier: 'low' | 'mid' | 'epic' =
    level >= 7 ? 'epic' : level >= 4 ? 'mid' : 'low';

  const pctStr =
    lang === 'pt'
      ? String(chancePct).replace('.', ',')
      : String(chancePct);

  const durationMs = tier === 'epic' ? 3600 : tier === 'mid' ? 2800 : 2200;

  useEffect(() => {
    if (tier === 'epic') playMiracleDefenseEpic();
    else if (tier === 'mid') playMiracleDefenseMid();
    else playMiracleDefenseLow();

    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const wait = reduced ? Math.min(durationMs, 2000) : durationMs;

    const timer = setTimeout(finish, wait);

    return () => clearTimeout(timer);
  }, [tier, durationMs]);

  const badgeText =
    tier === 'epic'
      ? t.unprovenDefense.badgeEpic(pctStr)
      : tier === 'mid'
        ? t.unprovenDefense.badgeMid(pctStr)
        : t.unprovenDefense.badgeLow;

  return (
    <div
      onClick={finish}
      className={`fixed inset-0 z-[126] flex items-center justify-center p-4 cursor-pointer ${
        tier === 'epic'
          ? 'bg-black/90 backdrop-blur-md'
          : 'bg-black/75 backdrop-blur-[4px]'
      }`}
    >
      <div
        className={`relative overflow-hidden w-full bg-card border-2 rounded-2xl text-center flex flex-col items-center gap-3 animate-modal-in ${
          tier === 'epic'
            ? 'max-w-[440px] p-7 border-amber-400 shadow-[0_0_50px_rgba(251,191,36,0.45)]'
            : tier === 'mid'
              ? 'max-w-[400px] p-6 border-[#A3FF12] shadow-[0_0_32px_rgba(163,255,18,0.3)]'
              : 'max-w-[360px] p-5 border-primary'
        }`}
      >
        {tier === 'epic' &&
          EPIC_CONFETTI.map((c, idx) => (
            <span
              key={idx}
              aria-hidden="true"
              className="pointer-events-none absolute top-0 w-2.5 h-3.5 rounded-sm animate-skuffle-confetti"
              style={{
                left: c.left,
                backgroundColor: c.color,
                animationDelay: c.delay,
              }}
            />
          ))}

        <div className={tier === 'epic' ? 'text-5xl' : 'text-3xl'}>
          {tier === 'epic' ? '🤯🔥' : tier === 'mid' ? '⚡' : '🛹'}
        </div>

        <div
          className={`font-black tracking-wide px-3.5 py-1.5 rounded-full border ${
            tier === 'epic'
              ? 'text-base sm:text-lg bg-amber-400/20 border-amber-400 text-amber-300'
              : tier === 'mid'
                ? 'text-sm bg-[#A3FF12]/20 border-[#A3FF12] text-[#A3FF12]'
                : 'text-xs bg-primary/20 border-primary text-primary'
          }`}
        >
          {badgeText}
        </div>

        <div className="text-sm sm:text-base font-extrabold text-foreground">
          {t.unprovenDefense.epicSubtitle(skaterName, trickName)}
        </div>

        <div className="text-xs text-muted-foreground font-semibold">
          {t.trickList.levelHeader(level, `Lv ${level}`)} · {pctStr}%
        </div>
      </div>
    </div>
  );
};
