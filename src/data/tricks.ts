import officialTricks from './skuffle-lista-oficial.json';

export type TrickStance = 'regular' | 'fakie' | 'nollie' | 'switch';
export type TrickDifficulty = 'baixa' | 'media' | 'alta' | 'extrema';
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
  | 'kickback'
  | 'bubble-flip';

export interface TrickItem {
  id: number;
  name: string;
  stance: TrickStance;
  status: TrickStatus;
  difficulty: TrickDifficulty;
  family: TrickFamily;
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
  'bubble-flip',
] as const;

export const STANCES: readonly TrickStance[] = ['regular', 'fakie', 'nollie', 'switch'] as const;

export const DIFFICULTIES: readonly TrickDifficulty[] = ['baixa', 'media', 'alta', 'extrema'] as const;

export const STATUSES: readonly TrickStatus[] = ['new', 'planned', 'landed'] as const;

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
  'bubble-flip': 'Bubble Flip',
};

export const STANCE_LABELS: Record<TrickStance, string> = {
  regular: 'Regular',
  fakie: 'Fakie',
  nollie: 'Nollie',
  switch: 'Switch',
};

export const DIFFICULTY_LABELS: Record<TrickDifficulty, string> = {
  baixa: 'Baixa / Easy',
  media: 'Média / Medium',
  alta: 'Alta / Hard',
  extrema: 'Extrema / Insane',
};

export const STATUS_LABELS: Record<TrickStatus, string> = {
  new: 'Nova / New',
  planned: 'Planejada / Planned',
  landed: 'Acertada / Landed',
};

export const DIFFICULTY_STYLES: Record<
  TrickDifficulty,
  { text: string; border: string; dot: string; hex: string }
> = {
  baixa: {
    text: 'text-beginner',
    border: 'border-beginner',
    dot: 'bg-beginner',
    hex: '#22c55e',
  },
  media: {
    text: 'text-amateur1',
    border: 'border-amateur1',
    dot: 'bg-amateur1',
    hex: '#3b82f6',
  },
  alta: {
    text: 'text-amateur3',
    border: 'border-amateur3',
    dot: 'bg-amateur3',
    hex: '#f59e0b',
  },
  extrema: {
    text: 'text-insane',
    border: 'border-insane',
    dot: 'bg-insane',
    hex: '#ec4899',
  },
};

interface RawOfficialTrick {
  id: number;
  name: string;
  stance: string;
  status: string;
  difficulty: string;
  family: string;
}

// Neutral catalog: every trick defaults to 'new' so new accounts never start with pre-landed tricks.
export const TRICKS_DATA: TrickItem[] = (officialTricks as RawOfficialTrick[]).map((item) => ({
  id: item.id,
  name: item.name,
  stance: item.stance as TrickStance,
  status: 'new',
  difficulty: item.difficulty as TrickDifficulty,
  family: item.family as TrickFamily,
}));

export const TRICKS_BY_FAMILY: Record<TrickFamily, TrickItem[]> = TRICKS_DATA.reduce(
  (acc, curr) => {
    if (!acc[curr.family]) acc[curr.family] = [];
    acc[curr.family].push(curr);
    return acc;
  },
  {} as Record<TrickFamily, TrickItem[]>
);

export interface TrickFilters {
  families: Set<TrickFamily>;
  stances: Set<TrickStance>;
  difficulties: Set<TrickDifficulty>;
}

export const createDefaultFilters = (): TrickFilters => ({
  families: new Set(FAMILIES),
  stances: new Set(STANCES),
  difficulties: new Set(DIFFICULTIES),
});

export const getPool = (filters: TrickFilters): TrickItem[] => {
  if (
    filters.families.size === 0 ||
    filters.stances.size === 0 ||
    filters.difficulties.size === 0
  ) {
    return [];
  }
  return TRICKS_DATA.filter(
    (t) =>
      filters.families.has(t.family) &&
      filters.stances.has(t.stance) &&
      filters.difficulties.has(t.difficulty)
  );
};
