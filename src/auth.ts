import { supabase } from './supabase';
import {
  getMyProfile,
  isValidSkaterStance,
  normalizeSearchTerm,
  updateMyStance,
  upsertMyProfile,
} from './social';

export async function getCurrentUser() {
  const { data: { user } } = await supabase.auth.getUser();
  return user;
}

export async function signInWithEmail(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;

  if (data.user) {
    const metaUsername = data.user.user_metadata?.username;
    const rawMetaStance = data.user.user_metadata?.stance;
    const validMetaStance =
      typeof rawMetaStance === 'string' && isValidSkaterStance(rawMetaStance.trim().toLowerCase())
        ? rawMetaStance.trim().toLowerCase()
        : undefined;

    const existing = await getMyProfile(data.user.id);
    if (!existing?.username && typeof metaUsername === 'string' && normalizeSearchTerm(metaUsername).length >= 3) {
      // Never overwrite an already saved stance
      const stanceToSave = existing?.stance ? undefined : validMetaStance;
      await upsertMyProfile(data.user.id, metaUsername, undefined, stanceToSave);
    } else if (existing?.username && !existing.stance && validMetaStance) {
      // Persist stance saved in metadata on first login when profile stance is empty
      await updateMyStance(data.user.id, validMetaStance);
    }
  }

  return data;
}

export async function signUpWithEmail(
  email: string,
  password: string,
  username?: string,
  stance?: string
) {
  const cleanUsername = username ? normalizeSearchTerm(username) : '';
  if (username !== undefined) {
    if (cleanUsername.length < 3) {
      throw new Error('O @username precisa ter pelo menos 3 caracteres.');
    }
    if (!/^[a-z0-9._-]+$/.test(cleanUsername)) {
      throw new Error('Use apenas letras minúsculas, números, ponto, _ ou - no @username.');
    }
  }

  let validStance: string | undefined;
  if (stance !== undefined && stance !== '') {
    const cleanStance = stance.trim().toLowerCase();
    if (!isValidSkaterStance(cleanStance)) {
      throw new Error('Base inválida. Escolha Regular ou Goofy.');
    }
    validStance = cleanStance;
  }

  const metadata: Record<string, string> = {};
  if (cleanUsername) metadata.username = cleanUsername;
  if (validStance) metadata.stance = validStance;

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: Object.keys(metadata).length > 0 ? { data: metadata } : undefined,
  });
  if (error) throw error;

  // When email confirmation is off, session is active immediately -> upsert profile now
  if (data.user && data.session && cleanUsername) {
    await upsertMyProfile(data.user.id, cleanUsername, undefined, validStance);
  }

  return data;
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}
