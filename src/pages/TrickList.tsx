import React, { useState, useMemo, useEffect } from 'react';
import { Header } from '@/components/Header';
import { TRICKS, CAT_LABELS, CAT_COLORS, CategoryKey, getStanceFromName, getTotalTricksCount } from '@/data/tricks';
import { storageService } from '@/services/storage';
import { triggerHaptic } from '@/services/haptics';
import { Search, Bookmark, BookmarkCheck, CheckCircle2 } from 'lucide-react';

export const TrickList: React.FC<{ onBack: () => void; onOpenDonate: () => void }> = ({
  onBack,
  onOpenDonate,
}) => {
  const [search, setSearch] = useState('');
  const [selectedCat, setSelectedCat] = useState<CategoryKey | 'all'>('all');
  const [selectedStance, setSelectedStance] = useState<'All' | 'Regular' | 'Fakie' | 'Nollie' | 'Switch'>('All');
  const [favorites, setFavorites] = useState<string[]>([]);
  const [masteredTricks, setMasteredTricks] = useState<Record<string, boolean>>({});

  const categories = Object.keys(TRICKS) as CategoryKey[];
  const totalCount = getTotalTricksCount();

  useEffect(() => {
    storageService.getFavorites().then(setFavorites);
    storageService.getJourneyRecords().then(records => {
      const mastered: Record<string, boolean> = {};
      Object.entries(records).forEach(([name, rec]) => {
        if (rec.status === 'mastered') mastered[name] = true;
      });
      setMasteredTricks(mastered);
    });
  }, []);

  const toggleFav = async (name: string) => {
    triggerHaptic('light');
    const updated = await storageService.toggleFavorite(name);
    setFavorites(updated);
  };

  const filteredTricks = useMemo(() => {
    const query = search.trim().toLowerCase();
    const result: { name: string; cat: CategoryKey; stance: string }[] = [];

    categories.forEach(cat => {
      if (selectedCat !== 'all' && selectedCat !== cat) return;

      TRICKS[cat].forEach(name => {
        const stance = getStanceFromName(name);
        if (selectedStance !== 'All' && stance !== selectedStance) return;
        if (query && !name.toLowerCase().includes(query)) return;

        result.push({ name, cat, stance });
      });
    });

    return result;
  }, [search, selectedCat, selectedStance, categories]);

  return (
    <div className="w-full max-w-[720px] mx-auto px-4 pb-24 flex flex-col items-center">
      <Header
        title="Lista de Manobras"
        subtitle={`Catálogo com todas as ${totalCount} manobras cadastradas`}
        showBack
        onBack={onBack}
        onOpenDonate={onOpenDonate}
      />

      <div className="w-full flex flex-col gap-3 mt-2">
        {/* Search Bar */}
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Buscar manobra (ex: Hardflip, Nollie Heel, 360 Flip...)"
            className="w-full bg-card border border-border/80 rounded-2xl pl-10 pr-10 py-3 text-xs sm:text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary shadow-sm"
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground text-xs"
            >
              Limpar
            </button>
          )}
        </div>

        {/* Category Filter Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          <button
            onClick={() => {
              triggerHaptic('light');
              setSelectedCat('all');
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
              selectedCat === 'all'
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'bg-card border border-border/80 text-muted-foreground hover:text-foreground'
            }`}
          >
            Todas ({totalCount})
          </button>
          {categories.map(cat => {
            const isActive = selectedCat === cat;
            const color = CAT_COLORS[cat];
            return (
              <button
                key={cat}
                onClick={() => {
                  triggerHaptic('light');
                  setSelectedCat(cat);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all border ${
                  isActive
                    ? `${color.text} ${color.border} bg-surface2 shadow-sm`
                    : 'border-border/80 bg-card text-muted-foreground hover:text-foreground'
                }`}
              >
                {CAT_LABELS[cat]} ({TRICKS[cat].length})
              </button>
            );
          })}
        </div>

        {/* Stance Filter */}
        <div className="flex items-center gap-1.5 text-xs px-1">
          <span className="text-muted-foreground font-semibold">Base:</span>
          {(['All', 'Regular', 'Fakie', 'Nollie', 'Switch'] as const).map(st => (
            <button
              key={st}
              onClick={() => {
                triggerHaptic('light');
                setSelectedStance(st);
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all ${
                selectedStance === st
                  ? 'bg-white/10 text-foreground border border-white/20'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {st === 'All' ? 'Todas' : st}
            </button>
          ))}
        </div>

        {/* Trick Cards List */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-1">
          {filteredTricks.map((trick, index) => {
            const isFav = favorites.includes(trick.name);
            const isMastered = !!masteredTricks[trick.name];
            const color = CAT_COLORS[trick.cat];

            return (
              <div
                key={`${trick.name}-${index}`}
                className="flex items-center justify-between p-3.5 rounded-2xl bg-card border border-border/80 hover:border-border transition-all shadow-sm group"
              >
                <div className="flex items-center gap-3 overflow-hidden">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: color.hex }}
                  />
                  <div className="flex flex-col overflow-hidden">
                    <span className="text-xs sm:text-sm font-bold text-foreground truncate">
                      {trick.name}
                    </span>
                    <div className="flex items-center gap-2 text-[10px] text-muted-foreground mt-0.5">
                      <span style={{ color: color.hex }} className="font-semibold">
                        {CAT_LABELS[trick.cat]}
                      </span>
                      {trick.stance !== 'Regular' && (
                        <span className="bg-surface2 px-1.5 py-0.2 rounded border border-border">
                          {trick.stance}
                        </span>
                      )}
                      {isMastered && (
                        <span className="text-hit flex items-center gap-0.5 font-bold">
                          <CheckCircle2 size={10} />
                          Na base
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0 ml-2">
                  <button
                    onClick={() => toggleFav(trick.name)}
                    className="p-2 rounded-xl text-muted-foreground hover:text-primary transition-colors hover:bg-surface2"
                    title={isFav ? "Remover dos favoritos" : "Salvar nos favoritos"}
                  >
                    {isFav ? (
                      <BookmarkCheck size={18} className="text-primary fill-primary" />
                    ) : (
                      <Bookmark size={18} />
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
