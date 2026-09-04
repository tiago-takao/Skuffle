import React from 'react';

interface SkateLettersProps {
  letters: string[];
  playerName?: string;
  isCurrentTurn?: boolean;
}

const SKATE = ['S', 'K', 'A', 'T', 'E'];

export const SkateLetters: React.FC<SkateLettersProps> = ({
  letters,
  playerName,
  isCurrentTurn,
}) => {
  const count = letters.length;
  const isDanger = count === 4;

  return (
    <div className="w-full flex flex-col items-center gap-2">
      {playerName && (
        <div className="flex items-center gap-2">
          <span className={`text-xs font-bold uppercase tracking-wider ${isCurrentTurn ? 'text-primary' : 'text-muted-foreground'}`}>
            {playerName}
          </span>
          {isCurrentTurn && (
            <span className="w-2 h-2 rounded-full bg-primary animate-ping" />
          )}
        </div>
      )}

      <div className="flex items-center justify-center gap-1.5 sm:gap-2.5">
        {SKATE.map((letter, index) => {
          const isLandedLetter = index < count;
          const isNextDangerLetter = isDanger && index === 4;

          return (
            <React.Fragment key={letter}>
              <div
                className={`w-11 h-13 sm:w-13 sm:h-16 rounded-xl border-2 flex items-center justify-center text-xl sm:text-2xl font-black transition-all duration-300 ${
                  isLandedLetter
                    ? 'border-miss text-miss bg-miss/15 shadow-[0_0_18px_rgba(239,68,68,0.35)] animate-letter-pop scale-105'
                    : isNextDangerLetter
                    ? 'border-miss/80 bg-miss/5 text-miss/40 animate-danger-pulse'
                    : 'border-border/60 bg-surface2/50 text-muted-foreground/30'
                }`}
              >
                {letter}
              </div>
              {index < 4 && (
                <span className="text-muted-foreground/30 text-sm font-black select-none">
                  ·
                </span>
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};
