import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { LEVEL_STYLES, type TrickItem } from '../data/tricks';
import { useCommunityLevels } from '../data/communityLevels';
import {
  fetchTrickVideos,
  type TrickVideoItem,
  type UserProofVideo,
} from '../data/trickVideos';
import { useLanguage } from '../i18n';
import { TrickVideoButtons } from './TrickVideoButtons';
import {
  CommunityLevelBadge,
  TrickLevelVoteControl,
  TrickReportDescriptionControl,
} from './TrickCommunityControls';
import { TrickVideoCard } from './TrickVideoCard';

interface TrickDetailModalProps {
  trick: TrickItem | null;
  isOpen: boolean;
  onClose: () => void;
  userId: string | null;
  myProofVideo?: UserProofVideo;
  isUnverified?: boolean;
  onSaveProofVideo: (trickId: number, url: string) => Promise<UserProofVideo>;
  onRemoveProofVideo: (trickId: number) => Promise<void>;
  onOpenAuth: () => void;
}

export const TrickDetailModal: React.FC<TrickDetailModalProps> = ({
  trick,
  isOpen,
  onClose,
  userId,
  myProofVideo,
  isUnverified = false,
  onSaveProofVideo,
  onRemoveProofVideo,
  onOpenAuth,
}) => {
  const { t, getLevelName, getFamilyLabel, getTrickDescription } = useLanguage();
  const { getEffectiveLevel } = useCommunityLevels();
  const isLoggedIn = Boolean(userId);

  const [urlInput, setUrlInput] = useState('');
  const [savingUrl, setSavingUrl] = useState(false);
  const [removingUrl, setRemovingUrl] = useState(false);
  const [urlFeedback, setUrlFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  const [videos, setVideos] = useState<TrickVideoItem[]>([]);
  const [loadingVideos, setLoadingVideos] = useState(false);
  const [searchUser, setSearchUser] = useState('');

  const loadVideos = useCallback(async () => {
    if (!trick) return;
    setLoadingVideos(true);
    try {
      const list = await fetchTrickVideos(trick.id, userId);
      setVideos(list);
    } catch {
      setVideos([]);
    } finally {
      setLoadingVideos(false);
    }
  }, [trick, userId]);

  useEffect(() => {
    if (isOpen && trick) {
      setUrlInput(myProofVideo?.video_url || '');
      setUrlFeedback(null);
      setSearchUser('');
      loadVideos();
    }
  }, [isOpen, trick, myProofVideo?.video_url, loadVideos]);

  const filteredVideos = useMemo(() => {
    const q = searchUser.trim().toLowerCase().replace(/^@/, '');
    if (!q) return videos;
    return videos.filter((v) => {
      const uname = (v.author?.username || '').toLowerCase();
      const dname = (v.author?.display_name || '').toLowerCase();
      return uname.includes(q) || dname.includes(q);
    });
  }, [videos, searchUser]);

  if (!isOpen || !trick) return null;

  const effectiveLevel = getEffectiveLevel(trick);
  const lvlStyle = LEVEL_STYLES[effectiveLevel];
  const desc = getTrickDescription(trick);

  const handleSaveLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLoggedIn) {
      onOpenAuth();
      return;
    }
    setSavingUrl(true);
    setUrlFeedback(null);
    try {
      await onSaveProofVideo(trick.id, urlInput);
      setUrlFeedback({ type: 'ok', text: t.proofVideos.linkSaved });
      await loadVideos();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'AUTH_REQUIRED') {
        onOpenAuth();
      } else if (msg === 'INVALID_URL') {
        setUrlFeedback({ type: 'err', text: t.proofVideos.invalidUrlError });
      } else {
        setUrlFeedback({ type: 'err', text: t.proofVideos.saveError });
      }
    } finally {
      setSavingUrl(false);
    }
  };

  const handleRemoveLink = async () => {
    if (!isLoggedIn) {
      onOpenAuth();
      return;
    }
    setRemovingUrl(true);
    setUrlFeedback(null);
    try {
      await onRemoveProofVideo(trick.id);
      setUrlInput('');
      setUrlFeedback({ type: 'ok', text: t.proofVideos.linkRemoved });
      await loadVideos();
    } catch {
      setUrlFeedback({ type: 'err', text: t.proofVideos.saveError });
    } finally {
      setRemovingUrl(false);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/75 z-[150] flex items-center justify-center p-4 backdrop-blur-[4px]"
      onClick={onClose}
    >
      <div
        className="bg-card border border-border rounded-[16px] w-full max-w-[760px] max-h-[90vh] flex flex-col overflow-hidden animate-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-[22px] py-[16px] border-b border-border shrink-0">
          <div className="flex flex-col gap-1.5 min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                className={`text-[0.68rem] font-semibold uppercase tracking-[0.08em] px-2.5 py-[2px] rounded-[20px] border border-current ${lvlStyle.text} ${lvlStyle.border}`}
              >
                {t.trickList.levelHeader(effectiveLevel, getLevelName(effectiveLevel))}
              </span>
              <CommunityLevelBadge trick={trick} compact />
              <span className="text-[0.68rem] font-semibold uppercase tracking-[0.08em] px-2 py-[2px] rounded-[20px] border border-border text-foreground bg-surface2">
                {t.stances[trick.stance]}
              </span>
              <span className="text-[0.68rem] font-semibold uppercase tracking-[0.08em] px-2 py-[2px] rounded-[20px] border border-[#A3FF12]/40 text-[#A3FF12]">
                {getFamilyLabel(trick.family)}
              </span>
            </div>
            <h2 className="text-xl font-extrabold text-foreground leading-tight">
              {trick.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-[32px] h-[32px] rounded-lg border border-border bg-surface2 text-muted-foreground text-[1.1rem] flex items-center justify-center transition-all hover:border-primary hover:text-primary shrink-0"
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto px-[22px] py-4 flex flex-col gap-5">
          {/* Description + Tutorials + Community Level */}
          <div className="flex flex-col gap-2.5">
            {desc && (
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                {desc}
              </p>
            )}
            <TrickVideoButtons trick={trick} align="start" />
            <div className="flex flex-col gap-1.5 pt-1">
              <TrickReportDescriptionControl
                trick={trick}
                isLoggedIn={isLoggedIn}
                onOpenAuth={onOpenAuth}
                compact
                align="start"
              />
              <TrickLevelVoteControl
                trick={trick}
                isLoggedIn={isLoggedIn}
                onOpenAuth={onOpenAuth}
                compact
                align="start"
              />
            </div>
          </div>

          <div className="h-px bg-border" />

          {/* My Proof Video Box */}
          <div className="bg-surface2 border border-border rounded-xl p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h3 className="text-sm font-bold text-foreground">
                {t.proofVideos.myProofTitle}
              </h3>
              {isUnverified && !myProofVideo && (
                <span className="text-[0.68rem] font-semibold px-2 py-0.5 rounded-full border border-amber-400/50 bg-amber-400/10 text-amber-300">
                  ⚠ {t.proofVideos.unverifiedBadge}
                </span>
              )}
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {t.proofVideos.proofRequiredHint}
            </p>

            {!isLoggedIn ? (
              <button
                type="button"
                onClick={onOpenAuth}
                className="self-start px-4 py-2 rounded-lg bg-primary text-black text-xs font-bold hover:opacity-90"
              >
                {t.proofVideos.loginToPost}
              </button>
            ) : (
              <form onSubmit={handleSaveLink} className="flex flex-col gap-2.5">
                <input
                  type="url"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder={t.proofVideos.pasteUrlPlaceholder}
                  className="w-full px-3 py-2 rounded-lg border border-border bg-card text-foreground text-xs focus:border-primary outline-none"
                />
                {urlFeedback && (
                  <div
                    className={`text-xs font-medium px-3 py-2 rounded-lg border ${
                      urlFeedback.type === 'ok'
                        ? 'border-hit/40 bg-hit/10 text-hit'
                        : 'border-miss/40 bg-miss/10 text-miss'
                    }`}
                  >
                    {urlFeedback.text}
                  </div>
                )}
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="submit"
                    disabled={savingUrl || removingUrl}
                    className="px-4 py-2 rounded-lg bg-primary text-black text-xs font-bold hover:opacity-90 disabled:opacity-50"
                  >
                    {savingUrl
                      ? t.proofVideos.savingLink
                      : myProofVideo
                      ? t.proofVideos.editLink
                      : t.proofVideos.saveLink}
                  </button>
                  {myProofVideo && (
                    <button
                      type="button"
                      disabled={savingUrl || removingUrl}
                      onClick={handleRemoveLink}
                      className="px-3 py-2 rounded-lg border border-miss/40 bg-miss/10 text-miss text-xs font-semibold hover:bg-miss/20 disabled:opacity-50"
                    >
                      {removingUrl
                        ? t.proofVideos.removingLink
                        : t.proofVideos.removeLink}
                    </button>
                  )}
                </div>
              </form>
            )}
          </div>

          {/* Community Proof Videos */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h3 className="text-sm font-bold text-foreground">
                {t.proofVideos.communityVideosTitle(videos.length)}
              </h3>
              {videos.length > 0 && (
                <input
                  type="text"
                  value={searchUser}
                  onChange={(e) => setSearchUser(e.target.value)}
                  placeholder={t.proofVideos.searchByUserPlaceholder}
                  className="px-3 py-1.5 rounded-lg border border-border bg-surface2 text-foreground text-xs focus:border-primary outline-none w-full sm:w-[220px]"
                />
              )}
            </div>

            {loadingVideos ? (
              <p className="text-xs text-muted-foreground py-4 text-center">
                {t.proofVideos.loadingVideos}
              </p>
            ) : videos.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4 text-center">
                {t.proofVideos.noVideosYet}
              </p>
            ) : filteredVideos.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4 text-center">
                {t.proofVideos.noVideosMatchSearch}
              </p>
            ) : (
              <div className="flex flex-col gap-4">
                {filteredVideos.map((v) => (
                  <TrickVideoCard
                    key={v.id}
                    video={v}
                    userId={userId}
                    onOpenAuth={onOpenAuth}
                    onVideoUpdated={(updated) =>
                      setVideos((prev) =>
                        prev.map((item) => (item.id === updated.id ? updated : item))
                      )
                    }
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
