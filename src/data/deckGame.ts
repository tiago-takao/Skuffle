import { supabase } from '../supabase';
import type { ProfileItem } from '../social';

export type DeckGameStatus =
  | 'waiting'
  | 'rps'
  | 'active'
  | 'finished'
  | 'declined'
  | 'cancelled'
  | 'voided';

export type RpsChoice = 'rock' | 'paper' | 'scissors';

export interface DeckGameRecord {
  id: string;
  host_id: string;
  guest_id: string;
  status: DeckGameStatus;
  host_rps: RpsChoice | null;
  guest_rps: RpsChoice | null;
  rps_round: number;
  last_rps_host: RpsChoice | null;
  last_rps_guest: RpsChoice | null;
  setter_id: string | null;
  turn_user_id: string | null;
  turn_phase: 'set' | 'copy';
  current_turn_id: string | null;
  current_trick_id: number | null;
  host_letters: number;
  guest_letters: number;
  winner_id: string | null;
  end_reason: 'letters' | 'timeout' | 'forfeit' | 'no_tricks' | 'draw' | null;
  host_points_before: number | null;
  host_points_after: number | null;
  guest_points_before: number | null;
  guest_points_after: number | null;
  points_applied: boolean;
  voided_at?: string | null;
  void_reason?: string | null;
  host_points_delta_reverted?: number | null;
  guest_points_delta_reverted?: number | null;
  presentation_until?: string | null;
  turn_deadline_at: string | null;
  created_at: string;
  updated_at: string;
  finished_at: string | null;
  host_profile?: ProfileItem;
  guest_profile?: ProfileItem;
}

export interface DeckGameTurnRecord {
  id: string;
  game_id: string;
  turn_number: number;
  setter_id: string;
  copier_id: string;
  trick_id: number;
  setter_pct: number;
  setter_roll: number;
  setter_hit: boolean;
  copier_pct: number | null;
  copier_roll: number | null;
  copier_hit: boolean | null;
  copier_without_proof?: boolean;
  trick_effective_level?: number | null;
  letter_to_user_id: string | null;
  is_auto_pass?: boolean;
  created_at: string;
}

export interface DeckGameRatingRecord {
  user_id: string;
  points: number;
  games_played: number;
  wins: number;
  losses: number;
  updated_at: string;
  profile?: ProfileItem;
}

async function attachProfiles(games: DeckGameRecord[]): Promise<DeckGameRecord[]> {
  if (games.length === 0) return [];
  const ids = Array.from(new Set(games.flatMap((g) => [g.host_id, g.guest_id])));
  const { data, error } = await supabase
    .from('profiles')
    .select('id, username, display_name, stance, avatar_url, instagram_handle, is_profile_complete, beat_tiago')
    .in('id', ids);

  if (error) throw error;
  const map = new Map<string, ProfileItem>();
  for (const p of (data as ProfileItem[]) || []) {
    map.set(p.id, p);
  }
  return games.map((g) => ({
    ...g,
    host_profile: map.get(g.host_id),
    guest_profile: map.get(g.guest_id),
  }));
}

export async function listMyDeckGames(userId: string): Promise<DeckGameRecord[]> {
  const { data, error } = await supabase
    .from('deck_games')
    .select('*')
    .or(`host_id.eq.${userId},guest_id.eq.${userId}`)
    .order('updated_at', { ascending: false })
    .limit(50);

  if (error) throw error;
  return attachProfiles((data as DeckGameRecord[]) || []);
}

export async function fetchDeckGameById(gameId: string): Promise<DeckGameRecord | null> {
  const { data, error } = await supabase
    .from('deck_games')
    .select('*')
    .eq('id', gameId)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;
  const [withProfile] = await attachProfiles([data as DeckGameRecord]);
  return withProfile;
}

export async function fetchDeckGameTurns(
  gameId: string
): Promise<DeckGameTurnRecord[]> {
  const { data, error } = await supabase
    .from('deck_game_turns')
    .select('*')
    .eq('game_id', gameId)
    .order('turn_number', { ascending: true });

  if (error) throw error;
  return (data as DeckGameTurnRecord[]) || [];
}

export async function fetchDeckGameLeaderboard(): Promise<DeckGameRatingRecord[]> {
  const { data, error } = await supabase
    .from('deck_game_ratings')
    .select('*')
    .order('points', { ascending: false })
    .limit(100);

  if (error) throw error;
  const rows = (data as DeckGameRatingRecord[]) || [];
  if (rows.length === 0) return [];

  const ids = rows.map((r) => r.user_id);
  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, username, display_name, stance, avatar_url, instagram_handle, is_profile_complete, beat_tiago')
    .in('id', ids);

  const map = new Map<string, ProfileItem>();
  for (const p of (profiles as ProfileItem[]) || []) {
    if (p.is_profile_complete) {
      map.set(p.id, p);
    }
  }
  return rows
    .filter((r) => map.has(r.user_id))
    .map((r) => ({ ...r, profile: map.get(r.user_id) }));
}

export async function fetchFriendsApprovedTrickCounts(
  friendIds: string[]
): Promise<Map<string, number>> {
  const map = new Map<string, number>();
  if (friendIds.length === 0) return map;
  const { data, error } = await supabase.rpc('get_friends_approved_trick_counts', {
    p_friend_ids: friendIds,
  });
  if (error || !data) return map;
  for (const row of data as Array<{ user_id: string; approved_count: number }>) {
    map.set(row.user_id, row.approved_count);
  }
  return map;
}

export interface DeckGameMessageRecord {
  id: string;
  game_id: string;
  sender_id: string;
  body: string;
  created_at: string;
}

export async function fetchDeckGameMessages(
  gameId: string
): Promise<DeckGameMessageRecord[]> {
  const { data, error } = await supabase
    .from('deck_game_messages')
    .select('*')
    .eq('game_id', gameId)
    .order('created_at', { ascending: true })
    .limit(200);
  if (error) throw error;
  return (data as DeckGameMessageRecord[]) || [];
}

export async function sendDeckGameMessage(
  gameId: string,
  senderId: string,
  body: string
): Promise<DeckGameMessageRecord> {
  const clean = body.trim();
  if (!clean) throw new Error('EMPTY_MESSAGE');
  const { data, error } = await supabase
    .from('deck_game_messages')
    .insert({ game_id: gameId, sender_id: senderId, body: clean.slice(0, 500) })
    .select()
    .single();
  if (error) throw error;
  return data as DeckGameMessageRecord;
}

export async function finishDeckGamePresentation(gameId: string): Promise<void> {
  await supabase.rpc('finish_deck_game_presentation', { p_game_id: gameId });
}

export async function createDeckGameInvite(guestId: string): Promise<DeckGameRecord> {
  const { data, error } = await supabase.rpc('create_deck_game_invite', {
    p_guest_id: guestId,
  });
  if (error) throw error;
  const [withProfile] = await attachProfiles([data as DeckGameRecord]);
  return withProfile;
}

export async function respondDeckGameInvite(
  gameId: string,
  accept: boolean
): Promise<DeckGameRecord> {
  const { data, error } = await supabase.rpc('respond_deck_game_invite', {
    p_game_id: gameId,
    p_accept: accept,
  });
  if (error) throw error;
  const [withProfile] = await attachProfiles([data as DeckGameRecord]);
  return withProfile;
}

export async function cancelDeckGameInvite(gameId: string): Promise<DeckGameRecord> {
  const { data, error } = await supabase.rpc('cancel_deck_game_invite', {
    p_game_id: gameId,
  });
  if (error) throw error;
  const [withProfile] = await attachProfiles([data as DeckGameRecord]);
  return withProfile;
}

export async function playDeckGameRps(
  gameId: string,
  choice: RpsChoice
): Promise<DeckGameRecord> {
  const { data, error } = await supabase.rpc('play_deck_game_rps', {
    p_game_id: gameId,
    p_choice: choice,
  });
  if (error) throw error;
  const [withProfile] = await attachProfiles([data as DeckGameRecord]);
  return withProfile;
}

export async function pullDeckGameTrick(
  gameId: string,
  trickId: number
): Promise<DeckGameRecord> {
  const { data, error } = await supabase.rpc('deck_game_pull_trick', {
    p_game_id: gameId,
    p_trick_id: trickId,
  });
  if (error) throw error;
  const [withProfile] = await attachProfiles([data as DeckGameRecord]);
  return withProfile;
}

export async function copyDeckGameTrick(gameId: string): Promise<DeckGameRecord> {
  const { data, error } = await supabase.rpc('deck_game_copy_trick', {
    p_game_id: gameId,
  });
  if (error) throw error;
  const [withProfile] = await attachProfiles([data as DeckGameRecord]);
  return withProfile;
}

export async function forfeitDeckGame(gameId: string): Promise<DeckGameRecord> {
  const { data, error } = await supabase.rpc('deck_game_forfeit', {
    p_game_id: gameId,
  });
  if (error) throw error;
  const [withProfile] = await attachProfiles([data as DeckGameRecord]);
  return withProfile;
}

export async function claimDeckGameTimeout(gameId: string): Promise<DeckGameRecord> {
  const { data, error } = await supabase.rpc('deck_game_claim_timeout', {
    p_game_id: gameId,
  });
  if (error) throw error;
  const [withProfile] = await attachProfiles([data as DeckGameRecord]);
  return withProfile;
}
