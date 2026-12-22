import type {
  DeckFilterMode,
  TrickFamily,
  TrickFilters,
  TrickLevel,
  TrickStance,
} from './tricks';

export const SAVED_GAMES_KEY = 'skuffle_saved_games_v1';
export const LEGACY_LOCAL_GOS_KEY = 'skuffle_local_gos_v1';

export interface SerializedFilters {
  levels: TrickLevel[];
  stances: TrickStance[];
  families: TrickFamily[];
  deckMode: DeckFilterMode;
}

export const serializeFilters = (f: TrickFilters): SerializedFilters => ({
  levels: Array.from(f.levels),
  stances: Array.from(f.stances),
  families: Array.from(f.families),
  deckMode: f.deckMode,
});

export const deserializeFilters = (s: SerializedFilters): TrickFilters => ({
  levels: new Set(s.levels),
  stances: new Set(s.stances),
  families: new Set(s.families),
  deckMode: s.deckMode || 'all',
});

export interface SoloSavedState {
  phase: 'idle' | 'spinning' | 'judging' | 'second-chance';
  letters: string[];
  currentTrickId: number | null;
  poolIds: number[];
  totalTricks: number;
  stats: { rolled: number; hit: number; missed: number };
  history: { trickId: number; result: 'hit' | 'miss' }[];
}

export interface LocalPlayerSaved {
  id: string;
  name: string;
  letters: number;
  isSelf?: boolean;
}

export interface LocalGameSnapshot {
  players: LocalPlayerSaved[];
  round: number;
  currentTrickId: number | null;
  usedTrickIds: number[];
  roundMarks: Record<string, 'hit' | 'miss'>;
  lettersAtRoundStart: Record<string, number>;
  myLandedTrickIds: number[];
  eliminatedNotice: string | null;
  winnerIds: string[];
  phase: 'setup' | 'playing' | 'finished';
}

export interface LocalSavedState {
  snapshot: LocalGameSnapshot;
  undoStack: LocalGameSnapshot[];
}

export interface SavedGameRecord {
  id: string;
  mode: 'solo' | 'local';
  savedAt: string; // ISO string
  filters: SerializedFilters;
  solo?: SoloSavedState;
  local?: LocalSavedState;
}

export function migrateLegacyLocalGame(): void {
  try {
    const legacyRaw = localStorage.getItem(LEGACY_LOCAL_GOS_KEY);
    if (!legacyRaw) return;
    const legacy = JSON.parse(legacyRaw) as {
      filters?: SerializedFilters;
      snapshot?: LocalGameSnapshot;
      undoStack?: LocalGameSnapshot[];
    };
    if (legacy?.snapshot && legacy.snapshot.phase === 'playing' && legacy.filters) {
      const existing = listSavedGames();
      const migrated: SavedGameRecord = {
        id: `legacy_${Date.now()}`,
        mode: 'local',
        savedAt: new Date().toISOString(),
        filters: legacy.filters,
        local: {
          snapshot: legacy.snapshot,
          undoStack: legacy.undoStack || [],
        },
      };
      writeAllSavedGames([migrated, ...existing]);
    }
    localStorage.removeItem(LEGACY_LOCAL_GOS_KEY);
  } catch {
    // Keep going if migration fails
  }
}

function writeAllSavedGames(list: SavedGameRecord[]): void {
  try {
    localStorage.setItem(SAVED_GAMES_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors
  }
}

export function listSavedGames(): SavedGameRecord[] {
  try {
    const raw = localStorage.getItem(SAVED_GAMES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedGameRecord[];
    if (!Array.isArray(parsed)) return [];
    return parsed.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
  } catch {
    return [];
  }
}

export function upsertSavedGame(record: SavedGameRecord): SavedGameRecord[] {
  const list = listSavedGames();
  const idx = list.findIndex((g) => g.id === record.id);
  const updated: SavedGameRecord = {
    ...record,
    savedAt: new Date().toISOString(),
  };
  let next: SavedGameRecord[];
  if (idx >= 0) {
    next = [...list];
    next[idx] = updated;
  } else {
    next = [updated, ...list];
  }
  next.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
  writeAllSavedGames(next);
  return next;
}

export function deleteSavedGame(id: string): SavedGameRecord[] {
  const next = listSavedGames().filter((g) => g.id !== id);
  writeAllSavedGames(next);
  return next;
}
