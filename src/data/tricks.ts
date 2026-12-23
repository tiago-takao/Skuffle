import officialTricks from './skuffle-catalogo-completo.json';

export type TrickStance = 'regular' | 'fakie' | 'nollie' | 'switch';
export type TrickLevel = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
export type TrickStatus = 'new' | 'planned' | 'landed';
export type TrickFamily =
  | 'ollie'
  | 'shove-it'
  | 'kickflip'
  | 'heelflip'
  | 'flip'
  | 'bigspin'
  | 'gazelle-biggerspin'
  | 'anti-bigspin'
  | 'pressure'
  | 'impossible'
  | 'multi-flip'
  | 'body-varial'
  | 'feather-flip'
  | 'crossfoot'
  | 'casper'
  | 'underflip'
  | 'hospital-flip'
  | 'late'
  | 'half-flip'
  | 'revert'
  | 'cancel-flip'
  | 'old-school-north-south'
  | 'kickback';

export interface TrickItem {
  id: number;
  name: string;
  stance: TrickStance;
  status: TrickStatus;
  family: TrickFamily;
  level: TrickLevel;
  level_name: string;
  description: string;
  description_en: string | null;
  jamie_video_url: string | null;
  tutorial_search_url: string;
  tiago_instagram_url: string | null;
}

export const FAMILIES: readonly TrickFamily[] = [
  'ollie',
  'shove-it',
  'kickflip',
  'heelflip',
  'flip',
  'bigspin',
  'gazelle-biggerspin',
  'anti-bigspin',
  'pressure',
  'impossible',
  'multi-flip',
  'body-varial',
  'feather-flip',
  'crossfoot',
  'casper',
  'underflip',
  'hospital-flip',
  'late',
  'half-flip',
  'revert',
  'cancel-flip',
  'old-school-north-south',
  'kickback',
] as const;

export const STANCES: readonly TrickStance[] = ['regular', 'fakie', 'nollie', 'switch'] as const;

export const LEVELS: readonly TrickLevel[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;

export const STATUSES: readonly TrickStatus[] = ['new', 'planned', 'landed'] as const;

export const LEVEL_NAMES: Record<TrickLevel, string> = {
  1: 'Mirim',
  2: 'Iniciante',
  3: 'Amador',
  4: 'Intermediário',
  5: 'Avançado',
  6: 'Profissional',
  7: 'Elite',
  8: 'Mestre',
  9: 'Lenda',
  10: 'Impossível',
};

export const LEVEL_STYLES: Record<
  TrickLevel,
  { text: string; border: string; dot: string }
> = {
  1: { text: 'text-emerald-400', border: 'border-emerald-400', dot: 'bg-emerald-400' },
  2: { text: 'text-green-400', border: 'border-green-400', dot: 'bg-green-400' },
  3: { text: 'text-sky-400', border: 'border-sky-400', dot: 'bg-sky-400' },
  4: { text: 'text-blue-400', border: 'border-blue-400', dot: 'bg-blue-400' },
  5: { text: 'text-indigo-400', border: 'border-indigo-400', dot: 'bg-indigo-400' },
  6: { text: 'text-purple-400', border: 'border-purple-400', dot: 'bg-purple-400' },
  7: { text: 'text-amber-400', border: 'border-amber-400', dot: 'bg-amber-400' },
  8: { text: 'text-orange-400', border: 'border-orange-400', dot: 'bg-orange-400' },
  9: { text: 'text-red-400', border: 'border-red-400', dot: 'bg-red-400' },
  10: { text: 'text-pink-400', border: 'border-pink-400', dot: 'bg-pink-400' },
};

export const FAMILY_LABELS: Record<TrickFamily, string> = {
  ollie: 'Ollie',
  'shove-it': 'Shove-It',
  kickflip: 'Kickflip',
  heelflip: 'Heelflip',
  flip: 'Flip / Variantes',
  bigspin: 'Bigspin / Bigflip',
  'gazelle-biggerspin': 'Gazelle & Biggerspin',
  'anti-bigspin': 'Anti-Bigspin',
  pressure: 'Pressure Flip',
  impossible: 'Impossible',
  'multi-flip': 'Multi-Flip (Double/Triple)',
  'body-varial': 'Body Varial',
  'feather-flip': 'Feather Flip',
  crossfoot: 'Crossfoot',
  casper: 'Casper',
  underflip: 'Underflip',
  'hospital-flip': 'Hospital Flip',
  late: 'Late Flip / Shove',
  'half-flip': 'Half Flip',
  revert: 'Revert',
  'cancel-flip': 'Cancel Flip',
  'old-school-north-south': 'Old School (North/South)',
  kickback: 'Kickback',
};

export const STANCE_LABELS: Record<TrickStance, string> = {
  regular: 'Regular',
  fakie: 'Fakie',
  nollie: 'Nollie',
  switch: 'Switch',
};

export const STATUS_LABELS: Record<TrickStatus, string> = {
  new: 'Nova / New',
  planned: 'Planejada / Planned',
  landed: 'Acertada / Landed',
};

interface RawCatalogTrick {
  id: number;
  name: string;
  stance: string;
  status: string;
  family: string;
  level: number;
  level_name: string;
  description: string;
  description_en?: string | null;
  jamie_video_url: string | null;
  tutorial_search_url: string;
  tiago_instagram_url: string | null;
}

// Neutral catalog: every trick defaults to 'new' so new accounts never start with pre-landed tricks.
export const TRICKS_DATA: TrickItem[] = (officialTricks as RawCatalogTrick[]).map((item) => ({
  id: item.id,
  name: item.name,
  stance: item.stance as TrickStance,
  status: 'new',
  family: item.family as TrickFamily,
  level: item.level as TrickLevel,
  level_name: item.level_name || LEVEL_NAMES[item.level as TrickLevel],
  description: item.description || '',
  description_en: item.description_en ?? null,
  jamie_video_url: item.jamie_video_url ?? null,
  tutorial_search_url: item.tutorial_search_url,
  tiago_instagram_url: item.tiago_instagram_url ?? null,
}));

export const TRICKS_BY_FAMILY: Record<TrickFamily, TrickItem[]> = TRICKS_DATA.reduce(
  (acc, curr) => {
    if (!acc[curr.family]) acc[curr.family] = [];
    acc[curr.family].push(curr);
    return acc;
  },
  {} as Record<TrickFamily, TrickItem[]>
);

export const TRICKS_BY_LEVEL: Record<TrickLevel, TrickItem[]> = TRICKS_DATA.reduce(
  (acc, curr) => {
    if (!acc[curr.level]) acc[curr.level] = [];
    acc[curr.level].push(curr);
    return acc;
  },
  {} as Record<TrickLevel, TrickItem[]>
);

export type DeckFilterMode = 'all' | 'landed' | 'not_landed';

export interface TrickFilters {
  levels: Set<TrickLevel>;
  stances: Set<TrickStance>;
  families: Set<TrickFamily>;
  deckMode: DeckFilterMode;
}

export const createDefaultFilters = (): TrickFilters => ({
  levels: new Set(LEVELS),
  stances: new Set(STANCES),
  families: new Set(FAMILIES),
  deckMode: 'all',
});

export const getPool = (
  filters: TrickFilters,
  landedIds?: Set<number>,
  effectiveLevels?: Map<number, TrickLevel>
): TrickItem[] => {
  if (
    filters.levels.size === 0 ||
    filters.stances.size === 0 ||
    filters.families.size === 0
  ) {
    return [];
  }
  return TRICKS_DATA.filter((t) => {
    const effectiveLevel = effectiveLevels?.get(t.id) ?? t.level;
    if (!filters.levels.has(effectiveLevel)) return false;
    if (!filters.stances.has(t.stance)) return false;
    if (!filters.families.has(t.family)) return false;
    if (filters.deckMode === 'landed') {
      return landedIds ? landedIds.has(t.id) : false;
    }
    if (filters.deckMode === 'not_landed') {
      return landedIds ? !landedIds.has(t.id) : true;
    }
    return true;
  });
};
