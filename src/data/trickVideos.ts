import { supabase } from '../supabase';
import type { TrickItem, TrickLevel } from './tricks';

export type VideoPlatform = 'instagram' | 'youtube' | 'tiktok' | 'other';
export type VideoType = 'proof' | 'consistency';
export type VideoStatus =
  | 'pending'
  | 'approved'
  | 'auto_approved'
  | 'reported'
  | 'suspended'
  | 'removed'
  | 'rejected';

export const COUNTING_VIDEO_STATUSES: VideoStatus[] = [
  'approved',
  'auto_approved',
  'reported',
];

export function isVideoCounting(status?: VideoStatus | null): boolean {
  return (
    status === 'approved' ||
    status === 'auto_approved' ||
    status === 'reported'
  );
}

export interface VideoAuthorProfile {
  id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
  instagram_handle?: string | null;
  is_profile_complete?: boolean;
  beat_tiago?: boolean;
}

export type VideoReportReasonCode =
  | 'wrong_trick'
  | 'not_their_video'
  | 'edited_video'
  | 'other';

export interface VideoReportItem {
  id: string;
  video_id: string;
  reporter_id: string;
  reason_code: string | null;
  reason: string;
  details: string | null;
  created_at: string;
  reporter?: VideoAuthorProfile;
}

export interface TrickVideoWithReports extends TrickVideoItem {
  reports: VideoReportItem[];
}

export interface AdminModerationQueueData {
  reported: TrickVideoWithReports[];
  pendingConsistency: TrickVideoItem[];
  otherPending: TrickVideoItem[];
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
  video_type: VideoType;
  status: VideoStatus;
  consistency_hits: number | null;
  rejection_reason: string | null;
  start_seconds: number | null;
  end_seconds: number | null;
  created_at: string;
  updated_at: string;
  author?: VideoAuthorProfile;
  likes_count: number;
  liked_by_me: boolean;
  comments: TrickVideoComment[];
  is_unseen?: boolean;
}

export interface UserProofVideo {
  id: string;
  trick_id: number;
  video_url: string;
  platform: VideoPlatform;
  video_type: VideoType;
  status: VideoStatus;
  consistency_hits: number | null;
  rejection_reason: string | null;
  start_seconds: number | null;
  end_seconds: number | null;
  created_at: string;
  updated_at: string;
}

export interface VideoEmbedInfo {
  embedUrl: string | null;
  thumbnailUrl: string | null;
  hostname: string;
  videoId?: string | null;
  isVertical?: boolean;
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

  const platform = detectVideoPlatform(parsed.hostname);
  if (platform === 'instagram' && parsed.pathname.toLowerCase().includes('/stories/')) {
    throw new Error('INSTAGRAM_STORY_NOT_ALLOWED');
  }

  return {
    url: parsed.toString(),
    platform,
  };
}

export function isOpaqueShareUrl(rawUrl: string, platform: VideoPlatform): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (platform === 'instagram') {
      return !/^\/(?:share\/)?(p|reel|reels|tv)\/([A-Za-z0-9_-]+)/.test(parsed.pathname);
    }
    if (platform === 'tiktok') {
      return !/\/video\/(\d+)/.test(parsed.pathname);
    }
    return false;
  } catch {
    return false;
  }
}

export interface ResolvedShareVideo {
  resolvedUrl: string;
  platform: VideoPlatform;
  embedId: string;
}

const resolvedShareCache = new Map<string, ResolvedShareVideo | null>();

export async function resolveShareVideoUrl(
  rawUrl: string
): Promise<ResolvedShareVideo | null> {
  if (resolvedShareCache.has(rawUrl)) {
    return resolvedShareCache.get(rawUrl) ?? null;
  }
  try {
    const { data, error } = await supabase.functions.invoke('resolve-video-url', {
      body: { url: rawUrl },
    });
    if (
      !error &&
      data &&
      (data as { ok?: boolean }).ok &&
      (data as { embedId?: string }).embedId &&
      (data as { resolvedUrl?: string }).resolvedUrl
    ) {
      const result: ResolvedShareVideo = {
        resolvedUrl: (data as { resolvedUrl: string }).resolvedUrl,
        platform: (data as { platform: VideoPlatform }).platform,
        embedId: (data as { embedId: string }).embedId,
      };
      resolvedShareCache.set(rawUrl, result);
      return result;
    }
  } catch {
    // Fallback to original URL
  }
  resolvedShareCache.set(rawUrl, null);
  return null;
}

export function parseTimestampToSeconds(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (/^\d+$/.test(trimmed)) {
    const secs = Number(trimmed);
    return Number.isFinite(secs) && secs >= 0 ? secs : null;
  }

  const parts = trimmed.split(':');
  if (parts.length < 2 || parts.length > 3) {
    throw new Error('INVALID_TIMESTAMP');
  }
  if (!parts.every((p) => /^\d{1,3}$/.test(p))) {
    throw new Error('INVALID_TIMESTAMP');
  }
  const nums = parts.map(Number);
  if (parts.length === 2) {
    const [m, s] = nums;
    if (s >= 60) throw new Error('INVALID_TIMESTAMP');
    return m * 60 + s;
  }
  const [h, m, s] = nums;
  if (m >= 60 || s >= 60) throw new Error('INVALID_TIMESTAMP');
  return h * 3600 + m * 60 + s;
}

export function formatSecondsToTimestamp(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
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
      let isVertical = false;
      if (parsed.hostname.toLowerCase() === 'youtu.be') {
        videoId = parsed.pathname.split('/').filter(Boolean)[0] || null;
      } else {
        const parts = parsed.pathname.split('/').filter(Boolean);
        if (parts[0] === 'shorts') {
          isVertical = true;
          videoId = parts[1] || null;
        } else if (parts[0] === 'embed' || parts[0] === 'live') {
          videoId = parts[1] || null;
        } else {
          videoId = parsed.searchParams.get('v');
        }
      }
      if (videoId && /^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
        return {
          embedUrl: `https://www.youtube.com/embed/${videoId}`,
          thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
          hostname,
          videoId,
          isVertical,
        };
      }
      return { embedUrl: null, thumbnailUrl: null, hostname, isVertical };
    }

    if (platform === 'tiktok') {
      const match = parsed.pathname.match(/\/video\/(\d+)/);
      if (match && match[1]) {
        return {
          embedUrl: `https://www.tiktok.com/embed/v2/${match[1]}`,
          thumbnailUrl: null,
          hostname,
          videoId: match[1],
          isVertical: true,
        };
      }
      return { embedUrl: null, thumbnailUrl: null, hostname, isVertical: true };
    }

    if (platform === 'instagram') {
      const directMatch = parsed.pathname.match(
        /^\/(?:share\/)?(p|reel|reels|tv)\/([A-Za-z0-9_-]+)/
      );
      if (directMatch && directMatch[1] && directMatch[2]) {
        const kind = directMatch[1] === 'p' ? 'p' : 'reel';
        return {
          embedUrl: `https://www.instagram.com/${kind}/${directMatch[2]}/embed`,
          thumbnailUrl: null,
          hostname,
          videoId: directMatch[2],
          isVertical: true,
        };
      }
      return { embedUrl: null, thumbnailUrl: null, hostname, isVertical: true };
    }

    return { embedUrl: null, thumbnailUrl: null, hostname };
  } catch {
    return { embedUrl: null, thumbnailUrl: null, hostname: 'link' };
  }
}

export async function fetchUserAllVideos(
  userId: string
): Promise<UserProofVideo[]> {
  const { data, error } = await supabase
    .from('trick_videos')
    .select(
      'id, trick_id, video_url, platform, video_type, status, consistency_hits, rejection_reason, start_seconds, end_seconds, created_at, updated_at'
    )
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data as UserProofVideo[]) || [];
}

export async function fetchUserProofVideos(
  userId: string
): Promise<Map<number, UserProofVideo>> {
  const rows = await fetchUserAllVideos(userId);
  const map = new Map<number, UserProofVideo>();
  for (const row of rows) {
    if (isVideoCounting(row.status) && !map.has(row.trick_id)) {
      map.set(row.trick_id, row);
    }
  }
  return map;
}

export async function fetchUserTrickBestVideo(
  userId: string,
  trickId: number
): Promise<UserProofVideo | null> {
  const { data, error } = await supabase
    .from('trick_videos')
    .select(VIDEO_SELECT_COLS)
    .eq('user_id', userId)
    .eq('trick_id', trickId)
    .in('status', COUNTING_VIDEO_STATUSES)
    .order('created_at', { ascending: false });

  if (error || !data || data.length === 0) return null;
  const rows = data as UserProofVideo[];
  const proof = rows.find((r) => r.video_type === 'proof');
  return proof ?? rows[0];
}

type RawTrickVideoRow = {
  id: string;
  user_id: string;
  trick_id: number;
  video_url: string;
  platform: VideoPlatform;
  video_type: VideoType;
  status: VideoStatus;
  consistency_hits: number | null;
  rejection_reason: string | null;
  start_seconds: number | null;
  end_seconds: number | null;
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
      .select('id, username, display_name, avatar_url, instagram_handle, is_profile_complete, beat_tiago')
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
    .select(
      'id, user_id, trick_id, video_url, platform, video_type, status, consistency_hits, rejection_reason, start_seconds, end_seconds, created_at, updated_at'
    )
    .eq('trick_id', trickId)
    .in('status', COUNTING_VIDEO_STATUSES)
    .order('created_at', { ascending: false });

  if (videosError) throw videosError;
  return enrichTrickVideos((videosRaw as RawTrickVideoRow[]) || [], currentUserId);
}

export type FeedMode = 'all' | 'friends';

export interface FeedCursor {
  bucket: number;
  sortTs: string;
  id: string;
}

export async function markTrickVideosViewed(videoIds: string[]): Promise<void> {
  if (!videoIds || videoIds.length === 0) return;
  try {
    await supabase.rpc('mark_trick_videos_viewed', {
      p_video_ids: Array.from(new Set(videoIds)),
    });
  } catch {
    // Non-blocking: falha de marcação nunca trava o feed
  }
}

export async function fetchFeedVideos(params: {
  mode: FeedMode;
  userId?: string | null;
  friendIds?: string[];
  limit?: number;
  offset?: number;
  snapshotAt?: string;
  cursor?: FeedCursor | null;
}): Promise<{ items: TrickVideoItem[]; hasMore: boolean; nextCursor: FeedCursor | null }> {
  const limit = params.limit ?? 20;
  const offset = params.offset ?? 0;

  if (params.userId) {
    const { data, error } = await supabase.rpc('get_feed_videos_for_user', {
      p_mode: params.mode,
      p_friend_ids: params.friendIds || [],
      p_snapshot_at: params.snapshotAt || new Date().toISOString(),
      p_limit: limit + 1,
      p_cursor_bucket: params.cursor ? params.cursor.bucket : null,
      p_cursor_sort_ts: params.cursor ? params.cursor.sortTs : null,
      p_cursor_id: params.cursor ? params.cursor.id : null,
    });

    if (error) throw error;

    const rows =
      (data as Array<
        RawTrickVideoRow & {
          is_unseen: boolean;
          sort_bucket: number;
          sort_ts: string;
        }
      >) || [];

    const hasMore = rows.length > limit;
    const pageRows = hasMore ? rows.slice(0, limit) : rows;
    const enriched = await enrichTrickVideos(pageRows, params.userId);
    const unseenMap = new Map<string, boolean>(pageRows.map((r) => [r.id, r.is_unseen]));
    const items = enriched.map((item) => ({
      ...item,
      is_unseen: unseenMap.get(item.id) ?? false,
    }));

    const last = pageRows.length > 0 ? pageRows[pageRows.length - 1] : null;
    const nextCursor: FeedCursor | null = last
      ? { bucket: last.sort_bucket, sortTs: last.sort_ts, id: last.id }
      : null;

    return { items, hasMore, nextCursor };
  }

  let query = supabase
    .from('trick_videos')
    .select(
      'id, user_id, trick_id, video_url, platform, video_type, status, consistency_hits, rejection_reason, start_seconds, end_seconds, created_at, updated_at'
    )
    .in('status', COUNTING_VIDEO_STATUSES);

  if (params.mode === 'friends') {
    return { items: [], hasMore: false, nextCursor: null };
  }

  const { data: videosRaw, error } = await query
    .order('created_at', { ascending: false })
    .range(offset, offset + limit);

  if (error) throw error;

  const rows = (videosRaw as RawTrickVideoRow[]) || [];
  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;
  const items = await enrichTrickVideos(pageRows, params.userId);

  return { items, hasMore, nextCursor: null };
}

const VIDEO_SELECT_COLS =
  'id, trick_id, video_url, platform, video_type, status, consistency_hits, rejection_reason, start_seconds, end_seconds, created_at, updated_at';

export async function submitTrickVideo(params: {
  trick: TrickItem;
  effectiveLevel: TrickLevel;
  rawUrl: string;
  videoType: VideoType;
  startSeconds?: number | null;
  endSeconds?: number | null;
  skipNotification?: boolean;
}): Promise<UserProofVideo> {
  const parsed = validateAndParseVideoUrl(params.rawUrl);
  let url = parsed.url;
  let platform = parsed.platform;

  const startSec = params.startSeconds ?? null;
  const endSec = params.endSeconds ?? null;
  if (startSec !== null && endSec !== null && endSec <= startSec) {
    throw new Error('INVALID_TIME_RANGE');
  }

  if (isOpaqueShareUrl(url, platform)) {
    const resolved = await resolveShareVideoUrl(url);
    if (resolved) {
      url = resolved.resolvedUrl;
      platform = resolved.platform;
    }
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('AUTH_REQUIRED');

  let existingId: string | null = null;
  if (params.videoType === 'proof') {
    const { data: existing } = await supabase
      .from('trick_videos')
      .select('id')
      .eq('user_id', user.id)
      .eq('trick_id', params.trick.id)
      .eq('video_type', 'proof')
      .maybeSingle();
    existingId = (existing as { id: string } | null)?.id ?? null;
  } else {
    const { data: existing } = await supabase
      .from('trick_videos')
      .select('id')
      .eq('user_id', user.id)
      .eq('trick_id', params.trick.id)
      .eq('video_type', 'consistency')
      .eq('status', 'pending')
      .maybeSingle();
    existingId = (existing as { id: string } | null)?.id ?? null;
  }

  let saved: UserProofVideo;
  if (existingId) {
    const { data, error } = await supabase
      .from('trick_videos')
      .update({
        video_url: url,
        platform,
        video_type: params.videoType,
        start_seconds: startSec,
        end_seconds: endSec,
      })
      .eq('id', existingId)
      .select(VIDEO_SELECT_COLS)
      .single();
    if (error) throw error;
    saved = data as UserProofVideo;
  } else {
    const { data, error } = await supabase
      .from('trick_videos')
      .insert({
        user_id: user.id,
        trick_id: params.trick.id,
        video_url: url,
        platform,
        video_type: params.videoType,
        start_seconds: startSec,
        end_seconds: endSec,
      })
      .select(VIDEO_SELECT_COLS)
      .single();
    if (error) throw error;
    saved = data as UserProofVideo;
  }

  // Notifica o dono por e-mail apenas quando o vídeo entra na fila manual ('pending')
  if (!params.skipNotification && saved.status === 'pending') {
    try {
      await supabase.functions.invoke('notify-new-video', {
        body: {
          eventType: 'new_video',
          videoId: saved.id,
          trickId: params.trick.id,
          trickName: params.trick.name,
          trickStance: params.trick.stance,
          effectiveLevel: params.effectiveLevel,
          videoType: params.videoType,
          videoUrl: saved.video_url,
        },
      });
    } catch {
      // Vídeo já está salvo como pending no Supabase.
    }
  }

  return saved;
}

export async function deleteMyTrickVideo(
  trickId: number,
  videoType: VideoType = 'proof'
): Promise<void> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('AUTH_REQUIRED');

  const { error } = await supabase
    .from('trick_videos')
    .delete()
    .eq('user_id', user.id)
    .eq('trick_id', trickId)
    .eq('video_type', videoType);

  if (error) throw error;
}

export async function fetchIsAdmin(userId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('profiles')
    .select('is_admin')
    .eq('id', userId)
    .maybeSingle();
  if (error || !data) return false;
  return Boolean((data as { is_admin?: boolean }).is_admin);
}

export async function fetchPendingValidationCount(): Promise<number> {
  const { count, error } = await supabase
    .from('trick_videos')
    .select('id', { count: 'exact', head: true })
    .in('status', ['pending', 'reported', 'suspended']);
  if (error) return 0;
  return count ?? 0;
}

export async function fetchAdminModerationQueue(): Promise<AdminModerationQueueData> {
  const { data, error } = await supabase
    .from('trick_videos')
    .select(
      'id, user_id, trick_id, video_url, platform, video_type, status, consistency_hits, rejection_reason, start_seconds, end_seconds, created_at, updated_at'
    )
    .in('status', ['pending', 'reported', 'suspended'])
    .order('created_at', { ascending: true });

  if (error) throw error;
  const enriched = await enrichTrickVideos((data as RawTrickVideoRow[]) || [], null);

  const reportedRaw = enriched.filter(
    (v) => v.status === 'suspended' || v.status === 'reported'
  );
  // Suspensos primeiro no topo, depois denunciados
  reportedRaw.sort((a, b) => {
    if (a.status === 'suspended' && b.status !== 'suspended') return -1;
    if (a.status !== 'suspended' && b.status === 'suspended') return 1;
    return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
  });

  const reportsByVideo = new Map<string, VideoReportItem[]>();
  if (reportedRaw.length > 0) {
    const reportedIds = reportedRaw.map((v) => v.id);
    const { data: repData } = await supabase
      .from('video_content_reports')
      .select('id, video_id, reporter_id, reason_code, reason, details, created_at')
      .eq('target_type', 'video')
      .in('video_id', reportedIds)
      .is('resolved_at', null)
      .order('created_at', { ascending: true });

    const repList = (repData as VideoReportItem[]) || [];
    const reporterIds = Array.from(new Set(repList.map((r) => r.reporter_id)));
    const repProfileMap = new Map<string, VideoAuthorProfile>();
    if (reporterIds.length > 0) {
      const { data: repProfiles } = await supabase
        .from('profiles')
        .select('id, username, display_name, avatar_url, instagram_handle, is_profile_complete')
        .in('id', reporterIds);
      for (const p of (repProfiles as VideoAuthorProfile[]) || []) {
        repProfileMap.set(p.id, p);
      }
    }
    for (const r of repList) {
      const arr = reportsByVideo.get(r.video_id) ?? [];
      arr.push({ ...r, reporter: repProfileMap.get(r.reporter_id) });
      reportsByVideo.set(r.video_id, arr);
    }
  }

  const reported: TrickVideoWithReports[] = reportedRaw.map((v) => ({
    ...v,
    reports: reportsByVideo.get(v.id) ?? [],
  }));

  const pendingConsistency = enriched.filter(
    (v) => v.status === 'pending' && v.video_type === 'consistency'
  );
  const otherPending = enriched.filter(
    (v) => v.status === 'pending' && v.video_type !== 'consistency'
  );

  return { reported, pendingConsistency, otherPending };
}

export async function fetchPendingValidationVideos(): Promise<TrickVideoItem[]> {
  const { data, error } = await supabase
    .from('trick_videos')
    .select(
      'id, user_id, trick_id, video_url, platform, video_type, status, consistency_hits, rejection_reason, start_seconds, end_seconds, created_at, updated_at'
    )
    .eq('status', 'pending')
    .order('created_at', { ascending: true });

  if (error) throw error;
  return enrichTrickVideos((data as RawTrickVideoRow[]) || [], null);
}

export async function resolveReportedVideo(params: {
  videoId: string;
  action: 'keep' | 'remove';
  reason?: string;
  isFraud?: boolean;
}): Promise<void> {
  const { error } = await supabase.rpc('resolve_reported_video', {
    p_video_id: params.videoId,
    p_action: params.action,
    p_reason: params.action === 'remove' ? params.reason?.trim() || null : null,
    p_is_fraud: params.isFraud ?? true,
  });
  if (error) throw error;
}

export async function reviewTrickVideo(params: {
  videoId: string;
  decision: 'approved' | 'rejected';
  hits?: number;
  reason?: string;
}): Promise<void> {
  const { error } = await supabase.rpc('review_trick_video', {
    p_video_id: params.videoId,
    p_decision: params.decision,
    p_hits: params.decision === 'approved' ? params.hits ?? null : null,
    p_reason: params.decision === 'rejected' ? params.reason?.trim() || null : null,
  });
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

export async function reportTrickVideo(params: {
  video: TrickVideoItem;
  trickName: string;
  trickStance: string;
  effectiveLevel: number;
  reasonCode: VideoReportReasonCode;
  reasonText: string;
  details?: string;
}): Promise<{ reportCount: number; autoSuspended: boolean }> {
  const cleanReason = params.reasonText.trim();
  if (!cleanReason) throw new Error('EMPTY_REPORT_REASON');

  const { data, error } = await supabase.rpc('report_trick_video', {
    p_video_id: params.video.id,
    p_reason_code: params.reasonCode,
    p_reason_text: cleanReason,
    p_details: params.details?.trim() || null,
  });

  if (error) {
    const msg = error.message || '';
    if (msg.includes('CANNOT_REPORT_OWN_VIDEO')) {
      throw new Error('CANNOT_REPORT_OWN_VIDEO');
    }
    if (msg.includes('uq_video_content_reports_user_video') || msg.includes('duplicate key')) {
      throw new Error('ALREADY_REPORTED_VIDEO');
    }
    if (msg.includes('DAILY_CONTENT_REPORT_LIMIT_REACHED')) {
      throw new Error('DAILY_CONTENT_REPORT_LIMIT_REACHED');
    }
    throw error;
  }

  const row = Array.isArray(data)
    ? (data[0] as { report_count: number; auto_suspended: boolean } | undefined)
    : (data as { report_count: number; auto_suspended: boolean } | null);

  const reportCount = row?.report_count ?? 1;
  const autoSuspended = Boolean(row?.auto_suspended);

  if (autoSuspended) {
    try {
      await supabase.functions.invoke('notify-new-video', {
        body: {
          eventType: 'video_suspended',
          videoId: params.video.id,
          trickId: params.video.trick_id,
          trickName: params.trickName,
          trickStance: params.trickStance,
          effectiveLevel: params.effectiveLevel,
          videoType: params.video.video_type,
          videoUrl: params.video.video_url,
          reportCount,
          ownerUsername: params.video.author?.username || params.video.author?.display_name || null,
        },
      });
    } catch {
      // Não bloqueia a resposta da denúncia caso o e-mail falhe
    }
  }

  return { reportCount, autoSuspended };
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
