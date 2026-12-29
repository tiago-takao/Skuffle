import React, { useMemo, useState } from 'react';
import { TRICKS_DATA, type TrickItem } from '../data/tricks';
import { useCommunityLevels } from '../data/communityLevels';
import {
  analyzeBulkLinks,
  normalizeUrlForDuplicateCheck,
  parseBulkLinksInput,
  sendBulkImportGroupedEmail,
  type BulkImportRow,
} from '../data/bulkVideoImport';
import {
  parseTimestampToSeconds,
  submitTrickVideo,
  type UserProofVideo,
} from '../data/trickVideos';
import { useLanguage } from '../i18n';

const MAX_BULK_LINKS = 500;
const trickById = new Map<number, TrickItem>(TRICKS_DATA.map((t) => [t.id, t]));

interface BulkImportScreenProps {
  onBack: () => void;
  userId: string | null;
  proofVideos: Map<number, UserProofVideo>;
  onOpenAuth: () => void;
  onImportComplete: () => Promise<void>;
}

export const BulkImportScreen: React.FC<BulkImportScreenProps> = ({
  onBack,
  userId,
  proofVideos,
  onOpenAuth,
  onImportComplete,
}) => {
  const { t } = useLanguage();
  const { getEffectiveLevel } = useCommunityLevels();

  const [rawText, setRawText] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeProgress, setAnalyzeProgress] = useState<{ done: number; total: number } | null>(
    null
  );
  const [rows, setRows] = useState<BulkImportRow[] | null>(null);
  const [rowSearch, setRowSearch] = useState<Record<string, string>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState<{ done: number; total: number } | null>(
    null
  );
  const [addedRowIds, setAddedRowIds] = useState<Set<string>>(() => new Set());
  const [importResult, setImportResult] = useState<{
    added: number;
    failed: number;
    failedItems: string[];
  } | null>(null);

  const existingProofUrlMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const [trickId, video] of proofVideos.entries()) {
      map.set(trickId, video.video_url);
    }
    return map;
  }, [proofVideos]);

  const counts = useMemo(() => {
    if (!rows) return { ready: 0, choose: 0, skipped: 0 };
    let ready = 0;
    let choose = 0;
    let skipped = 0;
    for (const r of rows) {
      if (addedRowIds.has(r.rowId)) continue;
      if (r.confidence === 'rejected' || r.confidence === 'duplicate') {
        skipped++;
      } else if (r.selectedTrickId !== null) {
        ready++;
      } else {
        choose++;
      }
    }
    return { ready, choose, skipped };
  }, [rows, addedRowIds]);

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setImportResult(null);
    setAddedRowIds(new Set());

    const links = parseBulkLinksInput(rawText);
    if (links.length === 0) {
      setErrorMsg(t.bulkImport.emptyLinksError);
      return;
    }
    if (links.length > MAX_BULK_LINKS) {
      setErrorMsg(t.bulkImport.maxLinksError(MAX_BULK_LINKS));
      return;
    }

    setAnalyzing(true);
    setAnalyzeProgress({ done: 0, total: links.length });
    try {
      const analyzed = await analyzeBulkLinks(links, existingProofUrlMap, (done, total) => {
        setAnalyzeProgress({ done, total });
      });
      setRows(analyzed);
    } catch {
      setErrorMsg(t.proofVideos.saveError);
    } finally {
      setAnalyzing(false);
      setAnalyzeProgress(null);
    }
  };

  const updateRowTrick = (rowId: string, trickId: number | null) => {
    setRows((prev) =>
      prev
        ? prev.map((r) => {
            if (r.rowId !== rowId) return r;
            const existingUrl =
              trickId !== null ? existingProofUrlMap.get(trickId) : undefined;
            const isDup =
              Boolean(existingUrl) &&
              normalizeUrlForDuplicateCheck(existingUrl!) ===
                normalizeUrlForDuplicateCheck(r.resolvedUrl);
            return {
              ...r,
              selectedTrickId: trickId,
              confidence: isDup
                ? 'duplicate'
                : r.confidence === 'duplicate'
                ? 'choose'
                : r.confidence,
            };
          })
        : null
    );
  };

  const removeRow = (rowId: string) => {
    setRows((prev) => (prev ? prev.filter((r) => r.rowId !== rowId) : null));
  };

  const handleConfirmImport = async () => {
    if (!rows || importing) return;
    const readyRows = rows.filter(
      (r) =>
        !addedRowIds.has(r.rowId) &&
        r.confidence !== 'rejected' &&
        r.confidence !== 'duplicate' &&
        r.selectedTrickId !== null
    );
    if (readyRows.length === 0) return;

    setImporting(true);
    setErrorMsg(null);
    setImportProgress({ done: 0, total: readyRows.length });

    let added = 0;
    let failed = 0;
    const succeededRowIds: string[] = [];
    const failedItems: string[] = [];
    const succeededBatchItems: Array<{
      trickName: string;
      trickStance: string;
      effectiveLevel: number;
      videoUrl: string;
      startSeconds: number | null;
      endSeconds: number | null;
    }> = [];

    for (let i = 0; i < readyRows.length; i++) {
      const row = readyRows[i];
      const trick = row.selectedTrickId ? trickById.get(row.selectedTrickId) : undefined;
      if (!trick) {
        failed++;
        failedItems.push(row.title || row.resolvedUrl);
        setImportProgress({ done: i + 1, total: readyRows.length });
        continue;
      }

      try {
        const startSec = parseTimestampToSeconds(row.startInput);
        const endSec = parseTimestampToSeconds(row.endInput);
        const effLvl = getEffectiveLevel(trick);

        const saved = await submitTrickVideo({
          trick,
          effectiveLevel: effLvl,
          rawUrl: row.resolvedUrl,
          videoType: 'proof',
          startSeconds: startSec,
          endSeconds: endSec,
          skipNotification: true,
        });
        added++;
        succeededRowIds.push(row.rowId);
        succeededBatchItems.push({
          trickName: trick.name,
          trickStance: trick.stance,
          effectiveLevel: effLvl,
          videoUrl: saved.video_url,
          startSeconds: startSec,
          endSeconds: endSec,
        });
      } catch {
        failed++;
        failedItems.push(`${trick.name} (${row.resolvedUrl})`);
      }

      setImportProgress({ done: i + 1, total: readyRows.length });
    }

    if (succeededRowIds.length > 0) {
      setAddedRowIds((prev) => {
        const next = new Set(prev);
        for (const id of succeededRowIds) next.add(id);
        return next;
      });
    }

    if (succeededBatchItems.length > 0) {
      await sendBulkImportGroupedEmail(succeededBatchItems);
      await onImportComplete();
    }

    setImporting(false);
    setImportProgress(null);
    setImportResult({ added, failed, failedItems });
  };

  if (!userId) {
    return (
      <div className="w-full flex flex-col items-center p-6">
        <div className="w-full max-w-[760px] flex items-center justify-between mb-6">
          <button
            onClick={onBack}
            className="px-3.5 py-2 rounded-lg border border-border bg-card text-muted-foreground text-sm hover:border-primary hover:text-primary"
          >
            ← {t.common.back}
          </button>
          <h2 className="text-xl font-extrabold text-foreground">{t.bulkImport.title}</h2>
          <div className="w-[72px]" />
        </div>
        <div className="w-full max-w-[760px] bg-card border border-border rounded-2xl p-8 text-center flex flex-col items-center gap-4">
          <span className="text-4xl">📥</span>
          <p className="text-sm text-muted-foreground max-w-md">{t.bulkImport.signInDesc}</p>
          <button
            onClick={onOpenAuth}
            className="px-6 py-3 rounded-xl bg-primary text-black font-bold text-sm hover:opacity-90"
          >
            {t.common.signInOrRegister}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full flex flex-col items-center p-6">
      <div className="w-full max-w-[820px] flex items-center justify-between mb-5">
        <button
          onClick={onBack}
          className="px-3.5 py-2 rounded-lg border border-border bg-card text-muted-foreground text-sm hover:border-primary hover:text-primary"
        >
          ← {t.common.back}
        </button>
        <h2 className="text-lg sm:text-xl font-extrabold text-foreground">
          {t.bulkImport.title}
        </h2>
        <div className="w-[72px]" />
      </div>

      <div className="w-full max-w-[820px] flex flex-col gap-4">
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          {t.bulkImport.subtitle}
        </p>

        {errorMsg && (
          <div className="p-3 rounded-xl border border-miss/40 bg-miss/10 text-miss text-xs font-medium">
            {errorMsg}
          </div>
        )}

        {importResult && (importResult.added > 0 || importResult.failed > 0) && (
          <div
            className={`p-4 rounded-xl border text-sm font-semibold flex flex-col gap-2 ${
              importResult.failed === 0
                ? 'border-hit/40 bg-hit/10 text-hit'
                : importResult.added > 0
                ? 'border-amber-400/50 bg-amber-400/10 text-amber-200'
                : 'border-miss/40 bg-miss/10 text-miss'
            }`}
          >
            <span>
              {importResult.failed === 0
                ? t.bulkImport.resultSuccess(importResult.added)
                : importResult.added > 0
                ? t.bulkImport.resultPartial(importResult.added, importResult.failed)
                : t.bulkImport.resultAllFailed(importResult.failed)}
            </span>
            {importResult.failedItems.length > 0 && (
              <ul className="list-disc pl-5 text-xs font-normal space-y-0.5">
                {importResult.failedItems.map((item, idx) => (
                  <li key={idx} className="break-all">
                    {item}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {!rows ? (
          <form
            onSubmit={handleAnalyze}
            className="bg-card border border-border rounded-2xl p-5 flex flex-col gap-3"
          >
            <textarea
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={t.bulkImport.textareaPlaceholder}
              rows={8}
              className="w-full bg-surface2 border border-border rounded-xl p-3 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary outline-none resize-y font-mono"
            />
            <button
              type="submit"
              disabled={analyzing}
              className="self-start px-5 py-2.5 rounded-xl bg-primary text-black text-sm font-extrabold hover:opacity-90 disabled:opacity-50"
            >
              {analyzing && analyzeProgress
                ? t.bulkImport.analyzingProgress(analyzeProgress.done, analyzeProgress.total)
                : t.bulkImport.analyzeButton}
            </button>
          </form>
        ) : (
          <>
            {/* Summary & Actions Bar */}
            <div className="bg-card border border-border rounded-2xl p-4 flex items-center justify-between gap-3 flex-wrap">
              <div className="flex flex-col gap-0.5">
                <span className="text-xs font-bold text-foreground">
                  {t.bulkImport.summaryLine(counts.ready, counts.choose, counts.skipped)}
                </span>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  disabled={importing}
                  onClick={() => {
                    setRows(null);
                    setRawText('');
                    setAddedRowIds(new Set());
                    setImportResult(null);
                    setErrorMsg(null);
                  }}
                  className="px-3.5 py-2 rounded-xl border border-border bg-surface2 text-xs font-semibold text-muted-foreground hover:text-foreground disabled:opacity-50"
                >
                  {t.bulkImport.backToPaste}
                </button>
                {importResult &&
                importResult.added > 0 &&
                counts.ready === 0 &&
                !importing ? (
                  <button
                    type="button"
                    onClick={onBack}
                    className="px-5 py-2 rounded-xl bg-[#A3FF12] text-black text-xs font-extrabold hover:opacity-90"
                  >
                    {t.bulkImport.doneButton}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={importing || counts.ready === 0}
                    onClick={handleConfirmImport}
                    className="px-4 py-2 rounded-xl bg-[#A3FF12] text-black text-xs font-extrabold hover:opacity-90 disabled:opacity-50"
                  >
                    {importing && importProgress
                      ? t.bulkImport.importingProgress(importProgress.done, importProgress.total)
                      : t.bulkImport.confirmButton(counts.ready)}
                  </button>
                )}
              </div>
            </div>

            {/* Review Rows */}
            <div className="flex flex-col gap-3">
              {rows.map((row) => {
                const isAdded = addedRowIds.has(row.rowId);
                const isSkipped =
                  row.confidence === 'rejected' || row.confidence === 'duplicate';
                const needsSelection = !isAdded && !isSkipped && row.selectedTrickId === null;
                const q = (rowSearch[row.rowId] || '').trim().toLowerCase();
                const matchingTricks = q
                  ? TRICKS_DATA.filter(
                      (tr) =>
                        tr.name.toLowerCase().includes(q) ||
                        tr.stance.toLowerCase().includes(q)
                    ).slice(0, 60)
                  : TRICKS_DATA.slice(0, 80);

                const selectedTrick = row.selectedTrickId
                  ? trickById.get(row.selectedTrickId)
                  : undefined;

                // Ensure currently selected trick is always present in dropdown options
                const options =
                  selectedTrick && !matchingTricks.some((x) => x.id === selectedTrick.id)
                    ? [selectedTrick, ...matchingTricks]
                    : matchingTricks;

                const badgeLabel = isAdded
                  ? `✅ ${t.bulkImport.badgeAdded}`
                  : row.confidence === 'name'
                  ? t.bulkImport.badgeName
                  : row.confidence === 'duplicate'
                  ? t.bulkImport.badgeDuplicate
                  : row.confidence === 'rejected'
                  ? t.bulkImport.badgeRejected
                  : t.bulkImport.badgeChoose;

                const badgeClass =
                  isAdded || row.confidence === 'name'
                    ? 'border-hit/40 bg-hit/10 text-hit'
                    : needsSelection
                    ? 'border-amber-400/50 bg-amber-400/10 text-amber-300'
                    : 'border-miss/40 bg-miss/10 text-miss';

                return (
                  <div
                    key={row.rowId}
                    className={`bg-card border rounded-2xl p-3.5 flex flex-col gap-2.5 ${
                      isAdded
                        ? 'border-hit/35 opacity-80'
                        : needsSelection
                        ? 'border-amber-400/60'
                        : isSkipped
                        ? 'border-miss/40 opacity-75'
                        : 'border-border'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      {row.thumbnailUrl && (
                        <img
                          src={row.thumbnailUrl}
                          alt=""
                          className="w-20 h-14 rounded-lg object-cover border border-border shrink-0"
                        />
                      )}
                      <div className="flex flex-col gap-1 min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className={`text-[0.65rem] font-bold px-2 py-0.5 rounded-full border ${badgeClass}`}
                            >
                              {badgeLabel}
                            </span>
                            {isAdded && selectedTrick && (
                              <span className="text-xs font-bold text-foreground">
                                {selectedTrick.name} ({selectedTrick.stance})
                              </span>
                            )}
                            {row.dayLabel && (
                              <span className="text-[0.65rem] font-semibold px-2 py-0.5 rounded-full border border-border bg-surface2 text-muted-foreground">
                                📅 {row.dayLabel}
                              </span>
                            )}
                          </div>
                          {!isAdded && (
                            <button
                              type="button"
                              onClick={() => removeRow(row.rowId)}
                              className="text-xs text-muted-foreground hover:text-miss px-1.5"
                              title={t.bulkImport.removeRow}
                            >
                              ✕
                            </button>
                          )}
                        </div>
                        {row.title && (
                          <span className="text-xs font-bold text-foreground line-clamp-1">
                            {row.title}
                          </span>
                        )}
                        <span className="text-[0.7rem] text-muted-foreground truncate">
                          {row.resolvedUrl}
                        </span>
                      </div>
                    </div>

                    {!isAdded && row.confidence === 'rejected' && (
                      <div className="text-xs text-miss bg-miss/10 border border-miss/30 rounded-lg px-3 py-1.5">
                        {row.rejectReason === 'STORY_NOT_ALLOWED'
                          ? t.proofVideos.storyNotAllowedError
                          : t.proofVideos.invalidUrlError}
                      </div>
                    )}

                    {!isAdded && row.confidence !== 'rejected' && (
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                        <input
                          type="text"
                          value={rowSearch[row.rowId] || ''}
                          onChange={(e) =>
                            setRowSearch((prev) => ({
                              ...prev,
                              [row.rowId]: e.target.value,
                            }))
                          }
                          placeholder={t.bulkImport.searchTrickPlaceholder}
                          className="px-2.5 py-1.5 rounded-lg border border-border bg-surface2 text-foreground text-xs outline-none focus:border-primary"
                        />
                        <select
                          value={row.selectedTrickId ?? ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            updateRowTrick(row.rowId, val ? Number(val) : null);
                          }}
                          className="sm:col-span-1 px-2.5 py-1.5 rounded-lg border border-border bg-surface2 text-foreground text-xs outline-none focus:border-primary"
                        >
                          <option value="">{t.bulkImport.selectTrickPlaceholder}</option>
                          {options.map((tr) => (
                            <option key={tr.id} value={tr.id}>
                              #{tr.id} · {tr.name} ({tr.stance})
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={row.startInput}
                          onChange={(e) =>
                            setRows((prev) =>
                              prev
                                ? prev.map((x) =>
                                    x.rowId === row.rowId
                                      ? { ...x, startInput: e.target.value }
                                      : x
                                  )
                                : null
                            )
                          }
                          placeholder={t.proofVideos.startTimeLabel}
                          className="px-2.5 py-1.5 rounded-lg border border-border bg-surface2 text-foreground text-xs outline-none focus:border-primary"
                        />
                        <input
                          type="text"
                          value={row.endInput}
                          onChange={(e) =>
                            setRows((prev) =>
                              prev
                                ? prev.map((x) =>
                                    x.rowId === row.rowId
                                      ? { ...x, endInput: e.target.value }
                                      : x
                                  )
                                : null
                            )
                          }
                          placeholder={t.proofVideos.endTimeLabel}
                          className="px-2.5 py-1.5 rounded-lg border border-border bg-surface2 text-foreground text-xs outline-none focus:border-primary"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
