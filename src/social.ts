import { supabase } from './supabase';

export async function getFriends(userId: string) {
  const { data, error } = await supabase
    .from('friends')
    .select('*, profiles(*)')
    .eq('user_id', userId);
  if (error) throw error;
  return data || [];
}

export async function addFriend(userId: string, friendId: string) {
  const { data, error } = await supabase
    .from('friends')
    .insert({ user_id: userId, friend_id: friendId });
  if (error) throw error;
  return data;
}
