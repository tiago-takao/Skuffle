import React from 'react';
import { ScreenType } from '@/components/NavigationBar';
import logoFinal from '@/assets/logo-final-skuffle.png';
import { Dices, Trophy, BookOpen, Compass, Heart, Sparkles, Users, Video } from 'lucide-react';
import { getTotalTricksCount } from '@/data/tricks';
import { triggerHaptic } from '@/services/haptics';

interface HomeProps {
  onNavigate: (screen: ScreenType) => void;
  onOpenTrickList: () => void;
}

export const Home: React.FC<HomeProps> = ({ onNavigate, onOpenTrickList }) => {
  const totalTricks = getTotalTricksCount();

  const handleCardClick = (screen: ScreenType) => {
    triggerHaptic('medium');
    onNavigate(screen);
  };

  return (
    <div className="w-full max-w-[720px] mx-auto px-4 pt-6 pb-24 flex flex-col items-center">
      {/* Hero Brand Section */}
      <div className="w-full text-center flex flex-col items-center mb-6">
        <div className="relative group">
          <div className="absolute -inset-2 bg-gradient-to-r from-primary/30 via-purple-500/20 to-neon/30 rounded-3xl blur-xl opacity-60 group-hover:opacity-100 transition duration-500" />
          <img
            src={logoFinal}
            alt="Skuffle"
            className="relative h-20 sm:h-24 object-contain drop-shadow-[0_10px_20px_rgba(0,0,0,0.5)]"
          />
        </div>
        <p className="text-sm font-semibold text-muted-foreground mt-3 flex items-center gap-1.5">
          <span>O aplicativo definitivo para a evolução no skate</span>
        </p>
        <div className="inline-flex items-center gap-2 mt-2 px-3 py-1 rounded-full bg-surface2/80 border border-border text-[11px] text-muted-foreground font-medium">
          <Sparkles size={12} className="text-primary" />
          <span>{totalTricks} manobras de solo em 3 categorias (Padrão Berrics)</span>
        </div>
      </div>

      {/* Main Game Modes Grid */}
      <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-3.5 mb-4">
        {/* Sorteador Clássico */}
        <button
          onClick={() => handleCardClick('classic')}
          className="relative bg-card/90 border border-border/80 rounded-2xl p-5 text-left flex flex-col justify-between overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:border-primary hover:shadow-[0_10px_30px_hsl(var(--primary)/0.25)] group active:scale-[0.98]"
        >
          <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="p-3 rounded-2xl bg-primary/15 text-primary border border-primary/20">
                <Dices size={26} />
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border border-primary/40 bg-primary/10 text-primary">
                Sorteador
              </span>
            </div>
            <h3 className="text-lg font-black tracking-tight text-foreground group-hover:text-primary transition-colors">
              Modo Clássico
            </h3>
            <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">
              Sorteie manobras por categoria e base. Ideal para sessões de aquecimento e treinos aleatórios.
            </p>
          </div>
          <div className="flex items-center justify-between mt-4 pt-3 border-t border-border/50 text-[11px] font-bold text-primary">
            <span>Sortear manobra →</span>
            <span className="text-muted-foreground font-normal">Filtros ativos</span>
          </div>
        </button>

        {/* Game of Skate */}
        <button
          onClick={() => handleCardClick('gos')}
          className="relative bg-card/90 border border-border/80 rounded-2xl p-5 text-left flex flex-col justify-between overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:border-insane hover:shadow-[0_10px_30px_hsl(var(--insane)/0.25)] group active:scale-[0.98]"
        >
          <div className="absolute inset-0 bg-gradient-to-br from-insane/10 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="p-3 rounded-2xl bg-insane/15 text-insane border border-insane/20">
                <Trophy size={26} />
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border border-insane/40 bg-insane/10 text-insane">
                  Solo & Versus
                </span>
              </div>
            </div>
            <h3 className="text-lg font-black tracking-tight text-foreground group-hover:text-insane transition-colors">
              Game of Skate
            </h3>
            <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">
              Desafio Solo ou Multiplayer Local (Pass & Play). Acerte as manobras ou complete S-K-A-T-E.
            </p>
          </div>
          <div className="flex items-center justify-between mt-4 pt-3 border-t border-border/50 text-[11px] font-bold text-insane">
            <span className="flex items-center gap-1">
              <Users size={13} />
              Jogar agora →
            </span>
            <span className="text-muted-foreground font-normal">Com 2ª chance</span>
          </div>
        </button>
      </div>

      {/* Secondary Cards: Jornada & Catálogo */}
      <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-3.5 mb-4">
        {/* Jornada do Skatista */}
        <button
          onClick={() => handleCardClick('journey')}
          className="relative bg-card/90 border border-border/80 rounded-2xl p-4.5 text-left flex items-center justify-between overflow-hidden transition-all duration-300 hover:-translate-y-0.5 hover:border-neon hover:shadow-[0_8px_25px_hsl(var(--neon)/0.2)] group active:scale-[0.98]"
        >
          <div className="flex items-center gap-3.5">
            <div className="p-2.5 rounded-xl bg-neon/15 text-neon border border-neon/20">
              <Compass size={22} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="text-sm font-extrabold text-foreground group-hover:text-neon transition-colors">
                  Jornada do Skatista
                </h4>
                <span className="text-[9px] bg-neon/20 text-neon font-bold px-1.5 py-0.2 rounded-full">
                  Novo
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Grave vídeos, registre manobras e acompanhe sua evolução.
              </p>
            </div>
          </div>
          <Video size={16} className="text-muted-foreground group-hover:text-neon transition-colors shrink-0" />
        </button>

        {/* Catálogo de Manobras */}
        <button
          onClick={onOpenTrickList}
          className="relative bg-card/90 border border-border/80 rounded-2xl p-4.5 text-left flex items-center justify-between overflow-hidden transition-all duration-300 hover:-translate-y-0.5 hover:border-amber-400 hover:shadow-[0_8px_25px_rgba(251,191,36,0.15)] group active:scale-[0.98]"
        >
          <div className="flex items-center gap-3.5">
            <div className="p-2.5 rounded-xl bg-amber-400/15 text-amber-400 border border-amber-400/20">
              <BookOpen size={22} />
            </div>
            <div>
              <h4 className="text-sm font-extrabold text-foreground group-hover:text-amber-400 transition-colors">
                Lista de Manobras
              </h4>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Enciclopédia com {totalTricks} manobras de solo (flatground).
              </p>
            </div>
          </div>
          <span className="text-xs font-bold text-muted-foreground group-hover:text-amber-400">
            {totalTricks} →
          </span>
        </button>
      </div>

      {/* Support with Pix Card */}
      <button
        onClick={() => handleCardClick('donate')}
        className="w-full bg-gradient-to-r from-card to-surface2 border border-green-500/30 rounded-2xl p-4 flex items-center justify-between transition-all duration-300 hover:-translate-y-0.5 hover:border-green-500 hover:shadow-[0_6px_25px_rgba(34,197,94,0.15)] group active:scale-[0.98]"
      >
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-green-500/15 text-green-400 border border-green-500/25">
            <Heart size={18} className="fill-green-400 text-green-400" />
          </div>
          <div className="text-left">
            <div className="text-xs font-bold text-foreground group-hover:text-green-400 transition-colors">
              Apoie o Projeto Skuffle
            </div>
            <div className="text-[11px] text-muted-foreground">
              Ajude a manter o app no ar e em constante evolução via Pix
            </div>
          </div>
        </div>
        <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg bg-green-500/20 text-green-400 border border-green-500/30">
          Doar Pix
        </span>
      </button>
    </div>
  );
};
