import React, { useCallback, useEffect, useState } from 'react';
import {
  acceptGameInvite,
  cancelGameInviteByToken,
  clearPendingInviteToken,
  fetchGameInviteByToken,
  savePendingInviteToken,
  type GameInvitePublicView,
  type InviteGameMode,
} from '../data/gameInvites';
import { useLanguage } from '../i18n';
import { InviteShareBox } from './InviteShareBox';

interface InviteLandingScreenProps {
  token: string;
  userId: string | null;
  landedCount: number;
  isProfileComplete?: boolean;
  onOpenCompleteProfile?: () => void;
  onOpenAuth: () => void;
  onGoHome: () => void;
  onGoToDeck: () => void;
  onAccepted: (mode: InviteGameMode, gameId: string) => void;
}

export const InviteLandingScreen: React.FC<InviteLandingScreenProps> = ({
  token,
  userId,
  landedCount,
  isProfileComplete = true,
  onOpenCompleteProfile,
  onOpenAuth,
  onGoHome,
  onGoToDeck,
  onAccepted,
}) => {
  const { t } = useLanguage();
  const [invite, setInvite] = useState<GameInvitePublicView | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [needsDeckWarning, setNeedsDeckWarning] = useState<number | null>(null);

  const loadInvite = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await fetchGameInviteByToken(token);
      setInvite(data);
    } catch {
      setInvite(null);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadInvite();
  }, [loadInvite, userId]);

  const handleAccept = async () => {
    if (!userId) {
      savePendingInviteToken(token);
      onOpenAuth();
      return;
    }

    setBusy(true);
    setErrorMsg(null);
    setNeedsDeckWarning(null);
    try {
      const res = await acceptGameInvite(token);
      clearPendingInviteToken();
      onAccepted(res.mode, res.game_id);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('MIN_10_TRICKS_REQUIRED') && !msg.includes('OPPONENT_')) {
        const match = msg.match(/MIN_10_TRICKS_REQUIRED:(\d+)/);
        const count = match ? Number(match[1]) : landedCount;
        setNeedsDeckWarning(count);
        setErrorMsg(t.deckBattle.needMinTenTricksDesc(count));
      } else if (msg.includes('OPPONENT_MIN_10_TRICKS_REQUIRED')) {
        setErrorMsg(t.deckBattle.opponentMinTenTricksError);
      } else if (msg.includes('INVITE_EXPIRED')) {
        await loadInvite();
      } else if (msg.includes('INVITE_ALREADY_ACCEPTED')) {
        await loadInvite();
      } else if (msg.includes('INVITE_CANCELLED')) {
        await loadInvite();
      } else if (msg.includes('INVITE_FOR_OTHER_USER')) {
        setErrorMsg(t.invites.wrongUserDesc);
      } else {
        setErrorMsg(msg || t.invites.notFoundDesc);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleOwnerCancel = async () => {
    setBusy(true);
    try {
      await cancelGameInviteByToken(token);
      await loadInvite();
    } catch {
      // ignore
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="w-full flex flex-col items-center p-6">
        <div className="w-full max-w-[540px] bg-card border border-border rounded-2xl p-8 text-center text-sm text-muted-foreground">
          {t.invites.loadingInvite}
        </div>
      </div>
    );
  }

  if (!invite) {
    return (
      <div className="w-full flex flex-col items-center p-6">
        <div className="w-full max-w-[540px] bg-card border border-border rounded-2xl p-8 text-center flex flex-col items-center gap-4">
          <span className="text-4xl">🔗</span>
          <h2 className="text-lg font-extrabold text-foreground">
            {t.invites.notFoundTitle}
          </h2>
          <p className="text-xs text-muted-foreground">{t.invites.notFoundDesc}</p>
          <button
            type="button"
            onClick={onGoHome}
            className="px-5 py-2.5 rounded-xl bg-primary text-black text-xs font-bold"
          >
            {t.invites.goHomeButton}
          </button>
        </div>
      </div>
    );
  }

  const inviterHandle = invite.inviter_username
    ? `@${invite.inviter_username}`
    : invite.inviter_display_name || t.common.skater;
  const modeLabel =
    invite.mode === 'deck_battle'
      ? t.invites.modeDeckBattle
      : t.invites.modeOnlineGos;

  const inviterInitial = (
    invite.inviter_display_name ||
    invite.inviter_username ||
    'S'
  )[0].toUpperCase();

  // Expired / Accepted / Cancelled states
  if (
    invite.status === 'expired' ||
    invite.status === 'accepted' ||
    invite.status === 'cancelled'
  ) {
    const title =
      invite.status === 'expired'
        ? t.invites.expiredTitle
        : invite.status === 'accepted'
        ? t.invites.acceptedTitle
        : t.invites.cancelledTitle;
    const desc =
      invite.status === 'expired'
        ? t.invites.expiredDesc
        : invite.status === 'accepted'
        ? t.invites.acceptedDesc
        : t.invites.cancelledDesc;

    return (
      <div className="w-full flex flex-col items-center p-6">
        <div className="w-full max-w-[540px] bg-card border border-border rounded-2xl p-8 text-center flex flex-col items-center gap-4">
          <span className="text-4xl">
            {invite.status === 'accepted' ? '✅' : '⏳'}
          </span>
          <h2 className="text-lg font-extrabold text-foreground">{title}</h2>
          <p className="text-xs text-muted-foreground max-w-sm">{desc}</p>
          <button
            type="button"
            onClick={onGoHome}
            className="px-5 py-2.5 rounded-xl bg-primary text-black text-xs font-bold"
          >
            {t.invites.goHomeButton}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full flex flex-col items-center p-6">
      <div className="w-full max-w-[540px] bg-card border border-border rounded-2xl p-6 flex flex-col items-center text-center gap-4">
        <span className="text-[0.7rem] font-bold uppercase tracking-[0.08em] px-3 py-1 rounded-full border border-primary/40 bg-primary/10 text-primary">
          {modeLabel}
        </span>

        {invite.inviter_avatar_url ? (
          <img
            src={invite.inviter_avatar_url}
            alt={inviterHandle}
            className="w-16 h-16 rounded-full object-cover border-2 border-primary"
          />
        ) : (
          <div className="w-16 h-16 rounded-full bg-primary/15 border-2 border-primary text-primary font-extrabold text-2xl flex items-center justify-center">
            {inviterInitial}
          </div>
        )}

        <div>
          <h2 className="text-xl font-extrabold text-foreground">
            {t.invites.challengedYou(inviterHandle)}
          </h2>
          {invite.inviter_display_name && invite.inviter_username && (
            <p className="text-xs text-muted-foreground mt-0.5">
              {invite.inviter_display_name}
            </p>
          )}
        </div>

        {errorMsg && (
          <div className="w-full p-3 rounded-xl border border-miss/40 bg-miss/10 text-miss text-xs text-left">
            {errorMsg}
          </div>
        )}

        {needsDeckWarning !== null && (
          <button
            type="button"
            onClick={onGoToDeck}
            className="px-5 py-2.5 rounded-xl bg-[#A3FF12] text-black text-xs font-extrabold"
          >
            {t.invites.goDeckButton}
          </button>
        )}

        {userId && invite.is_inviter ? (
          <div className="w-full flex flex-col gap-3">
            <div className="text-xs font-semibold text-muted-foreground">
              {t.invites.ownerHint} ({t.invites.statusPending})
            </div>
            <InviteShareBox
              token={invite.token}
              mode={invite.mode}
              expiresAt={invite.expires_at}
              onCancel={handleOwnerCancel}
              cancelBusy={busy}
            />
          </div>
        ) : userId && invite.is_directed && !invite.is_for_me ? (
          <div className="w-full flex flex-col items-center gap-3">
            <div className="w-full p-3.5 rounded-xl border border-amber-400/40 bg-amber-400/10 text-amber-300 text-xs">
              <strong>{t.invites.wrongUserTitle}:</strong> {t.invites.wrongUserDesc}
            </div>
            <button
              type="button"
              onClick={onGoHome}
              className="px-5 py-2.5 rounded-xl border border-border bg-surface2 text-xs font-bold text-foreground"
            >
              {t.invites.goHomeButton}
            </button>
          </div>
        ) : (
          <div className="w-full flex flex-col items-center gap-3 pt-1">
            {userId && !isProfileComplete && (
              <div className="w-full p-3.5 rounded-xl border border-amber-400/50 bg-amber-400/10 flex flex-col items-center gap-2 text-center">
                <p className="text-xs text-amber-200 font-semibold">
                  {t.identity.battleGateReason}
                </p>
                {onOpenCompleteProfile && (
                  <button
                    type="button"
                    onClick={onOpenCompleteProfile}
                    className="px-4 py-2 rounded-xl bg-amber-400 text-black text-xs font-extrabold hover:opacity-90"
                  >
                    {t.identity.completeNowButton}
                  </button>
                )}
              </div>
            )}
            <button
              type="button"
              disabled={busy || (Boolean(userId) && !isProfileComplete)}
              onClick={handleAccept}
              className="w-full py-3.5 rounded-xl bg-primary text-black text-sm font-extrabold hover:opacity-90 disabled:opacity-50"
            >
              {busy
                ? t.invites.acceptingButton
                : userId
                ? t.invites.acceptButton
                : t.invites.signInToAcceptButton}
            </button>
            <button
              type="button"
              onClick={onGoHome}
              className="text-xs text-muted-foreground hover:text-foreground underline"
            >
              {t.invites.goHomeButton}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
