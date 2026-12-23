import React, { useMemo, useState } from 'react';
import {
  FAMILIES,
  LEVELS,
  LEVEL_STYLES,
  STANCES,
  TRICKS_BY_FAMILY,
  TRICKS_DATA,
  type DeckFilterMode,
  type TrickFamily,
  type TrickFilters,
  type TrickLevel,
  type TrickStance,
} from '../data/tricks';
import { useCommunityLevels } from '../data/communityLevels';
import { useLanguage } from '../i18n';

interface FilterPanelProps {
  filters: TrickFilters;
  onChange: (next: TrickFilters) => void;
  locked?: boolean;
  isLoggedIn: boolean;
  landedCount: number;
  showDeckMode?: boolean;
}

export const FilterPanel: React.FC<FilterPanelProps> = ({
  filters,
  onChange,
  locked = false,
  isLoggedIn,
  landedCount,
  showDeckMode = true,
}) => {
  const { t, getLevelName, getFamilyLabel } = useLanguage();
  const { tricksByEffectiveLevel } = useCommunityLevels();
  const [showFamilies, setShowFamilies] = useState(false);

  const stanceCounts = useMemo(() => {
    const map: Record<TrickStance, number> = { regular: 0, fakie: 0, nollie: 0, switch: 0 };
    for (const item of TRICKS_DATA) map[item.stance]++;
    return map;
  }, []);

  const toggleLevel = (level: TrickLevel) => {
    if (locked) return;
    const next = new Set(filters.levels);
    if (next.has(level)) {
      if (next.size === 1) return;
      next.delete(level);
    } else {
      next.add(level);
    }
    onChange({ ...filters, levels: next });
  };

  const selectAllLevels = () => {
    if (locked) return;
    onChange({ ...filters, levels: new Set(LEVELS) });
  };

  const selectOnlyMirim = () => {
    if (locked) return;
    onChange({ ...filters, levels: new Set<TrickLevel>([1]) });
  };

  const toggleStance = (stance: TrickStance) => {
    if (locked) return;
    const next = new Set(filters.stances);
    if (next.has(stance)) {
      if (next.size === 1) return;
      next.delete(stance);
    } else {
      next.add(stance);
    }
    onChange({ ...filters, stances: next });
  };

  const toggleFamily = (family: TrickFamily) => {
    if (locked) return;
    const next = new Set(filters.families);
    if (next.has(family)) {
      if (next.size === 1) return;
      next.delete(family);
    } else {
      next.add(family);
    }
    onChange({ ...filters, families: next });
  };

  const selectAllFamilies = () => {
    if (locked) return;
    onChange({ ...filters, families: new Set(FAMILIES) });
  };

  const selectSingleFamily = () => {
    if (locked) return;
    onChange({ ...filters, families: new Set<TrickFamily>(['ollie']) });
  };

  const setDeckMode = (mode: DeckFilterMode) => {
    if (locked) return;
    if (!isLoggedIn && mode !== 'all') return;
    onChange({ ...filters, deckMode: mode });
  };

  return (
    <div
      className={`bg-card border border-border rounded-[14px] p-[18px_20px] flex flex-col gap-4 ${
        locked ? 'opacity-45 pointer-events-none' : ''
      }`}
    >
      {/* Meu Deck filter */}
      {showDeckMode && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <div className="text-[0.75rem] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              {t.filters.myDeck}
            </div>
            {!isLoggedIn && (
              <span className="text-[0.7rem] text-muted-foreground">
                {t.filters.signInToFilterDeck}
              </span>
            )}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 'all' as const, label: t.filters.all },
              { id: 'landed' as const, label: t.filters.onlyLanded(landedCount) },
              { id: 'not_landed' as const, label: t.filters.onlyNotLanded },
            ].map((opt) => {
              const disabled = !isLoggedIn && opt.id !== 'all';
              const active = filters.deckMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => setDeckMode(opt.id)}
                  className={`px-2.5 py-2 rounded-lg border-[1.5px] bg-surface2 text-[0.75rem] font-semibold transition-all truncate ${
                    active
                      ? 'border-hit text-hit'
                      : 'border-border text-muted-foreground hover:border-[#444] hover:text-foreground'
                  } disabled:opacity-40 disabled:cursor-not-allowed`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 10 Levels */}
      <div>
        <div className="flex items-center justify-between mb-2.5 gap-2 flex-wrap">
          <div className="text-[0.75rem] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
            {t.filters.levelLabel(filters.levels.size, LEVELS.length, locked)}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={selectAllLevels}
              className="text-[0.7rem] px-2 py-1 rounded border border-border bg-surface2 text-muted-foreground hover:text-primary hover:border-primary transition-colors"
            >
              {t.filters.allLevels}
            </button>
            <button
              type="button"
              onClick={selectOnlyMirim}
              className="text-[0.7rem] px-2 py-1 rounded border border-border bg-surface2 text-muted-foreground hover:text-primary hover:border-primary transition-colors"
            >
              {t.filters.onlyMirim}
            </button>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {LEVELS.map((level) => {
            const active = filters.levels.has(level);
            const style = LEVEL_STYLES[level];
            const count = tricksByEffectiveLevel[level]?.length ?? 0;
            return (
              <button
                key={level}
                type="button"
                onClick={() => toggleLevel(level)}
                className={`flex items-center gap-1.5 px-2.5 py-2 rounded-lg border-[1.5px] bg-surface2 text-[0.76rem] font-medium transition-all select-none ${
                  active
                    ? `${style.text} ${style.border}`
                    : 'border-border text-muted-foreground hover:border-[#444] hover:text-foreground'
                }`}
              >
                <span className={`w-2 h-2 rounded-full shrink-0 ${style.dot}`} />
                <span className="truncate">
                  {level}. {getLevelName(level)}
                </span>
                <span className="ml-auto text-[0.68rem] opacity-65 shrink-0">{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Stance */}
      <div>
        <div className="text-[0.75rem] font-semibold uppercase tracking-[0.08em] text-muted-foreground mb-2.5">
          {t.filters.stanceLabel}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {STANCES.map((stance) => {
            const active = filters.stances.has(stance);
            return (
              <button
                key={stance}
                type="button"
                onClick={() => toggleStance(stance)}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg border-[1.5px] bg-surface2 text-[0.8rem] font-medium transition-all select-none ${
                  active
                    ? 'border-primary text-primary'
                    : 'border-border text-muted-foreground hover:border-[#444] hover:text-foreground'
                }`}
              >
                <span>{t.stances[stance]}</span>
                <span className="ml-auto text-[0.7rem] opacity-60">{stanceCounts[stance]}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Families (23 categories) */}
      <div>
        <div className="flex items-center justify-between mb-2.5 gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setShowFamilies((v) => !v)}
            className="flex items-center gap-2 text-[0.75rem] font-semibold uppercase tracking-[0.08em] text-muted-foreground hover:text-foreground transition-colors"
          >
            <span>{t.filters.familiesLabel(filters.families.size, FAMILIES.length)}</span>
            <span className="text-[0.7rem] text-primary">
              {showFamilies ? t.filters.hide : t.filters.expand}
            </span>
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={selectAllFamilies}
              className="text-[0.7rem] px-2 py-1 rounded border border-border bg-surface2 text-muted-foreground hover:text-primary hover:border-primary transition-colors"
            >
              {t.filters.allFamilies}
            </button>
            <button
              type="button"
              onClick={selectSingleFamily}
              className="text-[0.7rem] px-2 py-1 rounded border border-border bg-surface2 text-muted-foreground hover:text-primary hover:border-primary transition-colors"
            >
              {t.filters.onlyOllie}
            </button>
          </div>
        </div>

        {showFamilies && (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-2 max-h-[260px] overflow-y-auto pr-1">
            {FAMILIES.map((family) => {
              const active = filters.families.has(family);
              return (
                <button
                  key={family}
                  type="button"
                  onClick={() => toggleFamily(family)}
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg border-[1.5px] bg-surface2 text-[0.78rem] font-medium transition-all select-none text-left ${
                    active
                      ? 'border-[#A3FF12] text-[#A3FF12]'
                      : 'border-border text-muted-foreground hover:border-[#444] hover:text-foreground'
                  }`}
                >
                  <span className="truncate">{getFamilyLabel(family)}</span>
                  <span className="ml-auto text-[0.7rem] opacity-60 shrink-0">
                    {TRICKS_BY_FAMILY[family]?.length ?? 0}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
