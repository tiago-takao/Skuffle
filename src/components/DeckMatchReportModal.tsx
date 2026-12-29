import React, { useState } from 'react';
import {
  submitDeckMatchReport,
  type DeckMatchReportReason,
  type DeckMatchReportStatus,
} from '../data/deckMatchReports';
import { useLanguage } from '../i18n';

export interface DeckMatchReportTarget {
  gameId: string;
  turnId: string;
  turnNumber: number;
  trickId: number;
  trickName: string;
  trickStance: string;
  reportedUserId: string;
  reportedUsername?: string | null;
  reporterUsername?: string | null;
  videoId?: string | null;
}

interface DeckMatchReportModalProps {
  target: DeckMatchReportTarget;
  onClose: () => void;
  onSubmitted: (result: {
    id: string;
    alreadyReported: boolean;
    status: DeckMatchReportStatus;
  }) => void;
}

export const DeckMatchReportModal: React.FC<DeckMatchReportModalProps> = ({
  target,
  onClose,
  onSubmitted,
}) => {
  const { t } = useLanguage();
  const [reason, setReason] = useState<DeckMatchReportReason>('wrong_trick');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const reasonLabelMap: Record<DeckMatchReportReason, string> = {
    wrong_trick: t.deckMatchReports.reasonWrongTrick,
    wrong_person: t.deckMatchReports.reasonWrongPerson,
    other: t.deckMatchReports.reasonOther,
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await submitDeckMatchReport({
        gameId: target.gameId,
        turnId: target.turnId,
        turnNumber: target.turnNumber,
        trickId: target.trickId,
        trickName: target.trickName,
        trickStance: target.trickStance,
        reportedUserId: target.reportedUserId,
        reportedUsername: target.reportedUsername,
        reporterUsername: target.reporterUsername,
        reasonCode: reason,
        reasonLabel: reasonLabelMap[reason],
        details,
        videoId: target.videoId,
      });
      onSubmitted(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('REPORT_WINDOW_EXPIRED')) {
        setErrorMsg(t.deckMatchReports.windowExpiredError);
      } else {
        setErrorMsg(t.proofVideos.saveError);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[140] bg-black/80 backdrop-blur-[4px] flex items-center justify-center p-4"
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[420px] bg-card border border-border rounded-2xl p-5 flex flex-col gap-3.5 animate-modal-in"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-base font-extrabold text-foreground">
              🚩 {t.deckMatchReports.reportTitle}
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              #{target.turnNumber} · {target.trickName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground text-sm px-1"
          >
            ✕
          </button>
        </div>

        <p className="text-[0.72rem] text-muted-foreground bg-surface2 border border-border rounded-xl p-2.5">
          {t.deckMatchReports.reportSubtitle}
        </p>

        <div className="flex flex-col gap-1.5">
          {(['wrong_trick', 'wrong_person', 'other'] as DeckMatchReportReason[]).map(
            (code) => (
              <label
                key={code}
                className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-xs font-semibold cursor-pointer transition-all ${
                  reason === code
                    ? 'border-primary bg-primary/10 text-foreground'
                    : 'border-border bg-surface2 text-muted-foreground hover:text-foreground'
                }`}
              >
                <input
                  type="radio"
                  name="match-report-reason"
                  checked={reason === code}
                  onChange={() => setReason(code)}
                  className="accent-primary"
                />
                <span>{reasonLabelMap[code]}</span>
              </label>
            )
          )}
        </div>

        <input
          type="text"
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          placeholder={t.deckMatchReports.detailsPlaceholder}
          maxLength={240}
          className="w-full px-3 py-2 rounded-xl border border-border bg-surface2 text-foreground text-xs outline-none focus:border-primary"
        />

        {errorMsg && (
          <div className="text-xs text-miss bg-miss/10 border border-miss/30 rounded-lg px-3 py-2">
            {errorMsg}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="px-3.5 py-2 rounded-xl border border-border bg-surface2 text-xs font-semibold text-muted-foreground hover:text-foreground"
          >
            {t.common.cancel}
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 rounded-xl bg-miss text-white text-xs font-extrabold hover:opacity-90 disabled:opacity-50"
          >
            {submitting
              ? t.deckMatchReports.submittingButton
              : t.deckMatchReports.submitButton}
          </button>
        </div>
      </form>
    </div>
  );
};
