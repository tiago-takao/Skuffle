import React, { useEffect, useRef, useState } from 'react';
import type { RpsChoice } from '../data/deckGame';
import { useLanguage } from '../i18n';
import {
  playRpsLose,
  playRpsTick,
  playRpsTie,
  playRpsWin,
} from '../utils/gameSounds';

interface RpsBattleAnimationProps {
  myChoice: RpsChoice;
  oppChoice: RpsChoice;
  myName: string;
  oppName: string;
  outcome: 'win' | 'lose' | 'tie';
  onDone: () => void;
}

const HandSvg: React.FC<{
  choice: RpsChoice;
  flip?: boolean;
  highlight?: 'win' | 'lose' | 'tie' | 'idle';
}> = ({ choice, flip = false, highlight = 'idle' }) => {
  const colorClass =
    highlight === 'win'
      ? 'text-[#A3FF12] scale-110 drop-shadow-[0_0_12px_rgba(163,255,18,0.45)]'
      : highlight === 'lose'
        ? 'text-muted-foreground opacity-45 scale-90'
        : highlight === 'tie'
          ? 'text-amber-300'
          : 'text-primary';

  return (
    <div
      className={`w-20 h-20 sm:w-24 sm:h-24 flex items-center justify-center transition-all duration-300 ${colorClass}`}
      style={{ transform: flip ? 'scaleX(-1)' : undefined }}
    >
      {choice === 'rock' && (
        <svg viewBox="0 0 64 64" className="w-16 h-16" fill="currentColor">
          <path d="M22 20a5 5 0 0 1 10 0v8h2v-9a5 5 0 0 1 10 0v10h2v-7a4.5 4.5 0 0 1 9 0v15c0 11-8.5 19-19.5 19S16 48 16 37V25a5 5 0 0 1 6-4.9V20z" />
        </svg>
      )}
      {choice === 'paper' && (
        <svg viewBox="0 0 64 64" className="w-16 h-16" fill="currentColor">
          <path d="M18 14a3.5 3.5 0 0 1 7 0v16h2V10a3.5 3.5 0 0 1 7 0v20h2V12a3.5 3.5 0 0 1 7 0v19h2V18a3.5 3.5 0 0 1 7 0v21c0 10.5-7.5 19-17.5 19S16 49.5 16 39V27l2-13z" />
        </svg>
      )}
      {choice === 'scissors' && (
        <svg viewBox="0 0 64 64" className="w-16 h-16" fill="currentColor">
          <path d="M20 10a4 4 0 0 1 8 0l3 20 5-20a4 4 0 1 1 7.8 1.9L38 33h5a4.5 4.5 0 0 1 9 0v8c0 9-7 16-16.5 16S18 50 18 40V14a4 4 0 0 1 2-4z" />
        </svg>
      )}
    </div>
  );
};

export const RpsBattleAnimation: React.FC<RpsBattleAnimationProps> = ({
  myChoice,
  oppChoice,
  myName,
  oppName,
  outcome,
  onDone,
}) => {
  const { t } = useLanguage();
  const [phase, setPhase] = useState<1 | 2 | 3 | 4>(1);
  const doneRef = useRef(false);

  const finish = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    onDone();
  };

  useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (reduced) {
      setPhase(4);
      if (outcome === 'win') playRpsWin();
      else if (outcome === 'lose') playRpsLose();
      else playRpsTie();
      const tEnd = setTimeout(finish, 1100);
      return () => clearTimeout(tEnd);
    }

    playRpsTick();
    const t2 = setTimeout(() => {
      setPhase(2);
      playRpsTick();
    }, 420);
    const t3 = setTimeout(() => {
      setPhase(3);
      playRpsTick();
    }, 840);
    const t4 = setTimeout(() => {
      setPhase(4);
      if (outcome === 'win') playRpsWin();
      else if (outcome === 'lose') playRpsLose();
      else playRpsTie();
    }, 1260);
    const tEnd = setTimeout(finish, 2600);

    return () => {
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
      clearTimeout(tEnd);
    };
  }, [outcome]);

  const beatText =
    phase === 1
      ? t.gamePolish.rpsBeat1
      : phase === 2
        ? t.gamePolish.rpsBeat2
        : phase === 3
          ? t.gamePolish.rpsBeat3
          : outcome === 'win'
            ? t.gamePolish.rpsYouWon
            : outcome === 'lose'
              ? t.gamePolish.rpsYouLost
              : t.gamePolish.rpsTied;

  return (
    <div
      onClick={finish}
      className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-[4px] flex items-center justify-center p-4 cursor-pointer"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[440px] bg-card border border-primary/50 rounded-2xl p-6 flex flex-col items-center gap-5 animate-modal-in"
      >
        <div className="text-base sm:text-lg font-extrabold text-primary text-center min-h-[28px]">
          {beatText}
        </div>

        <div className="w-full grid grid-cols-3 items-center gap-2">
          <div className="flex flex-col items-center gap-2">
            <div className={phase < 4 ? 'animate-skuffle-rps-bounce' : ''}>
              <HandSvg
                choice={phase < 4 ? 'rock' : myChoice}
                highlight={
                  phase < 4
                    ? 'idle'
                    : outcome === 'win'
                      ? 'win'
                      : outcome === 'lose'
                        ? 'lose'
                        : 'tie'
                }
              />
            </div>
            <span className="text-xs font-bold text-foreground truncate max-w-full">
              {myName}
            </span>
          </div>

          <div className="text-center text-sm font-black text-muted-foreground">
            VS
          </div>

          <div className="flex flex-col items-center gap-2">
            <div className={phase < 4 ? 'animate-skuffle-rps-bounce' : ''}>
              <HandSvg
                choice={phase < 4 ? 'rock' : oppChoice}
                flip
                highlight={
                  phase < 4
                    ? 'idle'
                    : outcome === 'lose'
                      ? 'win'
                      : outcome === 'win'
                        ? 'lose'
                        : 'tie'
                }
              />
            </div>
            <span className="text-xs font-bold text-foreground truncate max-w-full">
              {oppName}
            </span>
          </div>
        </div>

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
