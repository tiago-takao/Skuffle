import React, { useEffect, useState } from 'react';
import {
  fetchTournamentGoalProgress,
  type TournamentGoalProgress,
} from '../data/campaign';
import { TOURNAMENT_GOAL_TARGET } from '../config/campaignConfig';
import { useLanguage } from '../i18n';

interface TournamentGoalBannerProps {
  userId: string | null;
  landedCount: number;
  isProfileComplete: boolean;
  onGoToDeck: () => void;
  onOpenCompleteProfile: () => void;
  onOpenAuth: () => void;
}

export const TournamentGoalBanner: React.FC<TournamentGoalBannerProps> = ({
  userId,
  landedCount,
  isProfileComplete,
  onGoToDeck,
  onOpenCompleteProfile,
  onOpenAuth,
}) => {
  const { t, formatNumber } = useLanguage();
  const [progress, setProgress] = useState<TournamentGoalProgress>({
    readyCount: 0,
    target: TOURNAMENT_GOAL_TARGET,
    updatedAt: '',
  });

  useEffect(() => {
    let active = true;
    fetchTournamentGoalProgress()
      .then((res) => {
        if (active) setProgress(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [landedCount, isProfileComplete]);

  const target = progress.target;
  const current = progress.readyCount;
  const remaining = Math.max(0, target - current);
  const reached = current >= target;
  const pct = Math.min(100, Math.round((current / Math.max(1, target)) * 100));

  const userReady = Boolean(userId) && landedCount >= 10 && isProfileComplete;
  const missingTricks = Math.max(0, 10 - landedCount);

  return (
    <div className="w-full bg-card border-[1.5px] border-primary/40 rounded-2xl p-4 sm:p-5 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="text-xs font-extrabold uppercase tracking-[0.08em] text-primary">
          🏆 {reached ? t.campaign.goalReachedTitle : t.campaign.goalTitle}
        </span>
        <span className="text-xs font-black text-foreground tabular-nums">
          {formatNumber(current)} / {formatNumber(target)}
        </span>
      </div>

      <div className="w-full h-2.5 rounded-full bg-surface2 overflow-hidden border border-border">
        <div
          className="h-full bg-gradient-to-r from-primary to-[#A3FF12] transition-all duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>

      <p className="text-xs text-foreground font-medium leading-relaxed">
        {reached
          ? t.campaign.goalReachedDesc
          : t.campaign.goalProgressLine(current, target, remaining)}
      </p>

      {!userId ? (
        <button
          type="button"
          onClick={onOpenAuth}
          className="self-start text-xs font-bold text-primary hover:underline"
        >
          {t.campaign.goalSignInHint} →
        </button>
      ) : userReady ? (
        <div className="text-[0.72rem] font-semibold text-hit">
          ✓ {t.campaign.goalUserCounted}
        </div>
      ) : landedCount < 10 ? (
        <button
          type="button"
          onClick={onGoToDeck}
          className="self-start text-xs font-bold text-amber-300 hover:underline text-left"
        >
          {t.campaign.goalUserNeedTricks(landedCount, missingTricks)} →
        </button>
      ) : (
        <button
          type="button"
          onClick={onOpenCompleteProfile}
          className="self-start text-xs font-bold text-amber-300 hover:underline text-left"
        >
          {t.campaign.goalUserNeedProfile} →
        </button>
      )}
    </div>
  );
};
