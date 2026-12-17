import { supabase } from './supabase';
import { getMyProfile, normalizeSearchTerm, upsertMyProfile } from './social';

export async function getCurrentUser() {
  const { data: { user } } = await supabase.auth.getUser();
  return user;
}

export async function signInWithEmail(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;

  if (data.user) {
    const metaUsername = data.user.user_metadata?.username;
    if (typeof metaUsername === 'string' && normalizeSearchTerm(metaUsername).length >= 3) {
      const existing = await getMyProfile(data.user.id);
      if (!existing?.username) {
        await upsertMyProfile(data.user.id, metaUsername);
      }
    }
  }

  return data;
}

export async function signUpWithEmail(email: string, password: string, username?: string) {
  const cleanUsername = username ? normalizeSearchTerm(username) : '';
  if (username !== undefined) {
    if (cleanUsername.length < 3) {
      throw new Error('O @username precisa ter pelo menos 3 caracteres.');
    }
    if (!/^[a-z0-9._-]+$/.test(cleanUsername)) {
      throw new Error('Use apenas letras minúsculas, números, ponto, _ ou - no @username.');
    }
  }

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: cleanUsername ? { data: { username: cleanUsername } } : undefined,
  });
  if (error) throw error;

  // When email confirmation is off, session is active immediately -> upsert profile now
  if (data.user && data.session && cleanUsername) {
    await upsertMyProfile(data.user.id, cleanUsername);
  }

  return data;
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}
