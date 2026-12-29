import { supabase } from '../supabase';
import {
  TOURNAMENT_GOAL_TARGET,
  WEEKLY_CONSISTENCY_MIN_TRICKS,
} from '../config/campaignConfig';
import type { DeckGameRecord } from './deckGame';

export interface TournamentGoalProgress {
  readyCount: number;
  target: number;
  updatedAt: string;
}

export interface TiagoChallengeProfile {
  id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
  instagram_handle: string | null;
  is_profile_complete: boolean;
  approved_count: number;
}

export interface WeeklyTricksRankRow {
  user_id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
  instagram_handle: string | null;
  is_profile_complete: boolean;
  beat_tiago: boolean;
  tricks_count: number;
}

export interface WeeklyConsistencyRankRow {
  user_id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
  instagram_handle: string | null;
  is_profile_complete: boolean;
  beat_tiago: boolean;
  tricks_count: number;
  avg_pct: number;
}

export async function fetchTournamentGoalProgress(): Promise<TournamentGoalProgress> {
  const { data, error } = await supabase.rpc('get_tournament_goal_progress');
  if (error) throw error;
  const row = Array.isArray(data)
    ? (data[0] as { ready_count: number; updated_at: string } | undefined)
    : (data as { ready_count: number; updated_at: string } | null);

  return {
    readyCount: row?.ready_count ?? 0,
    target: TOURNAMENT_GOAL_TARGET,
    updatedAt: row?.updated_at ?? new Date().toISOString(),
  };
}

export async function fetchTiagoChallengeProfile(): Promise<TiagoChallengeProfile | null> {
  const { data, error } = await supabase.rpc('get_tiago_challenge_profile');
  if (error) return null;
  const row = Array.isArray(data)
    ? (data[0] as TiagoChallengeProfile | undefined)
    : (data as TiagoChallengeProfile | null);
  return row ?? null;
}

export async function challengeTiagoDeckGame(): Promise<DeckGameRecord> {
  const { data, error } = await supabase.rpc('challenge_tiago_deck_game');
  if (error) throw error;
  return data as DeckGameRecord;
}

export async function fetchWeeklyTricksRanking(
  weekOffset: 0 | -1 = 0
): Promise<WeeklyTricksRankRow[]> {
  const { data, error } = await supabase.rpc('get_weekly_tricks_ranking', {
    p_week_offset: weekOffset,
    p_limit: 50,
  });
  if (error) throw error;
  return (data as WeeklyTricksRankRow[]) || [];
}

export async function fetchWeeklyConsistencyRanking(
  weekOffset: 0 | -1 = 0
): Promise<WeeklyConsistencyRankRow[]> {
  const { data, error } = await supabase.rpc('get_weekly_consistency_ranking', {
    p_week_offset: weekOffset,
    p_min_tricks: WEEKLY_CONSISTENCY_MIN_TRICKS,
    p_limit: 50,
  });
  if (error) throw error;
  return (data as WeeklyConsistencyRankRow[]) || [];
}
