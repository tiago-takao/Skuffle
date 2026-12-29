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
  instagram_handle?: string | null;
  other_social_url?: string | null;
  is_profile_complete?: boolean;
  beat_tiago?: boolean;
  fraud_removals_count?: number;
  auto_approve_revoked?: boolean;
}

const PROFILE_SELF_COLS =
  'id, username, display_name, stance, avatar_url, instagram_handle, other_social_url, is_profile_complete, beat_tiago, fraud_removals_count, auto_approve_revoked';
const PROFILE_PUBLIC_COLS =
  'id, username, display_name, stance, avatar_url, instagram_handle, other_social_url, is_profile_complete, beat_tiago';

export function buildInstagramUrl(handle?: string | null): string | null {
  const clean = (handle || '').trim().replace(/^@+/, '');
  if (!clean) return null;
  return `https://instagram.com/${encodeURIComponent(clean)}`;
}

export function normalizeInstagramHandle(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (
    /https?:\/\//i.test(trimmed) ||
    trimmed.toLowerCase().includes('instagram.com') ||
    trimmed.includes('/')
  ) {
    throw new Error('INSTAGRAM_URL_NOT_ALLOWED');
  }
  const clean = trimmed.replace(/^@+/, '').trim();
  if (!/^[a-zA-Z0-9._]{1,30}$/.test(clean)) {
    throw new Error('INVALID_INSTAGRAM_HANDLE');
  }
  return clean;
}

export function validateOptionalSocialUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error('INVALID_OTHER_SOCIAL_URL');
    }
    return parsed.toString();
  } catch {
    throw new Error('INVALID_OTHER_SOCIAL_URL');
  }
}

export async function resizeAvatarImage(file: File, maxSize = 256): Promise<Blob> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('AVATAR_READ_ERROR'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('AVATAR_IMAGE_ERROR'));
    el.src = dataUrl;
  });

  const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('AVATAR_CANVAS_ERROR');
  ctx.drawImage(img, 0, 0, width, height);

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error('AVATAR_ENCODE_ERROR'));
        else resolve(blob);
      },
      'image/jpeg',
      0.84
    );
  });
}

export async function uploadProfileAvatar(userId: string, file: File): Promise<string> {
  const resized = await resizeAvatarImage(file, 256);
  const path = `${userId}/avatar-${Date.now()}.jpg`;
  const { error: uploadError } = await supabase.storage
    .from('avatars')
    .upload(path, resized, {
      contentType: 'image/jpeg',
      upsert: true,
    });

  if (uploadError) throw uploadError;

  const { data } = supabase.storage.from('avatars').getPublicUrl(path);
  return data.publicUrl;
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
    .select(PROFILE_SELF_COLS)
    .eq('id', userId)
    .maybeSingle();

  if (error) throw error;
  return (data as ProfileItem | null) ?? null;
}

export async function updateMyIdentity(
  userId: string,
  params: {
    avatarUrl?: string | null;
    instagramHandle?: string | null;
    otherSocialUrl?: string | null;
  }
): Promise<ProfileItem> {
  const updates: Record<string, string | null> = {};
  if (params.avatarUrl !== undefined) {
    updates.avatar_url = params.avatarUrl ? params.avatarUrl.trim() : null;
  }
  if (params.instagramHandle !== undefined) {
    updates.instagram_handle = params.instagramHandle
      ? normalizeInstagramHandle(params.instagramHandle)
      : null;
  }
  if (params.otherSocialUrl !== undefined) {
    updates.other_social_url = params.otherSocialUrl
      ? validateOptionalSocialUrl(params.otherSocialUrl)
      : null;
  }

  const { data, error } = await supabase
    .from('profiles')
    .update(updates)
    .eq('id', userId)
    .select(PROFILE_SELF_COLS)
    .single();

  if (error) throw error;
  return data as ProfileItem;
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
    .select(PROFILE_SELF_COLS)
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
    .select(PROFILE_SELF_COLS)
    .single();

  if (error) throw error;
  return data as ProfileItem;
}

export async function searchProfiles(term: string, currentUserId: string): Promise<ProfileItem[]> {
  const clean = normalizeSearchTerm(term);
  if (!clean) return [];

  const { data, error } = await supabase
    .from('profiles')
    .select(PROFILE_PUBLIC_COLS)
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
    .select(PROFILE_PUBLIC_COLS)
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
