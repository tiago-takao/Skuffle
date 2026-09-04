import React from 'react';
import { Dices, Trophy, BookOpen, Compass, Home, Heart } from 'lucide-react';
import { triggerHaptic } from '@/services/haptics';

export type ScreenType = 'home' | 'classic' | 'gos' | 'tricks' | 'journey' | 'donate';

interface NavigationBarProps {
  currentScreen: ScreenType;
  onSelectScreen: (screen: ScreenType) => void;
}

export const NavigationBar: React.FC<NavigationBarProps> = ({
  currentScreen,
  onSelectScreen,
}) => {
  const navItems: { id: ScreenType; label: string; icon: React.ReactNode }[] = [
    { id: 'home', label: 'Início', icon: <Home size={18} /> },
    { id: 'classic', label: 'Roleta', icon: <Dices size={18} /> },
    { id: 'gos', label: 'S.K.A.T.E', icon: <Trophy size={18} /> },
    { id: 'tricks', label: 'Catálogo', icon: <BookOpen size={18} /> },
    { id: 'journey', label: 'Jornada', icon: <Compass size={18} /> },
    { id: 'donate', label: 'Apoiar', icon: <Heart size={18} /> },
  ];

  const handleSelect = (id: ScreenType) => {
    triggerHaptic('light');
    onSelectScreen(id);
  };

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 bg-[#090a0f]/90 backdrop-blur-lg border-t border-border/60 pb-[env(safe-area-inset-bottom,0px)]">
      <div className="max-w-[720px] mx-auto px-2 py-1.5 flex items-center justify-around">
        {navItems.map(item => {
          const isActive = currentScreen === item.id;
          return (
            <button
              key={item.id}
              onClick={() => handleSelect(item.id)}
              className={`flex flex-col items-center justify-center py-1.5 px-2 rounded-xl transition-all duration-200 min-w-[50px] relative ${
                isActive
                  ? 'text-primary font-bold scale-105'
                  : 'text-muted-foreground font-medium hover:text-foreground active:scale-95'
              }`}
            >
              {isActive && (
                <span className="absolute -top-1.5 w-6 h-1 bg-primary rounded-full shadow-[0_0_8px_hsl(var(--primary))]" />
              )}
              <div className={`p-1 rounded-lg ${isActive ? 'bg-primary/10' : ''}`}>
                {item.icon}
              </div>
              <span className="text-[10px] tracking-tight mt-0.5">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
