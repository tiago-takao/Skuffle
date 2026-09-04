import { Preferences } from '@capacitor/preferences';
import { TrickItem, CategoryKey } from '@/data/tricks';

export interface SkaterProfile {
  name: string;
  stance: 'Regular' | 'Goofy';
  level: 'Iniciante' | 'Amador' | 'Semipro' | 'Profissional' | 'Lenda';
  avatarUrl?: string;
  bio?: string;
}

export interface JourneyTrickRecord {
  trickName: string;
  category: string;
  status: 'mastered' | 'learning' | 'wishlist';
  videoUrl?: string;
  videoDataUri?: string;
  notes?: string;
  landedAt?: string;
}

export interface GameStats {
  soloGamesPlayed: number;
  soloGamesWon: number;
  totalTricksLanded: number;
  totalTricksMissed: number;
  multiplayerGamesPlayed: number;
}

export interface SavedSoloMatch {
  phase: string;
  letters: string[];
  pool: TrickItem[];
  totalTricks: number;
  currentTrick: TrickItem | null;
  stats: { rolled: number; hit: number; missed: number };
  history: { trick: TrickItem; result: 'hit' | 'miss' }[];
  activeFilters: CategoryKey[];
  savedAt: string;
}

export interface SavedMultiMatch {
  phase: string;
  players: {
    id: string;
    name: string;
    letters: string[];
    isEliminated: boolean;
  }[];
  pool: TrickItem[];
  currentTrick: TrickItem | null;
  roundChoices: Record<string, 'hit' | 'miss' | null>;
  history: {
    trick: TrickItem;
    results: { playerName: string; result: 'hit' | 'miss'; letterEarned?: string }[];
  }[];
  activeFilters: CategoryKey[];
  savedAt: string;
}

const PROFILE_KEY = 'skuffle_profile';
const JOURNEY_KEY = 'skuffle_journey_tricks';
const STATS_KEY = 'skuffle_game_stats';
const FAVORITES_KEY = 'skuffle_favorite_tricks';
const SAVED_SOLO_KEY = 'skuffle_saved_solo_game';
const SAVED_MULTI_KEY = 'skuffle_saved_multi_game';

export const storageService = {
  // Profile
  async getProfile(): Promise<SkaterProfile> {
    try {
      const { value } = await Preferences.get({ key: PROFILE_KEY });
      if (value) return JSON.parse(value);
    } catch {
      const local = localStorage.getItem(PROFILE_KEY);
      if (local) return JSON.parse(local);
    }
    return {
      name: 'Skatista Skuffle',
      stance: 'Regular',
      level: 'Amador',
      bio: 'Evoluindo a cada sessão de skate! 🛹'
    };
  },

  async saveProfile(profile: SkaterProfile): Promise<void> {
    const val = JSON.stringify(profile);
    try {
      await Preferences.set({ key: PROFILE_KEY, value: val });
    } catch {
      // fallback
    }
    localStorage.setItem(PROFILE_KEY, val);
  },

  // Journey & Trick Mastery
  async getJourneyRecords(): Promise<Record<string, JourneyTrickRecord>> {
    try {
      const { value } = await Preferences.get({ key: JOURNEY_KEY });
      if (value) return JSON.parse(value);
    } catch {
      const local = localStorage.getItem(JOURNEY_KEY);
      if (local) return JSON.parse(local);
    }
    return {};
  },

  async saveJourneyRecord(trickName: string, record: JourneyTrickRecord): Promise<void> {
    const all = await this.getJourneyRecords();
    all[trickName] = record;
    const val = JSON.stringify(all);
    try {
      await Preferences.set({ key: JOURNEY_KEY, value: val });
    } catch {
      // fallback
    }
    localStorage.setItem(JOURNEY_KEY, val);
  },

  async removeJourneyRecord(trickName: string): Promise<void> {
    const all = await this.getJourneyRecords();
    delete all[trickName];
    const val = JSON.stringify(all);
    try {
      await Preferences.set({ key: JOURNEY_KEY, value: val });
    } catch {
      // fallback
    }
    localStorage.setItem(JOURNEY_KEY, val);
  },

  // Favorites
  async getFavorites(): Promise<string[]> {
    try {
      const { value } = await Preferences.get({ key: FAVORITES_KEY });
      if (value) return JSON.parse(value);
    } catch {
      const local = localStorage.getItem(FAVORITES_KEY);
      if (local) return JSON.parse(local);
    }
    return [];
  },

  async toggleFavorite(trickName: string): Promise<string[]> {
    const favs = await this.getFavorites();
    const idx = favs.indexOf(trickName);
    let updated: string[];
    if (idx >= 0) {
      updated = favs.filter(t => t !== trickName);
    } else {
      updated = [...favs, trickName];
    }
    const val = JSON.stringify(updated);
    try {
      await Preferences.set({ key: FAVORITES_KEY, value: val });
    } catch {
      // fallback
    }
    localStorage.setItem(FAVORITES_KEY, val);
    return updated;
  },

  // Game Stats
  async getStats(): Promise<GameStats> {
    try {
      const { value } = await Preferences.get({ key: STATS_KEY });
      if (value) return JSON.parse(value);
    } catch {
      const local = localStorage.getItem(STATS_KEY);
      if (local) return JSON.parse(local);
    }
    return {
      soloGamesPlayed: 0,
      soloGamesWon: 0,
      totalTricksLanded: 0,
      totalTricksMissed: 0,
      multiplayerGamesPlayed: 0
    };
  },

  async updateStats(updater: (prev: GameStats) => GameStats): Promise<GameStats> {
    const prev = await this.getStats();
    const updated = updater(prev);
    const val = JSON.stringify(updated);
    try {
      await Preferences.set({ key: STATS_KEY, value: val });
    } catch {
      // fallback
    }
    localStorage.setItem(STATS_KEY, val);
    return updated;
  },

  // Save / Resume Solo Match
  async saveSoloMatch(match: SavedSoloMatch): Promise<void> {
    const val = JSON.stringify(match);
    try {
      await Preferences.set({ key: SAVED_SOLO_KEY, value: val });
    } catch {
      // fallback
    }
    localStorage.setItem(SAVED_SOLO_KEY, val);
  },

  async getSavedSoloMatch(): Promise<SavedSoloMatch | null> {
    try {
      const { value } = await Preferences.get({ key: SAVED_SOLO_KEY });
      if (value) return JSON.parse(value);
    } catch {
      const local = localStorage.getItem(SAVED_SOLO_KEY);
      if (local) return JSON.parse(local);
    }
    return null;
  },

  async clearSavedSoloMatch(): Promise<void> {
    try {
      await Preferences.remove({ key: SAVED_SOLO_KEY });
    } catch {
      // fallback
    }
    localStorage.removeItem(SAVED_SOLO_KEY);
  },

  // Save / Resume Multiplayer Match
  async saveMultiMatch(match: SavedMultiMatch): Promise<void> {
    const val = JSON.stringify(match);
    try {
      await Preferences.set({ key: SAVED_MULTI_KEY, value: val });
    } catch {
      // fallback
    }
    localStorage.setItem(SAVED_MULTI_KEY, val);
  },

  async getSavedMultiMatch(): Promise<SavedMultiMatch | null> {
    try {
      const { value } = await Preferences.get({ key: SAVED_MULTI_KEY });
      if (value) return JSON.parse(value);
    } catch {
      const local = localStorage.getItem(SAVED_MULTI_KEY);
      if (local) return JSON.parse(local);
    }
    return null;
  },

  async clearSavedMultiMatch(): Promise<void> {
    try {
      await Preferences.remove({ key: SAVED_MULTI_KEY });
    } catch {
      // fallback
    }
    localStorage.removeItem(SAVED_MULTI_KEY);
  }
};
