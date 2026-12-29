import React, { useEffect } from 'react';
import { playTurnOtherTurn, playTurnYourTurn } from '../utils/gameSounds';

interface TurnBannerProps {
  message: string | null;
  isMyTurn: boolean;
  onDone: () => void;
}

export const TurnBanner: React.FC<TurnBannerProps> = ({
  message,
  isMyTurn,
  onDone,
}) => {
  useEffect(() => {
    if (!message) return;
    if (isMyTurn) playTurnYourTurn();
    else playTurnOtherTurn();
    const timer = setTimeout(onDone, 2100);
    return () => clearTimeout(timer);
  }, [message, isMyTurn, onDone]);

  if (!message) return null;

  return (
    <div className="pointer-events-none fixed top-16 left-0 right-0 z-[115] flex justify-center px-4">
      <div
        className={`animate-skuffle-banner px-5 py-2.5 rounded-full border shadow-lg text-sm font-extrabold tracking-wide ${
          isMyTurn
            ? 'bg-primary text-black border-primary'
            : 'bg-card text-foreground border-border'
        }`}
      >
        {message}
      </div>
    </div>
  );
};
