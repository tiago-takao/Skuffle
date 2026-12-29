import { supabase } from '../supabase';
import type { ProfileItem } from '../social';
import type { DeckGameRecord } from './deckGame';

export type DeckMatchReportReason = 'wrong_trick' | 'wrong_person' | 'other';
export type DeckMatchReportStatus = 'pending' | 'voided' | 'dismissed';

export interface DeckMatchReportRecord {
  id: string;
  game_id: string;
  turn_id: string;
  trick_id: number;
  video_id: string | null;
  video_url: string;
  video_platform: 'youtube' | 'instagram' | 'tiktok' | 'other';
  video_start_seconds: number | null;
  video_end_seconds: number | null;
  reported_user_id: string;
  reporter_id: string;
  reason_code: DeckMatchReportReason;
  details: string | null;
  status: DeckMatchReportStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface AdminDeckMatchReportItem extends DeckMatchReportRecord {
  turn_number: number | null;
  game: {
    id: string;
    host_id: string;
    guest_id: string;
    host_letters: number;
    guest_letters: number;
    winner_id: string | null;
    host_points_before: number | null;
    host_points_after: number | null;
    guest_points_before: number | null;
    guest_points_after: number | null;
    status: string;
    finished_at: string | null;
  } | null;
  host_profile?: ProfileItem;
  guest_profile?: ProfileItem;
  reporter_profile?: ProfileItem;
}

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export function canReportMatchWithinWindow(game: DeckGameRecord): boolean {
  if (game.status === 'active') return true;
  if (game.status !== 'finished') return false;
  if (!game.finished_at) return false;
  const finishedMs = new Date(game.finished_at).getTime();
  if (!Number.isFinite(finishedMs)) return false;
  return Date.now() - finishedMs <= SEVEN_DAYS_MS;
}

export async function submitDeckMatchReport(params: {
  gameId: string;
  turnId: string;
  turnNumber: number;
  trickId: number;
  trickName: string;
  trickStance: string;
  reportedUserId: string;
  reportedUsername?: string | null;
  reporterUsername?: string | null;
  reasonCode: DeckMatchReportReason;
  reasonLabel: string;
  details?: string;
  videoId?: string | null;
}): Promise<{ id: string; alreadyReported: boolean; status: DeckMatchReportStatus }> {
  const { data, error } = await supabase.rpc('report_deck_match_video', {
    p_game_id: params.gameId,
    p_turn_id: params.turnId,
    p_reported_user_id: params.reportedUserId,
    p_reason_code: params.reasonCode,
    p_details: params.details?.trim() || null,
    p_video_id: params.videoId ?? null,
  });

  if (error) throw error;

  const res = data as {
    id: string;
    already_reported: boolean;
    status: DeckMatchReportStatus;
    video_url?: string;
  };

  if (!res.already_reported) {
    supabase.functions
      .invoke('notify-new-video', {
        body: {
          eventType: 'deck_match_report',
          videoId: params.videoId || res.id,
          trickId: params.trickId,
          trickName: params.trickName,
          trickStance: params.trickStance,
          effectiveLevel: 1,
          videoType: 'proof',
          videoUrl: res.video_url || '',
          ownerUsername: params.reportedUsername ?? null,
          reporterUsername: params.reporterUsername ?? null,
          reasonLabel: params.reasonLabel,
          details: params.details?.trim() || null,
          turnNumber: params.turnNumber,
          gameId: params.gameId,
        },
      })
      .catch(() => {});
  }

  return {
    id: res.id,
    alreadyReported: Boolean(res.already_reported),
    status: res.status,
  };
}

export async function fetchMyDeckMatchReports(
  userId: string
): Promise<DeckMatchReportRecord[]> {
  const { data, error } = await supabase
    .from('deck_match_reports')
    .select('*')
    .eq('reporter_id', userId)
    .order('created_at', { ascending: false })
    .limit(100);

  if (error) return [];
  return (data as DeckMatchReportRecord[]) || [];
}

export async function fetchAdminDeckMatchReports(): Promise<AdminDeckMatchReportItem[]> {
  const { data, error } = await supabase
    .from('deck_match_reports')
    .select('*')
    .eq('status', 'pending')
    .order('created_at', { ascending: true })
    .limit(50);

  if (error) throw error;
  const rows = (data as DeckMatchReportRecord[]) || [];
  if (rows.length === 0) return [];

  const gameIds = Array.from(new Set(rows.map((r) => r.game_id)));
  const turnIds = Array.from(new Set(rows.map((r) => r.turn_id)));

  const [{ data: gamesData }, { data: turnsData }] = await Promise.all([
    supabase
      .from('deck_games')
      .select(
        'id, host_id, guest_id, host_letters, guest_letters, winner_id, host_points_before, host_points_after, guest_points_before, guest_points_after, status, finished_at'
      )
      .in('id', gameIds),
    supabase.from('deck_game_turns').select('id, turn_number').in('id', turnIds),
  ]);

  const gameMap = new Map<string, AdminDeckMatchReportItem['game']>();
  const profileIds = new Set<string>();
  for (const g of (gamesData as NonNullable<AdminDeckMatchReportItem['game']>[]) || []) {
    gameMap.set(g.id, g);
    profileIds.add(g.host_id);
    profileIds.add(g.guest_id);
  }
  for (const r of rows) {
    profileIds.add(r.reporter_id);
    profileIds.add(r.reported_user_id);
  }

  const turnMap = new Map<string, number>();
  for (const t of (turnsData as Array<{ id: string; turn_number: number }>) || []) {
    turnMap.set(t.id, t.turn_number);
  }

  const { data: profilesData } = await supabase
    .from('profiles')
    .select('id, username, display_name, stance, avatar_url, instagram_handle, is_profile_complete, beat_tiago')
    .in('id', Array.from(profileIds));

  const profileMap = new Map<string, ProfileItem>();
  for (const p of (profilesData as ProfileItem[]) || []) {
    profileMap.set(p.id, p);
  }

  return rows.map((r) => {
    const game = gameMap.get(r.game_id) ?? null;
    return {
      ...r,
      turn_number: turnMap.get(r.turn_id) ?? null,
      game,
      host_profile: game ? profileMap.get(game.host_id) : undefined,
      guest_profile: game ? profileMap.get(game.guest_id) : undefined,
      reporter_profile: profileMap.get(r.reporter_id),
    };
  });
}

export async function resolveDeckMatchReport(
  reportId: string,
  action: 'void' | 'dismiss'
): Promise<void> {
  const { error } = await supabase.rpc('resolve_deck_match_report', {
    p_report_id: reportId,
    p_action: action,
  });
  if (error) throw error;
}
