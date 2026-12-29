import { supabase } from '../supabase';
import type { Language } from '../i18n';

export type InviteGameMode = 'online_gos' | 'deck_battle';
export type InviteStatus = 'pending' | 'accepted' | 'expired' | 'cancelled';

export interface GameInviteRow {
  id: string;
  token: string;
  mode: InviteGameMode;
  inviter_id: string;
  invitee_id: string | null;
  online_game_id: string | null;
  deck_game_id: string | null;
  status: InviteStatus;
  created_at: string;
  expires_at: string;
  accepted_at: string | null;
}

export interface GameInvitePublicView {
  id: string;
  token: string;
  mode: InviteGameMode;
  status: InviteStatus;
  created_at: string;
  expires_at: string;
  accepted_at: string | null;
  inviter_id: string;
  inviter_username: string | null;
  inviter_display_name: string | null;
  inviter_avatar_url: string | null;
  is_directed: boolean;
  is_inviter: boolean;
  is_for_me: boolean;
  online_game_id: string | null;
  deck_game_id: string | null;
}

const PENDING_INVITE_TOKEN_KEY = 'skuffle_pending_invite_token';

export function savePendingInviteToken(token: string): void {
  try {
    localStorage.setItem(PENDING_INVITE_TOKEN_KEY, token);
  } catch {
    // ignore
  }
}

export function getPendingInviteToken(): string | null {
  try {
    return localStorage.getItem(PENDING_INVITE_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function clearPendingInviteToken(): void {
  try {
    localStorage.removeItem(PENDING_INVITE_TOKEN_KEY);
  } catch {
    // ignore
  }
}

export function buildInviteUrl(token: string): string {
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://skuffle.com.br';
  return `${origin}/convite/${token}`;
}

export function buildInviteShareText(
  token: string,
  mode: InviteGameMode,
  lang: Language
): string {
  const url = buildInviteUrl(token);
  if (lang === 'pt') {
    if (mode === 'deck_battle') {
      return `Te desafiei pra uma Batalha de Deck no Skuffle! 🛹 Entra pelo link pra aceitar: ${url}`;
    }
    return `Te desafiei no Skuffle! 🛹 Entra pelo link pra aceitar: ${url}`;
  }
  if (mode === 'deck_battle') {
    return `I challenged you to a Deck Battle on Skuffle! 🛹 Open the link to accept: ${url}`;
  }
  return `I challenged you on Skuffle! 🛹 Open the link to accept: ${url}`;
}

export function canUseNativeShare(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
}

export async function shareInviteNative(
  token: string,
  mode: InviteGameMode,
  lang: Language
): Promise<'shared' | 'cancelled' | 'unsupported'> {
  if (!canUseNativeShare()) return 'unsupported';
  const url = buildInviteUrl(token);
  const text = buildInviteShareText(token, mode, lang);
  try {
    await navigator.share({
      title: 'Skuffle',
      text,
      url,
    });
    return 'shared';
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return 'cancelled';
    }
    return 'unsupported';
  }
}

export function buildWhatsAppShareUrl(
  token: string,
  mode: InviteGameMode,
  lang: Language
): string {
  const text = buildInviteShareText(token, mode, lang);
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export async function getOrCreateGameInvite(
  mode: InviteGameMode,
  gameId: string
): Promise<GameInviteRow> {
  const { data, error } = await supabase.rpc('get_or_create_game_invite', {
    p_mode: mode,
    p_game_id: gameId,
  });
  if (error) throw error;
  return data as GameInviteRow;
}

export async function fetchGameInviteByToken(
  token: string
): Promise<GameInvitePublicView | null> {
  const { data, error } = await supabase.rpc('get_game_invite_by_token', {
    p_token: token,
  });
  if (error) throw error;
  const rows = (data as GameInvitePublicView[]) || [];
  return rows[0] ?? null;
}

export async function acceptGameInvite(
  token: string
): Promise<{ mode: InviteGameMode; game_id: string }> {
  const { data, error } = await supabase.rpc('accept_game_invite_by_token', {
    p_token: token,
  });
  if (error) throw error;
  const rows = (data as Array<{ mode: InviteGameMode; game_id: string }>) || [];
  if (!rows[0]) throw new Error('INVITE_ACCEPT_FAILED');
  return rows[0];
}

export async function cancelGameInviteByToken(token: string): Promise<void> {
  const { error } = await supabase.rpc('cancel_game_invite', {
    p_token: token,
  });
  if (error) throw error;
}
