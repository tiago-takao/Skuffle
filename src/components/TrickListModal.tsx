import React, { useState, useMemo } from 'react';
import { X, Search, Bookmark, BookmarkCheck } from 'lucide-react';
import { TRICKS, CAT_LABELS, CAT_COLORS, CategoryKey, getStanceFromName, getTotalTricksCount } from '@/data/tricks';
import { triggerHaptic } from '@/services/haptics';

interface TrickListModalProps {
  onClose: () => void;
  favorites?: string[];
  onToggleFavorite?: (trickName: string) => void;
}

export const TrickListModal: React.FC<TrickListModalProps> = ({
  onClose,
  favorites = [],
  onToggleFavorite,
}) => {
  const [search, setSearch] = useState('');
  const [selectedCat, setSelectedCat] = useState<CategoryKey | 'all'>('all');
  const [selectedStance, setSelectedStance] = useState<'All' | 'Regular' | 'Fakie' | 'Nollie' | 'Switch'>('All');

  const categories = Object.keys(TRICKS) as CategoryKey[];
  const totalCount = getTotalTricksCount();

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

  const handleFavoriteClick = (name: string, e: React.MouseEvent) => {
    e.stopPropagation();
    triggerHaptic('light');
    onToggleFavorite?.(name);
  };

  return (
    <div
      className="fixed inset-0 bg-black/80 z-[100] flex items-center justify-center p-3 sm:p-5 backdrop-blur-md animate-fade-in"
      onClick={onClose}
    >
      <div
        className="bg-card border border-border/80 rounded-2xl w-full max-w-[720px] max-h-[90vh] flex flex-col overflow-hidden shadow-[0_10px_40px_rgba(0,0,0,0.8)] animate-modal-in"
        onClick={e => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border bg-surface2/40">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-foreground flex items-center gap-2">
              <span>Enciclopédia de Manobras</span>
              <span className="text-xs bg-primary/20 text-primary px-2 py-0.5 rounded-full font-bold border border-primary/30">
                {totalCount}
              </span>
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Filtre por categoria, base de skate e pesquise pelo nome.
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-xl border border-border bg-card text-muted-foreground hover:text-foreground hover:border-primary flex items-center justify-center transition-all"
          >
            <X size={18} />
          </button>
        </div>

        {/* Search & Filters */}
        <div className="p-4 border-b border-border/60 bg-surface2/20 flex flex-col gap-3">
          {/* Search bar */}
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Pesquisar manobra (ex: Tre Flip, Nollie Heel, Shuvit...)"
              className="w-full bg-card border border-border rounded-xl pl-10 pr-10 py-2.5 text-xs sm:text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary transition-all"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground text-xs p-1"
              >
                Limpar
              </button>
            )}
          </div>

          {/* Category Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
            <button
              onClick={() => setSelectedCat('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                selectedCat === 'all'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'bg-card border border-border text-muted-foreground hover:text-foreground'
              }`}
            >
              Todas ({totalCount})
            </button>
            {categories.map(cat => (
              <button
                key={cat}
                onClick={() => setSelectedCat(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all border ${
                  selectedCat === cat
                    ? `${CAT_COLORS[cat].text} ${CAT_COLORS[cat].border} bg-surface2 shadow-sm`
                    : 'border-border bg-card text-muted-foreground hover:text-foreground'
                }`}
              >
                {CAT_LABELS[cat]} ({TRICKS[cat].length})
              </button>
            ))}
          </div>

          {/* Stance Filter */}
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-muted-foreground font-semibold">Base:</span>
            {(['All', 'Regular', 'Fakie', 'Nollie', 'Switch'] as const).map(st => (
              <button
                key={st}
                onClick={() => setSelectedStance(st)}
                className={`px-2 py-1 rounded-md text-[11px] font-medium transition-all ${
                  selectedStance === st
                    ? 'bg-white/10 text-foreground border border-white/20'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {st === 'All' ? 'Todas' : st}
              </button>
            ))}
          </div>
        </div>

        {/* Trick Grid / List */}
        <div className="overflow-y-auto p-4 flex-1 flex flex-col gap-2 min-h-[300px]">
          {filteredTricks.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center text-muted-foreground">
              <span className="text-3xl mb-2">🔍</span>
              <p className="font-semibold text-sm">Nenhuma manobra encontrada</p>
              <p className="text-xs text-muted-foreground mt-1">Tente ajustar a busca ou filtros selecionados.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {filteredTricks.map((trick, i) => {
                const isFav = favorites.includes(trick.name);
                const color = CAT_COLORS[trick.cat];

                return (
                  <div
                    key={`${trick.name}-${i}`}
                    className="flex items-center justify-between p-3 rounded-xl bg-surface2/50 border border-border/70 hover:border-border transition-all group"
                  >
                    <div className="flex items-center gap-2.5 overflow-hidden">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: color.hex }}
                      />
                      <div className="flex flex-col overflow-hidden">
                        <span className="text-xs sm:text-sm font-bold text-foreground truncate">
                          {trick.name}
                        </span>
                        <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                          <span style={{ color: color.hex }} className="font-semibold">
                            {CAT_LABELS[trick.cat]}
                          </span>
                          {trick.stance !== 'Regular' && (
                            <span className="bg-card px-1.5 py-0.2 rounded border border-border">
                              {trick.stance}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {onToggleFavorite && (
                      <button
                        onClick={e => handleFavoriteClick(trick.name, e)}
                        className="p-1.5 rounded-lg text-muted-foreground hover:text-primary transition-colors ml-2 shrink-0"
                        title={isFav ? "Remover dos favoritos" : "Salvar nos favoritos"}
                      >
                        {isFav ? (
                          <BookmarkCheck size={16} className="text-primary fill-primary" />
                        ) : (
                          <Bookmark size={16} />
                        )}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer info */}
        <div className="px-5 py-3 border-t border-border bg-surface2/30 flex items-center justify-between text-xs text-muted-foreground">
          <span>Exibindo <strong>{filteredTricks.length}</strong> de {totalCount} manobras</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-primary text-primary-foreground font-bold text-xs hover:opacity-90 transition-opacity"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
