import React, { useEffect, useState } from 'react';
import {
  challengeTiagoDeckGame,
  fetchTiagoChallengeProfile,
  type TiagoChallengeProfile,
} from '../data/campaign';
import type { DeckGameRecord } from '../data/deckGame';
import { useLanguage } from '../i18n';
import { SkaterIdentityBadge } from './SkaterIdentityBadge';

interface ChallengeTiagoCardProps {
  userId: string | null;
  landedCount: number;
  isProfileComplete: boolean;
  onOpenAuth: () => void;
  onGoToDeck: () => void;
  onOpenCompleteProfile: () => void;
  onGameCreated: (game: DeckGameRecord) => void;
}

export const ChallengeTiagoCard: React.FC<ChallengeTiagoCardProps> = ({
  userId,
  landedCount,
  isProfileComplete,
  onOpenAuth,
  onGoToDeck,
  onOpenCompleteProfile,
  onGameCreated,
}) => {
  const { t } = useLanguage();
  const [tiago, setTiago] = useState<TiagoChallengeProfile | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchTiagoChallengeProfile().then((prof) => {
      if (active) setTiago(prof);
    });
    return () => {
      active = false;
    };
  }, []);

  if (!tiago || tiago.id === userId) return null;

  const canBattle = Boolean(userId) && landedCount >= 10 && isProfileComplete;
  const missingTricks = Math.max(0, 10 - landedCount);

  const handleChallenge = async () => {
    if (!userId) {
      onOpenAuth();
      return;
    }
    if (landedCount < 10) {
      onGoToDeck();
      return;
    }
    if (!isProfileComplete) {
      onOpenCompleteProfile();
      return;
    }

    setBusy(true);
    setErrorMsg(null);
    try {
      const game = await challengeTiagoDeckGame();
      onGameCreated(game);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="w-full bg-gradient-to-br from-amber-500/15 via-card to-card border-[1.5px] border-amber-400/50 rounded-2xl p-4 sm:p-5 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="flex flex-col gap-1 min-w-0">
          <span className="text-sm sm:text-base font-extrabold text-amber-300">
            ⚔️ {t.campaign.tiagoCardTitle}
          </span>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {t.campaign.tiagoCardDesc}
          </p>
        </div>
        <span className="text-[0.68rem] font-extrabold px-2.5 py-1 rounded-full border border-amber-400/40 bg-amber-400/10 text-amber-300 shrink-0">
          {t.campaign.tiagoDeckCount(tiago.approved_count)}
        </span>
      </div>

      <div className="flex items-center justify-between gap-3 flex-wrap pt-1">
        <SkaterIdentityBadge
          username={tiago.username}
          displayName={tiago.display_name}
          avatarUrl={tiago.avatar_url}
          instagramHandle={tiago.instagram_handle}
          isProfileComplete={tiago.is_profile_complete}
          size="md"
        />

        <button
          type="button"
          disabled={busy}
          onClick={handleChallenge}
          className={`px-4 py-2.5 rounded-xl text-xs font-extrabold transition-all shrink-0 ${
            canBattle || !userId
              ? 'bg-amber-400 text-black hover:opacity-90'
              : 'bg-surface2 border border-border text-amber-300 hover:border-amber-400'
          }`}
        >
          {busy
            ? t.campaign.tiagoChallengingButton
            : !userId
              ? t.common.signInOrRegister
              : canBattle
                ? t.campaign.tiagoChallengeButton
                : landedCount < 10
                  ? `${landedCount}/10 (${missingTricks})`
                  : t.identity.completeNowButton}
        </button>
      </div>

      {userId && !canBattle && (
        <p className="text-[0.72rem] text-amber-200/90">
          {landedCount < 10
            ? t.campaign.goalUserNeedTricks(landedCount, missingTricks)
            : t.identity.battleGateReason}
        </p>
      )}

      {errorMsg && <p className="text-xs text-miss font-semibold">{errorMsg}</p>}
    </div>
  );
};
