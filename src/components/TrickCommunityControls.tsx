import React, { useState } from 'react';
import { LEVELS, LEVEL_STYLES, type TrickItem, type TrickLevel } from '../data/tricks';
import { useCommunityLevels } from '../data/communityLevels';
import { submitDescriptionReport } from '../data/descriptionReports';
import { useLanguage } from '../i18n';

interface CommunityLevelBadgeProps {
  trick: TrickItem;
  compact?: boolean;
}

export const CommunityLevelBadge: React.FC<CommunityLevelBadgeProps> = ({
  trick,
  compact = false,
}) => {
  const { t } = useLanguage();
  const { getOverrideInfo } = useCommunityLevels();
  const info = getOverrideInfo(trick);

  if (!info.isCommunitySet) return null;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border border-sky-400/40 bg-sky-400/10 text-sky-300 font-medium ${
        compact ? 'text-[0.65rem] px-2 py-[1px]' : 'text-[0.68rem] px-2.5 py-[2px]'
      }`}
    >
      ✦ {t.community.communitySetBadge(info.winningVotes)}
      {info.hasAdminVote && <span className="text-amber-300">★</span>}
    </span>
  );
};

interface TrickLevelVoteControlProps {
  trick: TrickItem;
  isLoggedIn: boolean;
  onOpenAuth: () => void;
  compact?: boolean;
  align?: 'center' | 'start';
}

export const TrickLevelVoteControl: React.FC<TrickLevelVoteControlProps> = ({
  trick,
  isLoggedIn,
  onOpenAuth,
  compact = false,
  align = 'center',
}) => {
  const { t, getLevelName } = useLanguage();
  const { getEffectiveLevel, getVoteCounts, getAdminVoteLevels, getUserVote, castVote } = useCommunityLevels();
  const [isOpen, setIsOpen] = useState(false);
  const [busyLevel, setBusyLevel] = useState<TrickLevel | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const effectiveLevel = getEffectiveLevel(trick);
  const counts = getVoteCounts(trick.id);
  const adminVotes = getAdminVoteLevels(trick.id);
  const myVote = getUserVote(trick.id);

  const handleToggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isLoggedIn && !isOpen) {
      onOpenAuth();
      return;
    }
    setFeedback(null);
    setIsOpen((prev) => !prev);
  };

  const handleVote = async (level: TrickLevel) => {
    if (!isLoggedIn) {
      onOpenAuth();
      return;
    }
    setBusyLevel(level);
    setFeedback(null);
    try {
      await castVote(trick.id, level);
      setFeedback({ type: 'ok', text: t.community.voteSaved });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'AUTH_REQUIRED') {
        onOpenAuth();
      } else {
        setFeedback({ type: 'err', text: t.community.voteError });
      }
    } finally {
      setBusyLevel(null);
    }
  };

  return (
    <div
      className={`flex flex-col gap-2 ${align === 'start' ? 'items-start' : 'items-center'} w-full`}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={handleToggle}
        className={`text-muted-foreground hover:text-primary underline underline-offset-2 transition-colors ${
          compact ? 'text-[0.68rem]' : 'text-[0.75rem]'
        }`}
      >
        {t.community.isLevelRight}
      </button>

      {isOpen && (
        <div className="w-full max-w-[460px] bg-surface2 border border-border rounded-xl p-3 text-left flex flex-col gap-2.5 shadow-lg">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-foreground">
                {t.community.voteModalTitle}
              </div>
              <p className="text-[0.68rem] text-muted-foreground leading-snug mt-0.5">
                {t.community.voteRuleHint}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="text-xs text-muted-foreground hover:text-foreground px-1.5 py-0.5"
              aria-label={t.common.close}
            >
              ✕
            </button>
          </div>

          {!isLoggedIn && (
            <button
              type="button"
              onClick={onOpenAuth}
              className="w-full py-1.5 px-3 rounded-lg bg-primary/15 border border-primary/40 text-primary text-xs font-semibold hover:bg-primary/25 transition-all"
            >
              {t.community.loginToVote}
            </button>
          )}

          <div className="grid grid-cols-2 gap-1.5">
            {LEVELS.map((lvl) => {
              const style = LEVEL_STYLES[lvl];
              const isMine = myVote === lvl;
              const isEffective = effectiveLevel === lvl;
              const count = counts[lvl] ?? 0;
              const hasAdmin = adminVotes[lvl] ?? false;
              const isBusy = busyLevel === lvl;
              return (
                <button
                  key={lvl}
                  type="button"
                  disabled={busyLevel !== null}
                  onClick={() => handleVote(lvl)}
                  className={`flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-lg border text-left transition-all disabled:opacity-60 ${
                    isMine
                      ? 'border-primary bg-primary/15 text-foreground'
                      : isEffective
                      ? 'border-border bg-card text-foreground'
                      : 'border-border/60 bg-card/50 text-muted-foreground hover:border-border hover:text-foreground'
                  }`}
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${style.dot}`} />
                    <span className="text-[0.72rem] font-semibold truncate">
                      {lvl}. {getLevelName(lvl)}
                    </span>
                  </span>
                  <span className="flex items-center gap-1 shrink-0">
                    {hasAdmin && (
                      <span className="text-[0.62rem] text-amber-300" title="Admin">
                        ★
                      </span>
                    )}
                    {isMine && (
                      <span className="text-[0.6rem] font-bold uppercase text-primary">
                        ✓
                      </span>
                    )}
                    <span className="text-[0.68rem] font-semibold text-muted-foreground">
                      {isBusy ? '…' : count}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          {feedback && (
            <div
              className={`text-[0.72rem] font-medium px-2.5 py-1.5 rounded-lg border ${
                feedback.type === 'ok'
                  ? 'border-hit/40 bg-hit/10 text-hit'
                  : 'border-miss/40 bg-miss/10 text-miss'
              }`}
            >
              {feedback.text}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

interface TrickReportDescriptionControlProps {
  trick: TrickItem;
  isLoggedIn: boolean;
  onOpenAuth: () => void;
  compact?: boolean;
  align?: 'center' | 'start';
}

export const TrickReportDescriptionControl: React.FC<
  TrickReportDescriptionControlProps
> = ({ trick, isLoggedIn, onOpenAuth, compact = false, align = 'center' }) => {
  const { lang, t, getTrickDescription } = useLanguage();
  const { getEffectiveLevel } = useCommunityLevels();
  const [isOpen, setIsOpen] = useState(false);
  const [suggestion, setSuggestion] = useState('');
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  const displayedDescription = getTrickDescription(trick);
  const effectiveLevel = getEffectiveLevel(trick);

  const handleOpen = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isLoggedIn) {
      onOpenAuth();
      return;
    }
    setFeedback(null);
    setIsOpen((prev) => !prev);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLoggedIn) {
      onOpenAuth();
      return;
    }
    if (!suggestion.trim()) {
      setFeedback({ type: 'err', text: t.community.reportEmpty });
      return;
    }

    setSending(true);
    setFeedback(null);
    try {
      await submitDescriptionReport({
        trick,
        effectiveLevel,
        language: lang,
        displayedDescription,
        suggestion,
      });
      setSuggestion('');
      setFeedback({ type: 'ok', text: t.community.reportSuccess });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'AUTH_REQUIRED') {
        onOpenAuth();
      } else if (msg === 'DAILY_REPORT_LIMIT_REACHED') {
        setFeedback({ type: 'err', text: t.community.reportDailyLimit });
      } else if (msg === 'EMPTY_SUGGESTION') {
        setFeedback({ type: 'err', text: t.community.reportEmpty });
      } else {
        setFeedback({ type: 'err', text: t.community.reportError });
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className={`flex flex-col gap-1.5 ${align === 'start' ? 'items-start' : 'items-center'} w-full`}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={handleOpen}
        className={`text-muted-foreground hover:text-primary underline underline-offset-2 transition-colors ${
          compact ? 'text-[0.68rem]' : 'text-[0.74rem]'
        }`}
      >
        {t.community.reportDescription}
      </button>

      {isOpen && (
        <form
          onSubmit={handleSubmit}
          className="w-full max-w-[460px] bg-surface2 border border-border rounded-xl p-3 text-left flex flex-col gap-2 shadow-lg"
        >
          <div className="text-xs font-bold text-foreground">
            {t.community.reportTitle}
          </div>
          <textarea
            value={suggestion}
            onChange={(e) => setSuggestion(e.target.value)}
            placeholder={t.community.reportPlaceholder}
            rows={3}
            maxLength={2000}
            className="w-full bg-card border border-border rounded-lg px-2.5 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary resize-y"
          />

          {feedback && (
            <div
              className={`text-[0.72rem] font-medium px-2.5 py-1.5 rounded-lg border ${
                feedback.type === 'ok'
                  ? 'border-hit/40 bg-hit/10 text-hit'
                  : 'border-miss/40 bg-miss/10 text-miss'
              }`}
            >
              {feedback.text}
            </div>
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                setFeedback(null);
              }}
              className="px-3 py-1.5 rounded-lg border border-border bg-card text-xs font-semibold text-muted-foreground hover:text-foreground"
            >
              {t.community.reportCancel}
            </button>
            <button
              type="submit"
              disabled={sending}
              className="px-3 py-1.5 rounded-lg bg-primary text-black text-xs font-bold hover:opacity-90 disabled:opacity-50"
            >
              {sending ? t.community.reportSending : t.community.reportSend}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
