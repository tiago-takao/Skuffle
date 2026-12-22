import { supabase } from './supabase';

export type SkaterStance = 'regular' | 'goofy';

export const SKATER_STANCE_LABELS: Record<SkaterStance, string> = {
  regular: 'Regular',
  goofy: 'Goofy',
};

export function isValidSkaterStance(value: unknown): value is SkaterStance {
  return value === 'regular' || value === 'goofy';
}

export function formatSkaterStance(stance?: string | null): string | null {
  if (stance === 'regular') return 'Regular';
  if (stance === 'goofy') return 'Goofy';
  return null;
}

export interface ProfileItem {
  id: string;
  username: string | null;
  display_name: string | null;
  stance: string | null;
  avatar_url: string | null;
}

export type FriendshipStatus = 'pending' | 'accepted';

export interface FriendshipRecord {
  id: string;
  requester_id: string;
  addressee_id: string;
  status: FriendshipStatus;
  created_at?: string;
  profile?: ProfileItem;
}

export function normalizeSearchTerm(raw: string): string {
  return raw.trim().toLowerCase().replace(/^@+/, '').replace(/\s+/g, '');
}

export async function getMyProfile(userId: string): Promise<ProfileItem | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, username, display_name, stance, avatar_url')
    .eq('id', userId)
    .maybeSingle();

  if (error) throw error;
  return (data as ProfileItem | null) ?? null;
}

export async function upsertMyProfile(
  userId: string,
  rawUsername: string,
  displayName?: string,
  stance?: string
): Promise<ProfileItem> {
  const cleanUsername = normalizeSearchTerm(rawUsername);
  if (cleanUsername.length < 3) {
    throw new Error('O @username precisa ter pelo menos 3 caracteres.');
  }
  if (!/^[a-z0-9._-]+$/.test(cleanUsername)) {
    throw new Error('Use apenas letras minúsculas, números, ponto, _ ou - no @username.');
  }

  const payload: { id: string; username: string; display_name?: string; stance?: string } = {
    id: userId,
    username: cleanUsername,
  };
  const trimmedDisplay = displayName?.trim();
  if (trimmedDisplay) {
    payload.display_name = trimmedDisplay;
  }
  const trimmedStance = stance?.trim().toLowerCase();
  if (trimmedStance) {
    if (!isValidSkaterStance(trimmedStance)) {
      throw new Error('Base inválida. Escolha Regular ou Goofy.');
    }
    payload.stance = trimmedStance;
  }

  const { data, error } = await supabase
    .from('profiles')
    .upsert(payload, { onConflict: 'id' })
    .select('id, username, display_name, stance, avatar_url')
    .single();

  if (error) {
    const msg = String(error.message || '').toLowerCase();
    if (error.code === '23505' || msg.includes('duplicate key') || msg.includes('unique')) {
      throw new Error(`O @username "@${cleanUsername}" já está em uso. Escolha outro.`);
    }
    throw error;
  }
  return data as ProfileItem;
}

export async function updateMyStance(
  userId: string,
  rawStance: string
): Promise<ProfileItem> {
  const cleanStance = rawStance.trim().toLowerCase();
  if (!isValidSkaterStance(cleanStance)) {
    throw new Error('Base inválida. Escolha Regular ou Goofy.');
  }

  const { data, error } = await supabase
    .from('profiles')
    .update({ stance: cleanStance })
    .eq('id', userId)
    .select('id, username, display_name, stance, avatar_url')
    .single();

  if (error) throw error;
  return data as ProfileItem;
}

export async function searchProfiles(term: string, currentUserId: string): Promise<ProfileItem[]> {
  const clean = normalizeSearchTerm(term);
  if (!clean) return [];

  const { data, error } = await supabase
    .from('profiles')
    .select('id, username, display_name, stance, avatar_url')
    .ilike('username', `%${clean}%`)
    .neq('id', currentUserId)
    .limit(20);

  if (error) throw error;
  return (data as ProfileItem[]) || [];
}

export async function getFriendshipsData(userId: string): Promise<FriendshipRecord[]> {
  const { data: rows, error } = await supabase
    .from('friendships')
    .select('id, requester_id, addressee_id, status, created_at')
    .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`)
    .order('created_at', { ascending: false });

  if (error) throw error;
  const list = (rows as FriendshipRecord[]) || [];
  if (list.length === 0) return [];

  const otherIds = Array.from(
    new Set(
      list.map((r) => (r.requester_id === userId ? r.addressee_id : r.requester_id))
    )
  );

  const { data: profiles, error: profilesError } = await supabase
    .from('profiles')
    .select('id, username, display_name, stance, avatar_url')
    .in('id', otherIds);

  if (profilesError) throw profilesError;

  const profileMap = new Map<string, ProfileItem>();
  for (const p of (profiles as ProfileItem[]) || []) {
    profileMap.set(p.id, p);
  }

  return list.map((r) => {
    const otherId = r.requester_id === userId ? r.addressee_id : r.requester_id;
    return {
      ...r,
      profile: profileMap.get(otherId),
    };
  });
}

export async function sendFriendRequest(requesterId: string, addresseeId: string) {
  const { data, error } = await supabase
    .from('friendships')
    .insert({
      requester_id: requesterId,
      addressee_id: addresseeId,
      status: 'pending',
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function acceptFriendRequest(friendshipId: string) {
  const { data, error } = await supabase
    .from('friendships')
    .update({ status: 'accepted' })
    .eq('id', friendshipId)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function deleteFriendship(friendshipId: string) {
  const { error } = await supabase
    .from('friendships')
    .delete()
    .eq('id', friendshipId);

  if (error) throw error;
}
