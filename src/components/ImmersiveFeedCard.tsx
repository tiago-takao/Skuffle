import React, { useEffect, useRef, useState } from 'react';
import {
  ExternalLink,
  Flag,
  Heart,
  MessageCircle,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { LEVEL_STYLES, type TrickItem } from '../data/tricks';
import { useCommunityLevels } from '../data/communityLevels';
import {
  getVideoEmbedInfo,
  isOpaqueShareUrl,
  resolveShareVideoUrl,
  toggleVideoLike,
  type TrickVideoItem,
  type VideoAuthorProfile,
  type VideoPlatform,
} from '../data/trickVideos';
import { useLanguage } from '../i18n';
import { SkaterIdentityBadge } from './SkaterIdentityBadge';

interface ImmersiveFeedCardProps {
  video: TrickVideoItem;
  trick?: TrickItem;
  userId: string | null;
  isActive: boolean;
  shouldMountPlayer: boolean;
  soundEnabled: boolean;
  saveData: boolean;
  onToggleSound: () => void;
  onOpenAuth: () => void;
  onVideoUpdated: (updated: TrickVideoItem) => void;
  onOpenTrickDetail: (trick: TrickItem) => void;
  onOpenUserDeck: (profile: VideoAuthorProfile) => void;
  onOpenComments: (video: TrickVideoItem) => void;
  onOpenReport: (video: TrickVideoItem) => void;
  onViewed?: (videoId: string) => void;
}

const VIEW_THRESHOLD_MS = 2000;

export const ImmersiveFeedCard: React.FC<ImmersiveFeedCardProps> = ({
  video,
  trick,
  userId,
  isActive,
  shouldMountPlayer,
  soundEnabled,
  saveData,
  onToggleSound,
  onOpenAuth,
  onVideoUpdated,
  onOpenTrickDetail,
  onOpenUserDeck,
  onOpenComments,
  onOpenReport,
  onViewed,
}) => {
  const { t, getLevelName } = useLanguage();
  const { getEffectiveLevel } = useCommunityLevels();
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const [resolvedUrl, setResolvedUrl] = useState(video.video_url);
  const [resolvedPlatform, setResolvedPlatform] = useState<VideoPlatform>(video.platform);
  const [pausedByTap, setPausedByTap] = useState(false);
  const [manualPlay, setManualPlay] = useState(false);
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [tapFeedback, setTapFeedback] = useState<'play' | 'pause' | 'heart' | null>(null);
  const lastTapRef = useRef<number>(0);
  const singleTapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wasActiveRef = useRef(false);

  useEffect(() => {
    setResolvedUrl(video.video_url);
    setResolvedPlatform(video.platform);
    const info = getVideoEmbedInfo(video.video_url, video.platform);
    if (!info.embedUrl && isOpaqueShareUrl(video.video_url, video.platform)) {
      let alive = true;
      resolveShareVideoUrl(video.video_url).then((res) => {
        if (!alive || !res) return;
        setResolvedUrl(res.resolvedUrl);
        setResolvedPlatform(res.platform);
      });
      return () => {
        alive = false;
      };
    }
  }, [video.video_url, video.platform]);

  const { embedUrl: baseEmbedUrl, thumbnailUrl, videoId } = getVideoEmbedInfo(
    resolvedUrl,
    resolvedPlatform
  );
  const platformLabel = t.proofVideos.platformLabels[resolvedPlatform];

  const sendYtCommand = (func: string, args: unknown[] = []) => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    try {
      win.postMessage(
        JSON.stringify({ event: 'command', func, args }),
        'https://www.youtube.com'
      );
    } catch {
      // ignore cross-origin postMessage errors
    }
  };

  // Visibility control: play/restart ONLY when active, pause + mute IMMEDIATELY on leave
  useEffect(() => {
    if (isActive && !wasActiveRef.current) {
      setPausedByTap(false);
      if (resolvedPlatform === 'youtube' && iframeLoaded) {
        sendYtCommand(soundEnabled ? 'unMute' : 'mute');
        sendYtCommand('seekTo', [video.start_seconds ?? 0, true]);
        if (!saveData) sendYtCommand('playVideo');
      }
    } else if (!isActive && wasActiveRef.current) {
      setManualPlay(false);
      setPausedByTap(false);
      if (resolvedPlatform === 'youtube') {
        sendYtCommand('mute');
        sendYtCommand('pauseVideo');
      }
    }
    wasActiveRef.current = isActive;
  }, [isActive, iframeLoaded, resolvedPlatform, saveData, soundEnabled, video.start_seconds]);

  // Sync mute state ONLY on active YouTube player; neighbors stay muted
  useEffect(() => {
    if (resolvedPlatform !== 'youtube' || !iframeLoaded) return;
    if (!isActive) {
      sendYtCommand('mute');
      sendYtCommand('pauseVideo');
      return;
    }
    sendYtCommand(soundEnabled ? 'unMute' : 'mute');
  }, [soundEnabled, isActive, iframeLoaded, resolvedPlatform]);

  // 2-second minimum active view threshold (excludes own videos; Instagram requires manualPlay)
  useEffect(() => {
    if (!isActive || !userId || !onViewed || video.user_id === userId) return;
    if (resolvedPlatform === 'instagram' && !manualPlay) return;

    const timer = setTimeout(() => {
      onViewed(video.id);
    }, VIEW_THRESHOLD_MS);

    return () => clearTimeout(timer);
  }, [isActive, userId, onViewed, video.id, video.user_id, resolvedPlatform, manualPlay]);

  const handleToggleLike = async (forceLikeOnly = false) => {
    if (!userId) {
      onOpenAuth();
      return;
    }
    if (forceLikeOnly && video.liked_by_me) return;
    const prevLiked = video.liked_by_me;
    const optimistic: TrickVideoItem = {
      ...video,
      liked_by_me: !prevLiked,
      likes_count: Math.max(0, video.likes_count + (prevLiked ? -1 : 1)),
    };
    onVideoUpdated(optimistic);
    try {
      await toggleVideoLike(video.id, prevLiked);
    } catch {
      onVideoUpdated(video);
    }
  };

  const showFeedback = (kind: 'play' | 'pause' | 'heart') => {
    setTapFeedback(kind);
    setTimeout(() => {
      setTapFeedback((cur) => (cur === kind ? null : cur));
    }, 650);
  };

  const handleSurfaceTap = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 260) {
      // Double tap -> like
      if (singleTapTimerRef.current) {
        clearTimeout(singleTapTimerRef.current);
        singleTapTimerRef.current = null;
      }
      lastTapRef.current = 0;
      showFeedback('heart');
      handleToggleLike(true);
      return;
    }

    lastTapRef.current = now;
    singleTapTimerRef.current = setTimeout(() => {
      singleTapTimerRef.current = null;
      if (resolvedPlatform === 'youtube') {
        setPausedByTap((prev) => {
          const nextPaused = !prev;
          sendYtCommand(nextPaused ? 'pauseVideo' : 'playVideo');
          showFeedback(nextPaused ? 'pause' : 'play');
          return nextPaused;
        });
      } else if (!manualPlay) {
        setManualPlay(true);
      }
    }, 260);
  };

  // Stable YouTube URL: ALWAYS mounts paused (autoplay=0) and muted (mute=1),
  // never reloads when isActive or soundEnabled changes.
  const buildYoutubeUrl = () => {
    if (!baseEmbedUrl) return null;
    const params = new URLSearchParams();
    params.set('enablejsapi', '1');
    params.set('autoplay', '0');
    params.set('mute', '1');
    params.set('controls', '0');
    params.set('loop', '1');
    if (videoId) params.set('playlist', videoId);
    params.set('playsinline', '1');
    params.set('modestbranding', '1');
    params.set('rel', '0');
    if (typeof video.start_seconds === 'number' && video.start_seconds >= 0) {
      params.set('start', String(video.start_seconds));
    }
    if (typeof video.end_seconds === 'number' && video.end_seconds > 0) {
      params.set('end', String(video.end_seconds));
    }
    return `${baseEmbedUrl}?${params.toString()}`;
  };

  const buildTikTokUrl = () => {
    if (!baseEmbedUrl) return null;
    const params = new URLSearchParams();
    params.set('autoplay', isActive && !saveData ? '1' : '0');
    params.set('muted', soundEnabled ? '0' : '1');
    return `${baseEmbedUrl}?${params.toString()}`;
  };

  const isInstagram = resolvedPlatform === 'instagram';
  const isTikTok = resolvedPlatform === 'tiktok';
  const isYoutube = resolvedPlatform === 'youtube';

  const canAutoplayNow =
    isActive && !saveData && (isYoutube || isTikTok);
  const showIframe =
    shouldMountPlayer &&
    Boolean(baseEmbedUrl) &&
    ((isYoutube && (!saveData || manualPlay)) ||
      (isTikTok && isActive && (!saveData || manualPlay)) ||
      (isInstagram && isActive && manualPlay));

  const iframeSrc = isYoutube
    ? buildYoutubeUrl()
    : isTikTok
      ? buildTikTokUrl()
      : baseEmbedUrl;

  const authorProfile: VideoAuthorProfile = video.author ?? {
    id: video.user_id,
    username: null,
    display_name: null,
    avatar_url: null,
    instagram_handle: null,
    is_profile_complete: false,
  };

  const effectiveLevel = trick ? getEffectiveLevel(trick) : null;
  const lvlStyle = effectiveLevel ? LEVEL_STYLES[effectiveLevel] : null;

  return (
    <div className="relative w-full h-full bg-black flex items-center justify-center overflow-hidden select-none">
      {/* 9:16 Video Stage */}
      <div className="relative w-full max-w-[440px] h-full max-h-full aspect-[9/16] bg-black overflow-hidden flex items-center justify-center">
        {showIframe && iframeSrc ? (
          isInstagram ? (
            <iframe
              src={iframeSrc}
              title={`${platformLabel} video`}
              scrolling="no"
              className="w-full border-0 block"
              style={{
                height: 'calc(100% + 124px)',
                marginTop: '-54px',
              }}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
          ) : (
            <iframe
              ref={iframeRef}
              src={iframeSrc}
              title={`${platformLabel} video`}
              scrolling="no"
              className="w-full h-full border-0 block pointer-events-none"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
              onLoad={() => {
                setIframeLoaded(true);
                if (isYoutube) {
                  if (isActive && !saveData && !pausedByTap) {
                    sendYtCommand(soundEnabled ? 'unMute' : 'mute');
                    sendYtCommand('seekTo', [video.start_seconds ?? 0, true]);
                    sendYtCommand('playVideo');
                  } else {
                    sendYtCommand('mute');
                    sendYtCommand('pauseVideo');
                  }
                }
              }}
            />
          )
        ) : (
          <button
            type="button"
            onClick={() => setManualPlay(true)}
            className="relative w-full h-full flex flex-col items-center justify-center bg-gradient-to-b from-neutral-900 via-black to-neutral-950 p-6 text-center gap-3"
          >
            {thumbnailUrl && (
              <img
                src={thumbnailUrl}
                alt={trick?.name || platformLabel}
                loading="lazy"
                className="absolute inset-0 w-full h-full object-cover opacity-55"
              />
            )}
            <div className="relative z-10 flex flex-col items-center gap-3">
              <span className="w-16 h-16 rounded-full bg-primary/90 text-black flex items-center justify-center shadow-xl">
                <Play className="w-7 h-7 fill-current ml-1" />
              </span>
              <span className="text-xs font-extrabold uppercase tracking-wider px-3 py-1 rounded-full bg-black/70 text-white border border-white/20">
                {platformLabel}
              </span>
              <span className="text-xs text-white/85 max-w-[240px] drop-shadow">
                {saveData
                  ? t.immersiveFeed.dataSaverHint
                  : isInstagram
                    ? t.immersiveFeed.instagramManualHint
                    : !canAutoplayNow
                      ? t.immersiveFeed.tapToPlay
                      : t.immersiveFeed.tapToPlay}
              </span>
            </div>
          </button>
        )}

        {/* Transparent Skuffle Gesture Layer (single tap = pause/play, double tap = like) */}
        {showIframe && !isInstagram && (
          <div
            onClick={handleSurfaceTap}
            className="absolute inset-0 z-10 cursor-pointer"
          />
        )}

        {/* Center Feedback Icon (Play / Pause / Heart) */}
        {tapFeedback && (
          <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
            <div className="w-16 h-16 rounded-full bg-black/65 backdrop-blur-sm flex items-center justify-center text-white animate-skuffle-letter-pop">
              {tapFeedback === 'heart' ? (
                <Heart className="w-9 h-9 text-miss fill-miss" />
              ) : tapFeedback === 'pause' ? (
                <Pause className="w-8 h-8" />
              ) : (
                <Play className="w-8 h-8 ml-0.5" />
              )}
            </div>
          </div>
        )}

        {/* Bottom gradient for readability */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-black/90 via-black/45 to-transparent z-20" />

        {/* Sound toggle button (top-right inside stage, below floating top bar) */}
        <button
          type="button"
          onClick={onToggleSound}
          aria-label={soundEnabled ? t.immersiveFeed.soundOn : t.immersiveFeed.soundOff}
          className="absolute top-16 right-3 z-30 w-9 h-9 rounded-full bg-black/60 border border-white/20 text-white flex items-center justify-center backdrop-blur-sm hover:border-primary"
        >
          {soundEnabled ? (
            <Volume2 className="w-4 h-4 text-primary" />
          ) : (
            <VolumeX className="w-4 h-4 text-white/80" />
          )}
        </button>

        {/* Bottom-left: Identity + Trick Info */}
        <div className="absolute left-3 right-16 bottom-4 z-30 flex flex-col gap-2">
          {video.is_unseen && (
            <span className="self-start text-[0.62rem] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-primary/90 text-black">
              {t.immersiveFeed.newBadge}
            </span>
          )}
          <SkaterIdentityBadge
            username={authorProfile.username}
            displayName={authorProfile.display_name}
            avatarUrl={authorProfile.avatar_url}
            instagramHandle={authorProfile.instagram_handle}
            isProfileComplete={authorProfile.is_profile_complete}
            beatTiago={authorProfile.beat_tiago}
            size="md"
            onClickUser={() => onOpenUserDeck(authorProfile)}
          />

          {trick && effectiveLevel && lvlStyle && (
            <button
              type="button"
              onClick={() => onOpenTrickDetail(trick)}
              className="self-start text-left bg-black/55 backdrop-blur-sm border border-white/15 rounded-xl px-3 py-1.5 hover:border-primary transition-all max-w-full"
            >
              <div className="text-sm font-extrabold text-white truncate">
                {trick.name}
              </div>
              <div className="text-[0.68rem] flex items-center gap-1.5">
                <span className={`font-bold ${lvlStyle.text}`}>
                  {effectiveLevel}. {getLevelName(effectiveLevel)}
                </span>
                <span className="text-white/75">· {t.stances[trick.stance]}</span>
              </div>
            </button>
          )}
        </div>

        {/* Right rail: Like, Comments, External Source, Report */}
        <div className="absolute right-3 bottom-5 z-30 flex flex-col items-center gap-4">
          <button
            type="button"
            onClick={() => handleToggleLike(false)}
            className="flex flex-col items-center gap-1 text-white"
          >
            <span
              className={`w-10 h-10 rounded-full bg-black/55 backdrop-blur-sm border flex items-center justify-center transition-all ${
                video.liked_by_me
                  ? 'border-miss/60 text-miss'
                  : 'border-white/20 text-white hover:border-white/50'
              }`}
            >
              <Heart
                className={`w-5 h-5 ${video.liked_by_me ? 'fill-miss' : ''}`}
              />
            </span>
            <span className="text-[0.7rem] font-bold drop-shadow">
              {video.likes_count}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onOpenComments(video)}
            className="flex flex-col items-center gap-1 text-white"
          >
            <span className="w-10 h-10 rounded-full bg-black/55 backdrop-blur-sm border border-white/20 flex items-center justify-center hover:border-primary transition-all">
              <MessageCircle className="w-5 h-5" />
            </span>
            <span className="text-[0.7rem] font-bold drop-shadow">
              {video.comments.length}
            </span>
          </button>

          <a
            href={resolvedUrl}
            target="_blank"
            rel="noopener noreferrer"
            title={t.immersiveFeed.viewOnPlatform(platformLabel)}
            aria-label={t.immersiveFeed.viewOnPlatform(platformLabel)}
            className="flex flex-col items-center gap-1 text-white"
          >
            <span className="w-10 h-10 rounded-full bg-black/55 backdrop-blur-sm border border-white/20 flex items-center justify-center hover:border-primary transition-all">
              <ExternalLink className="w-4 h-4" />
            </span>
            <span className="text-[0.62rem] font-semibold drop-shadow max-w-[54px] truncate">
              {platformLabel}
            </span>
          </a>

          {(!userId || userId !== video.user_id) && (
            <button
              type="button"
              onClick={() => {
                if (!userId) onOpenAuth();
                else onOpenReport(video);
              }}
              aria-label={t.videoReports.reportButton}
              title={t.videoReports.reportButton}
              className="w-9 h-9 rounded-full bg-black/55 backdrop-blur-sm border border-white/20 text-white/80 flex items-center justify-center hover:text-miss hover:border-miss/60 transition-all"
            >
              <Flag className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
