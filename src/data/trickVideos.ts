import { supabase } from '../supabase';

export type VideoPlatform = 'instagram' | 'youtube' | 'tiktok' | 'other';

export interface VideoAuthorProfile {
  id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
}

export interface TrickVideoComment {
  id: string;
  video_id: string;
  user_id: string;
  body: string;
  created_at: string;
  author?: VideoAuthorProfile;
}

export interface TrickVideoItem {
  id: string;
  user_id: string;
  trick_id: number;
  video_url: string;
  platform: VideoPlatform;
  created_at: string;
  updated_at: string;
  author?: VideoAuthorProfile;
  likes_count: number;
  liked_by_me: boolean;
  comments: TrickVideoComment[];
}

export interface UserProofVideo {
  id: string;
  trick_id: number;
  video_url: string;
  platform: VideoPlatform;
  created_at: string;
  updated_at: string;
}

export interface VideoEmbedInfo {
  embedUrl: string | null;
  thumbnailUrl: string | null;
  hostname: string;
}

export function detectVideoPlatform(hostname: string): VideoPlatform {
  const host = hostname.toLowerCase();
  if (
    host === 'youtube.com' ||
    host.endsWith('.youtube.com') ||
    host === 'youtu.be' ||
    host === 'youtube-nocookie.com' ||
    host.endsWith('.youtube-nocookie.com')
  ) {
    return 'youtube';
  }
  if (host === 'instagram.com' || host.endsWith('.instagram.com') || host === 'instagr.am') {
    return 'instagram';
  }
  if (host === 'tiktok.com' || host.endsWith('.tiktok.com')) {
    return 'tiktok';
  }
  return 'other';
}

export function validateAndParseVideoUrl(rawUrl: string): {
  url: string;
  platform: VideoPlatform;
} {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new Error('INVALID_URL');
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('INVALID_URL');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('INVALID_URL');
  }

  if (!parsed.hostname || !parsed.hostname.includes('.')) {
    throw new Error('INVALID_URL');
  }

  return {
    url: parsed.toString(),
    platform: detectVideoPlatform(parsed.hostname),
  };
}

export function getVideoEmbedInfo(
  rawUrl: string,
  platform: VideoPlatform
): VideoEmbedInfo {
  try {
    const parsed = new URL(rawUrl);
    const hostname = parsed.hostname.replace(/^www\./i, '');

    if (platform === 'youtube') {
      let videoId: string | null = null;
      if (parsed.hostname.toLowerCase() === 'youtu.be') {
        videoId = parsed.pathname.split('/').filter(Boolean)[0] || null;
      } else {
        const parts = parsed.pathname.split('/').filter(Boolean);
        if (parts[0] === 'shorts' || parts[0] === 'embed' || parts[0] === 'live') {
          videoId = parts[1] || null;
        } else {
          videoId = parsed.searchParams.get('v');
        }
      }
      if (videoId && /^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
        return {
          embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}`,
          thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
          hostname,
        };
      }
      return { embedUrl: null, thumbnailUrl: null, hostname };
    }

    if (platform === 'tiktok') {
      const match = parsed.pathname.match(/\/video\/(\d+)/);
      if (match && match[1]) {
        return {
          embedUrl: `https://www.tiktok.com/embed/v2/${match[1]}`,
          thumbnailUrl: null,
          hostname,
        };
      }
      return { embedUrl: null, thumbnailUrl: null, hostname };
    }

    if (platform === 'instagram') {
      const match = parsed.pathname.match(/^\/(p|reel|tv)\/([A-Za-z0-9_-]+)/);
      if (match && match[1] && match[2]) {
        return {
          embedUrl: `https://www.instagram.com/${match[1]}/${match[2]}/embed/`,
          thumbnailUrl: null,
          hostname,
        };
      }
      return { embedUrl: null, thumbnailUrl: null, hostname };
    }

    return { embedUrl: null, thumbnailUrl: null, hostname };
  } catch {
    return { embedUrl: null, thumbnailUrl: null, hostname: 'link' };
  }
}

export async function fetchUserProofVideos(
  userId: string
): Promise<Map<number, UserProofVideo>> {
  const { data, error } = await supabase
    .from('trick_videos')
    .select('id, trick_id, video_url, platform, created_at, updated_at')
    .eq('user_id', userId);

  if (error) throw error;

  const map = new Map<number, UserProofVideo>();
  for (const row of (data as UserProofVideo[]) || []) {
    map.set(row.trick_id, row);
  }
  return map;
}

type RawTrickVideoRow = {
  id: string;
  user_id: string;
  trick_id: number;
  video_url: string;
  platform: VideoPlatform;
  created_at: string;
  updated_at: string;
};

async function enrichTrickVideos(
  videos: RawTrickVideoRow[],
  currentUserId?: string | null
): Promise<TrickVideoItem[]> {
  if (videos.length === 0) return [];

  const videoIds = videos.map((v) => v.id);

  const [likesRes, commentsRes] = await Promise.all([
    supabase
      .from('trick_video_likes')
      .select('video_id, user_id')
      .in('video_id', videoIds),
    supabase
      .from('trick_video_comments')
      .select('id, video_id, user_id, body, created_at')
      .in('video_id', videoIds)
      .order('created_at', { ascending: true }),
  ]);

  const likes = (likesRes.data as Array<{ video_id: string; user_id: string }>) || [];
  const comments =
    (commentsRes.data as Array<{
      id: string;
      video_id: string;
      user_id: string;
      body: string;
      created_at: string;
    }>) || [];

  const userIds = Array.from(
    new Set([
      ...videos.map((v) => v.user_id),
      ...comments.map((c) => c.user_id),
    ])
  );

  const profileMap = new Map<string, VideoAuthorProfile>();
  if (userIds.length > 0) {
    const { data: profilesData } = await supabase
      .from('profiles')
      .select('id, username, display_name, avatar_url')
      .in('id', userIds);

    for (const p of (profilesData as VideoAuthorProfile[]) || []) {
      profileMap.set(p.id, p);
    }
  }

  const likesCountMap = new Map<string, number>();
  const likedByMeSet = new Set<string>();
  for (const like of likes) {
    likesCountMap.set(like.video_id, (likesCountMap.get(like.video_id) ?? 0) + 1);
    if (currentUserId && like.user_id === currentUserId) {
      likedByMeSet.add(like.video_id);
    }
  }

  const commentsByVideo = new Map<string, TrickVideoComment[]>();
  for (const c of comments) {
    const list = commentsByVideo.get(c.video_id) ?? [];
    list.push({
      ...c,
      author: profileMap.get(c.user_id),
    });
    commentsByVideo.set(c.video_id, list);
  }

  return videos.map((v) => ({
    ...v,
    author: profileMap.get(v.user_id),
    likes_count: likesCountMap.get(v.id) ?? 0,
    liked_by_me: likedByMeSet.has(v.id),
    comments: commentsByVideo.get(v.id) ?? [],
  }));
}

export async function fetchTrickVideos(
  trickId: number,
  currentUserId?: string | null
): Promise<TrickVideoItem[]> {
  const { data: videosRaw, error: videosError } = await supabase
    .from('trick_videos')
    .select('id, user_id, trick_id, video_url, platform, created_at, updated_at')
    .eq('trick_id', trickId)
    .order('created_at', { ascending: false });

  if (videosError) throw videosError;
  return enrichTrickVideos((videosRaw as RawTrickVideoRow[]) || [], currentUserId);
}

export type FeedMode = 'all' | 'friends';

export async function fetchFeedVideos(params: {
  mode: FeedMode;
  userId?: string | null;
  friendIds?: string[];
  limit?: number;
  offset?: number;
}): Promise<{ items: TrickVideoItem[]; hasMore: boolean }> {
  const limit = params.limit ?? 20;
  const offset = params.offset ?? 0;

  let query = supabase
    .from('trick_videos')
    .select('id, user_id, trick_id, video_url, platform, created_at, updated_at');

  if (params.mode === 'friends') {
    if (!params.userId) {
      return { items: [], hasMore: false };
    }
    const allowedIds = Array.from(new Set([params.userId, ...(params.friendIds || [])]));
    query = query.in('user_id', allowedIds);
  }

  const { data: videosRaw, error } = await query
    .order('created_at', { ascending: false })
    .range(offset, offset + limit);

  if (error) throw error;

  const rows = (videosRaw as RawTrickVideoRow[]) || [];
  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;
  const items = await enrichTrickVideos(pageRows, params.userId);

  return { items, hasMore };
}

export async function upsertMyTrickVideo(
  trickId: number,
  rawUrl: string
): Promise<UserProofVideo> {
  const { url, platform } = validateAndParseVideoUrl(rawUrl);

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('AUTH_REQUIRED');

  const { data, error } = await supabase
    .from('trick_videos')
    .upsert(
      {
        user_id: user.id,
        trick_id: trickId,
        video_url: url,
        platform,
      },
      { onConflict: 'user_id,trick_id' }
    )
    .select('id, trick_id, video_url, platform, created_at, updated_at')
    .single();

  if (error) throw error;
  return data as UserProofVideo;
}

export async function deleteMyTrickVideo(trickId: number): Promise<void> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('AUTH_REQUIRED');

  const { error } = await supabase
    .from('trick_videos')
    .delete()
    .eq('user_id', user.id)
    .eq('trick_id', trickId);

  if (error) throw error;
}

export async function toggleVideoLike(
  videoId: string,
  currentlyLiked: boolean
): Promise<void> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('AUTH_REQUIRED');

  if (currentlyLiked) {
    const { error } = await supabase
      .from('trick_video_likes')
      .delete()
      .eq('video_id', videoId)
      .eq('user_id', user.id);
    if (error) throw error;
  } else {
    const { error } = await supabase
      .from('trick_video_likes')
      .insert({ video_id: videoId, user_id: user.id });
    if (error) throw error;
  }
}

export async function addVideoComment(
  videoId: string,
  body: string
): Promise<TrickVideoComment> {
  const trimmed = body.trim();
  if (!trimmed) throw new Error('EMPTY_COMMENT');

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('AUTH_REQUIRED');

  const { data, error } = await supabase
    .from('trick_video_comments')
    .insert({
      video_id: videoId,
      user_id: user.id,
      body: trimmed,
    })
    .select('id, video_id, user_id, body, created_at')
    .single();

  if (error) {
    if ((error.message || '').includes('DAILY_COMMENT_LIMIT_REACHED')) {
      throw new Error('DAILY_COMMENT_LIMIT_REACHED');
    }
    throw error;
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, username, display_name, avatar_url')
    .eq('id', user.id)
    .maybeSingle();

  return {
    ...(data as Omit<TrickVideoComment, 'author'>),
    author: (profile as VideoAuthorProfile | null) ?? undefined,
  };
}

export async function deleteVideoComment(commentId: string): Promise<void> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('AUTH_REQUIRED');

  const { error } = await supabase
    .from('trick_video_comments')
    .delete()
    .eq('id', commentId)
    .eq('user_id', user.id);

  if (error) throw error;
}

export async function reportVideoContent(params: {
  targetType: 'video' | 'comment';
  videoId?: string;
  commentId?: string;
  reason: string;
}): Promise<void> {
  const trimmed = params.reason.trim();
  if (!trimmed) throw new Error('EMPTY_REPORT_REASON');

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('AUTH_REQUIRED');

  const { error } = await supabase.from('video_content_reports').insert({
    reporter_id: user.id,
    target_type: params.targetType,
    video_id: params.videoId ?? null,
    comment_id: params.commentId ?? null,
    reason: trimmed,
  });

  if (error) {
    if ((error.message || '').includes('DAILY_CONTENT_REPORT_LIMIT_REACHED')) {
      throw new Error('DAILY_CONTENT_REPORT_LIMIT_REACHED');
    }
    throw error;
  }
}
