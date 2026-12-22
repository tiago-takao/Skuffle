import { supabase } from '../supabase';
import type { ProfileItem } from '../social';
import type { SerializedFilters } from './savedGames';

export type OnlineGameStatus =
  | 'waiting'
  | 'setup'
  | 'active'
  | 'finished'
  | 'declined'
  | 'cancelled'
  | 'expired';

export interface OnlineGameRecord {
  id: string;
  host_id: string;
  guest_id: string;
  status: OnlineGameStatus;
  filters: SerializedFilters;
  host_filters?: SerializedFilters | null;
  guest_filters?: SerializedFilters | null;
  host_ready_to_start?: boolean;
  guest_ready_to_start?: boolean;
  round: number;
  current_trick_id: number | null;
  used_trick_ids: number[];
  host_letters: number;
  guest_letters: number;
  host_ready_to_roll: boolean;
  guest_ready_to_roll: boolean;
  host_mark: 'hit' | 'miss' | null;
  guest_mark: 'hit' | 'miss' | null;
  host_landed_ids: number[];
  guest_landed_ids: number[];
  tiebreak_round: boolean;
  winner_id: string | null;
  expires_at: string;
  created_at: string;
  updated_at: string;
  host_profile?: ProfileItem;
  guest_profile?: ProfileItem;
}

export interface GameMessageRecord {
  id: string;
  game_id: string;
  sender_id: string;
  body: string;
  created_at: string;
}

export async function attachProfilesToGames(
  games: OnlineGameRecord[]
): Promise<OnlineGameRecord[]> {
  if (games.length === 0) return [];
  const ids = Array.from(
    new Set(games.flatMap((g) => [g.host_id, g.guest_id]))
  );
  const { data: profiles, error } = await supabase
    .from('profiles')
    .select('id, username, display_name, stance, avatar_url')
    .in('id', ids);

  if (error) throw error;
  const map = new Map<string, ProfileItem>();
  for (const p of (profiles as ProfileItem[]) || []) {
    map.set(p.id, p);
  }
  return games.map((g) => ({
    ...g,
    host_profile: map.get(g.host_id),
    guest_profile: map.get(g.guest_id),
  }));
}

export function intersectSerializedFilters(
  a: SerializedFilters,
  b: SerializedFilters
): SerializedFilters {
  const bLevels = new Set(b.levels || []);
  const bStances = new Set(b.stances || []);
  const bFamilies = new Set(b.families || []);
  return {
    levels: (a.levels || []).filter((l) => bLevels.has(l)),
    stances: (a.stances || []).filter((s) => bStances.has(s)),
    families: (a.families || []).filter((f) => bFamilies.has(f)),
    deckMode: 'all',
  };
}

export async function listMyOnlineGames(userId: string): Promise<OnlineGameRecord[]> {
  const { data, error } = await supabase
    .from('games')
    .select('*')
    .or(`host_id.eq.${userId},guest_id.eq.${userId}`)
    .in('status', ['waiting', 'setup', 'active', 'finished', 'expired', 'declined', 'cancelled'])
    .order('updated_at', { ascending: false })
    .limit(20);

  if (error) throw error;
  return attachProfilesToGames((data as OnlineGameRecord[]) || []);
}

export async function fetchOnlineGameById(gameId: string): Promise<OnlineGameRecord | null> {
  const { data, error } = await supabase
    .from('games')
    .select('*')
    .eq('id', gameId)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;
  const [enriched] = await attachProfilesToGames([data as OnlineGameRecord]);
  return enriched ?? null;
}

export async function createOnlineInvite(
  hostId: string,
  guestId: string,
  filters: SerializedFilters
): Promise<OnlineGameRecord> {
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
  const { data, error } = await supabase
    .from('games')
    .insert({
      host_id: hostId,
      guest_id: guestId,
      status: 'waiting',
      filters,
      expires_at: expiresAt,
    })
    .select('*')
    .single();

  if (error) throw error;
  const [enriched] = await attachProfilesToGames([data as OnlineGameRecord]);
  return enriched;
}

export async function updateOnlineGameStatus(
  gameId: string,
  status: OnlineGameStatus,
  winnerId?: string | null
): Promise<OnlineGameRecord> {
  const payload: { status: OnlineGameStatus; winner_id?: string | null } = { status };
  if (winnerId !== undefined) payload.winner_id = winnerId;

  const { data, error } = await supabase
    .from('games')
    .update(payload)
    .eq('id', gameId)
    .select('*')
    .single();

  if (error) throw error;
  const [enriched] = await attachProfilesToGames([data as OnlineGameRecord]);
  return enriched;
}

export async function acceptOnlineInvite(gameId: string): Promise<OnlineGameRecord> {
  const { data, error } = await supabase.rpc('accept_game_invite', {
    p_game_id: gameId,
  });
  if (error) throw error;
  const [enriched] = await attachProfilesToGames([data as OnlineGameRecord]);
  return enriched;
}

export async function updateSetupFilters(
  gameId: string,
  filters: SerializedFilters
): Promise<OnlineGameRecord> {
  const { data, error } = await supabase.rpc('update_game_setup_filters', {
    p_game_id: gameId,
    p_filters: { ...filters, deckMode: 'all' },
  });
  if (error) throw error;
  const [enriched] = await attachProfilesToGames([data as OnlineGameRecord]);
  return enriched;
}

export async function setSetupReady(
  gameId: string,
  ready: boolean,
  filters: SerializedFilters,
  finalPoolCount: number
): Promise<OnlineGameRecord> {
  const { data, error } = await supabase.rpc('set_game_setup_ready', {
    p_game_id: gameId,
    p_ready: ready,
    p_filters: { ...filters, deckMode: 'all' },
    p_final_pool_count: finalPoolCount,
  });
  if (error) throw error;
  const [enriched] = await attachProfilesToGames([data as OnlineGameRecord]);
  return enriched;
}

export async function requestOnlineRoll(
  gameId: string,
  trickPool: number[]
): Promise<OnlineGameRecord> {
  const { data, error } = await supabase.rpc('request_game_roll', {
    p_game_id: gameId,
    p_trick_pool: trickPool,
  });
  if (error) throw error;
  const [enriched] = await attachProfilesToGames([data as OnlineGameRecord]);
  return enriched;
}

export async function submitOnlineMark(
  gameId: string,
  result: 'hit' | 'miss'
): Promise<OnlineGameRecord> {
  const { data, error } = await supabase.rpc('submit_game_mark', {
    p_game_id: gameId,
    p_result: result,
  });
  if (error) throw error;
  const [enriched] = await attachProfilesToGames([data as OnlineGameRecord]);
  return enriched;
}

export async function fetchGameMessages(gameId: string): Promise<GameMessageRecord[]> {
  const { data, error } = await supabase
    .from('game_messages')
    .select('*')
    .eq('game_id', gameId)
    .order('created_at', { ascending: true });

  if (error) throw error;
  return (data as GameMessageRecord[]) || [];
}

export async function sendGameMessage(
  gameId: string,
  senderId: string,
  body: string
): Promise<GameMessageRecord> {
  const trimmed = body.trim();
  if (!trimmed) throw new Error('Mensagem vazia.');
  const { data, error } = await supabase
    .from('game_messages')
    .insert({
      game_id: gameId,
      sender_id: senderId,
      body: trimmed,
    })
    .select('*')
    .single();

  if (error) throw error;
  return data as GameMessageRecord;
}
