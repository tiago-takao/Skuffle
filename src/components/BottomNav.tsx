import React from 'react';
import { Home, Layers, PlaySquare, List } from 'lucide-react';
import { useLanguage } from '../i18n';

export type BottomNavTab = 'home' | 'deck' | 'feed' | 'list';

interface BottomNavProps {
  activeTab: BottomNavTab;
  isLoggedIn: boolean;
  landedCount: number;
  totalTricks: number;
  attentionCount?: number;
  onSelect: (tab: BottomNavTab) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  isLoggedIn,
  landedCount,
  totalTricks,
  attentionCount = 0,
  onSelect,
}) => {
  const { t } = useLanguage();

  const items: Array<{
    key: BottomNavTab;
    label: string;
    Icon: React.ComponentType<{ className?: string }>;
    badge?: string;
  }> = [
    { key: 'home', label: t.nav.home, Icon: Home },
    {
      key: 'deck',
      label: t.nav.deck,
      Icon: Layers,
      badge: isLoggedIn ? `${landedCount}/${totalTricks}` : undefined,
    },
    { key: 'feed', label: t.nav.feed, Icon: PlaySquare },
    { key: 'list', label: t.nav.list, Icon: List },
  ];

  return (
    <nav
      aria-label="Navegação principal"
      className="fixed bottom-0 inset-x-0 z-[90] bg-card/95 backdrop-blur-md border-t border-border pb-[env(safe-area-inset-bottom)]"
    >
      <div className="max-w-[700px] mx-auto grid grid-cols-4 h-[62px]">
        {items.map(({ key, label, Icon, badge }) => {
          const active = activeTab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onSelect(key)}
              className={`relative flex flex-col items-center justify-center gap-0.5 transition-colors ${
                active
                  ? 'text-primary'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {active && (
                <span className="absolute top-0 w-8 h-[2.5px] rounded-full bg-primary" />
              )}
              <div className="relative flex items-center justify-center">
                <Icon className="w-5 h-5" />
                {badge && (
                  <span className="ml-1 text-[0.6rem] font-bold px-1.5 py-[1px] rounded-full border border-[#A3FF12]/50 bg-[#A3FF12]/15 text-[#A3FF12] leading-tight">
                    {badge}
                  </span>
                )}
                {key === 'deck' && attentionCount > 0 && (
                  <span
                    aria-label={`${attentionCount}`}
                    className="absolute -top-1 -right-2 w-2.5 h-2.5 rounded-full bg-amber-400 border border-card"
                  />
                )}
              </div>
              <span className="text-[0.68rem] font-bold tracking-tight leading-none">
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
