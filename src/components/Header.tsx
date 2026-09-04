import React from 'react';
import logoFinal from '@/assets/logo-final-skuffle.png';
import { ArrowLeft, BookOpen, Heart } from 'lucide-react';

interface HeaderProps {
  title?: string;
  subtitle?: string;
  showBack?: boolean;
  onBack?: () => void;
  onOpenTrickList?: () => void;
  onOpenDonate?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  title,
  subtitle,
  showBack,
  onBack,
  onOpenTrickList,
  onOpenDonate,
}) => {
  return (
    <header className="w-full px-4 pt-6 pb-2 relative flex flex-col items-center select-none">
      {/* Top action buttons */}
      <div className="w-full max-w-[720px] flex items-center justify-between min-h-[44px]">
        {showBack && onBack ? (
          <button
            onClick={onBack}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-card border border-border text-muted-foreground text-xs font-semibold active:scale-95 transition-all hover:text-foreground hover:border-primary"
            aria-label="Voltar para início"
          >
            <ArrowLeft size={16} />
            <span>Voltar</span>
          </button>
        ) : (
          <div className="w-16" />
        )}

        {/* Center Logo */}
        <div className="flex flex-col items-center cursor-pointer" onClick={onBack}>
          <img
            src={logoFinal}
            alt="Skuffle"
            className="h-10 md:h-12 object-contain transition-transform hover:scale-105"
          />
          {title && (
            <span className="text-xs md:text-sm font-bold tracking-wider uppercase text-foreground mt-0.5">
              {title}
            </span>
          )}
        </div>

        {/* Right action button */}
        <div className="flex items-center gap-1.5">
          {onOpenDonate && (
            <button
              onClick={onOpenDonate}
              className="flex items-center gap-1 px-2.5 py-2 rounded-xl bg-green-500/10 border border-green-500/30 text-green-400 text-xs font-semibold active:scale-95 transition-all hover:bg-green-500/20"
              title="Apoiar com Pix"
            >
              <Heart size={14} className="fill-green-400 text-green-400" />
            </button>
          )}
          {onOpenTrickList && (
            <button
              onClick={onOpenTrickList}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-card border border-border text-muted-foreground text-xs font-semibold active:scale-95 transition-all hover:text-primary hover:border-primary"
              title="Lista de Manobras"
            >
              <BookOpen size={15} />
              <span className="hidden sm:inline">Manobras</span>
            </button>
          )}
        </div>
      </div>

      {subtitle && (
        <p className="text-xs text-muted-foreground mt-2 text-center font-medium">
          {subtitle}
        </p>
      )}
    </header>
  );
};
