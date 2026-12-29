import React, { useState } from 'react';
import {
  reportTrickVideo,
  type TrickVideoItem,
  type VideoReportReasonCode,
} from '../data/trickVideos';
import { useLanguage } from '../i18n';

interface ReportVideoModalProps {
  video: TrickVideoItem | null;
  trickName: string;
  trickStance: string;
  effectiveLevel: number;
  onClose: () => void;
  onReported?: (result: { videoId: string; autoSuspended: boolean }) => void;
}

export const ReportVideoModal: React.FC<ReportVideoModalProps> = ({
  video,
  trickName,
  trickStance,
  effectiveLevel,
  onClose,
  onReported,
}) => {
  const { t } = useLanguage();
  const [reasonCode, setReasonCode] = useState<VideoReportReasonCode>('not_their_video');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);

  if (!video) return null;

  const reasons: Array<{ code: VideoReportReasonCode; label: string }> = [
    { code: 'wrong_trick', label: t.videoReports.reasonWrongTrick },
    { code: 'not_their_video', label: t.videoReports.reasonNotTheirVideo },
    { code: 'edited_video', label: t.videoReports.reasonEditedVideo },
    { code: 'other', label: t.videoReports.reasonOther },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    const chosen = reasons.find((r) => r.code === reasonCode);
    const reasonText =
      reasonCode === 'other' && details.trim()
        ? `${chosen?.label || 'Outro'}: ${details.trim()}`
        : chosen?.label || 'Outro';

    try {
      const res = await reportTrickVideo({
        video,
        trickName,
        trickStance,
        effectiveLevel,
        reasonCode,
        reasonText,
        details: details.trim() || undefined,
      });
      setDoneMsg(
        res.autoSuspended
          ? t.videoReports.suspendedNotice
          : t.videoReports.submittedNotice
      );
      onReported?.({ videoId: video.id, autoSuspended: res.autoSuspended });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('ALREADY_REPORTED_VIDEO')) {
        setErrorMsg(t.videoReports.alreadyReportedError);
      } else if (msg.includes('CANNOT_REPORT_OWN_VIDEO')) {
        setErrorMsg(t.videoReports.ownVideoError);
      } else if (msg.includes('DAILY_CONTENT_REPORT_LIMIT_REACHED')) {
        setErrorMsg(t.videoReports.dailyLimitError);
      } else {
        setErrorMsg(msg || 'Error');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/75 z-[130] flex items-center justify-center p-4 backdrop-blur-[4px]"
      onClick={onClose}
    >
      <div
        className="bg-card border border-border rounded-2xl w-full max-w-[420px] p-5 flex flex-col gap-4 animate-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div>
          <h3 className="text-base font-extrabold text-foreground">
            {t.videoReports.modalTitle}
          </h3>
          <p className="text-xs text-muted-foreground mt-1">
            {t.videoReports.modalSubtitle}
          </p>
        </div>

        {doneMsg ? (
          <div className="flex flex-col gap-3">
            <div className="text-xs font-semibold text-hit bg-hit/10 border border-hit/30 rounded-xl px-3.5 py-3">
              {doneMsg}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 rounded-xl bg-primary text-black text-xs font-extrabold"
            >
              {t.common.close}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-3">
            <div className="flex flex-col gap-2">
              {reasons.map((r) => (
                <label
                  key={r.code}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl border text-xs font-semibold cursor-pointer transition-all ${
                    reasonCode === r.code
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-border bg-surface2 text-foreground hover:border-foreground/30'
                  }`}
                >
                  <input
                    type="radio"
                    name="reportReason"
                    checked={reasonCode === r.code}
                    onChange={() => setReasonCode(r.code)}
                    className="accent-primary"
                  />
                  <span>{r.label}</span>
                </label>
              ))}
            </div>

            <textarea
              rows={2}
              maxLength={300}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder={t.videoReports.detailsPlaceholder}
              className="w-full px-3 py-2 rounded-xl bg-surface2 border border-border text-xs text-foreground outline-none focus:border-primary resize-none"
            />

            {errorMsg && (
              <p className="text-xs font-semibold text-miss">{errorMsg}</p>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-border bg-surface2 text-xs font-semibold text-muted-foreground"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-xl bg-miss text-white text-xs font-extrabold hover:opacity-90 disabled:opacity-50"
              >
                {busy ? t.videoReports.submittingButton : t.videoReports.submitButton}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
