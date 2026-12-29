import React, { useMemo, useState } from 'react';
import { TrickVideoButtons } from './TrickVideoButtons';
import { VideoEmbedCard } from './VideoEmbedCard';
import {
  CommunityLevelBadge,
  TrickLevelVoteControl,
  TrickReportDescriptionControl,
} from './TrickCommunityControls';
import {
  FAMILIES,
  LEVELS,
  LEVEL_STYLES,
  STANCES,
  TRICKS_DATA,
  type TrickFamily,
  type TrickItem,
  type TrickLevel,
  type TrickStance,
} from '../data/tricks';
import type { UserProofVideo } from '../data/trickVideos';
import { useCommunityLevels } from '../data/communityLevels';
import { useLanguage } from '../i18n';

interface DeckViewProps {
  title: string;
  subtitle?: string;
  landedIds: Set<number>;
  unverifiedIds?: Set<number>;
  proofVideos?: Map<number, UserProofVideo>;
  consistencyVideos?: Map<number, UserProofVideo>;
  trickPercentages?: Map<number, number>;
  loading?: boolean;
  errorMsg?: string | null;
  readOnly?: boolean;
  busyTrickId?: number | null;
  onToggleTrick?: (trickId: number) => void;
  onOpenTrickDetail?: (trick: TrickItem) => void;
  onOpenBulkImport?: () => void;
  onShareDeck?: () => void;
  onBack: () => void;
  isLoggedIn?: boolean;
  onOpenAuth?: () => void;
  embedded?: boolean;
}

export const DeckView: React.FC<DeckViewProps> = ({
  title,
  subtitle,
  landedIds,
  unverifiedIds,
  proofVideos,
  consistencyVideos,
  trickPercentages,
  loading = false,
  errorMsg = null,
  readOnly = false,
  busyTrickId = null,
  onToggleTrick,
  onOpenTrickDetail,
  onOpenBulkImport,
  onShareDeck,
  onBack,
  isLoggedIn = true,
  onOpenAuth = () => {},
  embedded = false,
}) => {
  const { t, formatNumber, getLevelName, getFamilyLabel, getTrickDescription } = useLanguage();
  const { getEffectiveLevel, tricksByEffectiveLevel } = useCommunityLevels();
  const [search, setSearch] = useState('');
  const [selectedLevel, setSelectedLevel] = useState<TrickLevel | 'all'>('all');
  const [selectedStance, setSelectedStance] = useState<TrickStance | 'all'>('all');
  const [selectedFamily, setSelectedFamily] = useState<TrickFamily | 'all'>('all');

  const landedTricks = useMemo(
    () => TRICKS_DATA.filter((item) => landedIds.has(item.id)),
    [landedIds]
  );

  const unverifiedTricks = useMemo(
    () =>
      unverifiedIds && unverifiedIds.size > 0
        ? TRICKS_DATA.filter((item) => unverifiedIds.has(item.id))
        : [],
    [unverifiedIds]
  );

  const pendingOrRejectedItems = useMemo(() => {
    if (readOnly) return [];
    const list: Array<{ trick: TrickItem; video: UserProofVideo }> = [];
    const seen = new Set<number>();
    const checkMap = (m?: Map<number, UserProofVideo>) => {
      if (!m) return;
      for (const [trickId, video] of m.entries()) {
        if (landedIds.has(trickId) || seen.has(trickId)) continue;
        if (video.status === 'pending' || video.status === 'rejected') {
          const trick = TRICKS_DATA.find((x) => x.id === trickId);
          if (trick) {
            seen.add(trickId);
            list.push({ trick, video });
          }
        }
      }
    };
    checkMap(consistencyVideos);
    checkMap(proofVideos);
    return list;
  }, [readOnly, landedIds, proofVideos, consistencyVideos]);

  const landedByLevel = useMemo(() => {
    const map: Record<TrickLevel, number> = {
      1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0,
    };
    for (const item of landedTricks) {
      map[getEffectiveLevel(item)]++;
    }
    return map;
  }, [landedTricks, getEffectiveLevel]);

  const filteredLanded = useMemo(() => {
    const q = search.trim().toLowerCase();
    return landedTricks.filter((item) => {
      if (selectedLevel !== 'all' && getEffectiveLevel(item) !== selectedLevel) return false;
      if (selectedStance !== 'all' && item.stance !== selectedStance) return false;
      if (selectedFamily !== 'all' && item.family !== selectedFamily) return false;
      if (q && !item.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [landedTricks, search, selectedLevel, selectedStance, selectedFamily, getEffectiveLevel]);

  const totalPct =
    TRICKS_DATA.length > 0
      ? Math.round((landedTricks.length / TRICKS_DATA.length) * 1000) / 10
      : 0;

  return (
    <div className={embedded ? 'w-full flex flex-col items-center' : 'w-full flex flex-col items-center p-6'}>
      {!embedded && (
        <div className="w-full max-w-[760px] flex items-center justify-between mb-6">
          <button
            onClick={onBack}
            className="px-3.5 py-2 rounded-lg border border-border bg-card text-muted-foreground text-sm hover:border-primary hover:text-primary transition-all"
          >
            ← {t.common.back}
          </button>
          <div className="text-center">
            <h2 className="text-xl font-extrabold text-foreground">{title}</h2>
            {subtitle && <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>}
          </div>
          <div className="w-[72px]" />
        </div>
      )}

      <div className="w-full max-w-[760px] flex flex-col gap-5">
        {errorMsg && (
          <div className="p-3.5 rounded-xl border border-miss/40 bg-miss/10 text-miss text-sm">
            <strong>{t.common.errorPrefix}</strong> {errorMsg}
          </div>
        )}

        {!readOnly && (onOpenBulkImport || onShareDeck) && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {onOpenBulkImport && (
              <button
                type="button"
                onClick={onOpenBulkImport}
                className="w-full py-3 px-4 rounded-2xl border-[1.5px] border-primary/50 bg-primary/10 text-primary text-sm font-bold hover:bg-primary/20 transition-all flex items-center justify-center gap-2"
              >
                <span>📥</span>
                <span>{t.bulkImport.buttonLabel}</span>
              </button>
            )}
            {onShareDeck && (
              <button
                type="button"
                onClick={onShareDeck}
                className="w-full py-3 px-4 rounded-2xl border-[1.5px] border-[#A3FF12]/50 bg-[#A3FF12]/10 text-[#A3FF12] text-sm font-bold hover:bg-[#A3FF12]/20 transition-all flex items-center justify-center gap-2"
              >
                <span>🖼️</span>
                <span>{t.campaign.shareDeckButton}</span>
              </button>
            )}
          </div>
        )}

        {/* Total Summary */}
        <div className="bg-card border border-border rounded-2xl p-5 flex flex-col gap-3">
          <div className="flex items-end justify-between gap-2">
            <div>
              <div className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                {t.deck.totalTitle}
              </div>
              <div className="text-3xl font-black text-foreground mt-1">
                <span className="text-hit">{formatNumber(landedTricks.length)}</span>
                <span className="text-base font-semibold text-muted-foreground">
                  {t.deck.tricksSuffix(TRICKS_DATA.length)}
                </span>
              </div>
            </div>
            <span className="text-sm font-bold text-[#A3FF12]">{totalPct}%</span>
          </div>
          <div className="w-full h-2.5 bg-surface2 rounded-full overflow-hidden">
            <div
              className="h-full bg-hit rounded-full transition-all duration-500"
              style={{ width: `${Math.min(100, (landedTricks.length / TRICKS_DATA.length) * 100)}%` }}
            />
          </div>
          {trickPercentages && trickPercentages.size > 0 && (() => {
            let maxPct = 0;
            for (const p of trickPercentages.values()) {
              if (p > maxPct) maxPct = p;
            }
            let countAtMax = 0;
            for (const p of trickPercentages.values()) {
              if (p === maxPct) countAtMax++;
            }
            if (maxPct <= 0 || countAtMax <= 0) return null;
            return (
              <div className="text-xs text-muted-foreground flex items-center justify-between pt-1">
                <span>{t.campaign.shareDeckBestConsistencyLabel}</span>
                <span className="font-bold text-primary">
                  {maxPct}% · {t.campaign.shareDeckBestConsistencySub(countAtMax, maxPct)}
                </span>
              </div>
            );
          })()}
        </div>

        {/* 10 Levels Progress */}
        <div className="bg-card border border-border rounded-2xl p-5 flex flex-col gap-3">
          <div className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
            {t.deck.progressByLevel}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {LEVELS.map((lvl) => {
              const total = tricksByEffectiveLevel[lvl]?.length ?? 0;
              const done = landedByLevel[lvl];
              const pct = total > 0 ? (done / total) * 100 : 0;
              const style = LEVEL_STYLES[lvl];
              return (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setSelectedLevel(selectedLevel === lvl ? 'all' : lvl)}
                  className={`p-3 rounded-xl border bg-surface2 text-left transition-all ${
                    selectedLevel === lvl ? style.border : 'border-border hover:border-[#444]'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
                    <span className={`flex items-center gap-1.5 ${style.text}`}>
                      <span className={`w-2 h-2 rounded-full ${style.dot}`} />
                      {lvl}. {getLevelName(lvl)}
                    </span>
                    <span className="text-foreground">
                      {done}/{total}
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-card rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${style.dot}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Landed Tricks List & Filters */}
        <div className="bg-card border border-border rounded-2xl p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              {t.deck.landedListTitle(filteredLanded.length)}
            </span>
            {readOnly && (
              <span className="text-[0.7rem] text-muted-foreground px-2 py-0.5 rounded border border-border">
                {t.common.readOnly}
              </span>
            )}
          </div>

          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.deck.searchPlaceholder}
            className="w-full px-3.5 py-2 rounded-xl border border-border bg-surface2 text-foreground text-sm focus:border-primary outline-none"
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <select
              value={selectedLevel}
              onChange={(e) => {
                const v = e.target.value;
                setSelectedLevel(v === 'all' ? 'all' : (Number(v) as TrickLevel));
              }}
              className="px-2.5 py-2 rounded-lg border border-border bg-surface2 text-foreground text-xs focus:border-primary outline-none"
            >
              <option value="all">{t.deck.levelAll(LEVELS.length)}</option>
              {LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}. {getLevelName(lvl)} ({landedByLevel[lvl]}/{tricksByEffectiveLevel[lvl]?.length ?? 0})
                </option>
              ))}
            </select>

            <select
              value={selectedStance}
              onChange={(e) => setSelectedStance(e.target.value as TrickStance | 'all')}
              className="px-2.5 py-2 rounded-lg border border-border bg-surface2 text-foreground text-xs focus:border-primary outline-none"
            >
              <option value="all">{t.deck.stanceAll}</option>
              {STANCES.map((s) => (
                <option key={s} value={s}>
                  {t.stances[s]}
                </option>
              ))}
            </select>

            <select
              value={selectedFamily}
              onChange={(e) => setSelectedFamily(e.target.value as TrickFamily | 'all')}
              className="px-2.5 py-2 rounded-lg border border-border bg-surface2 text-foreground text-xs focus:border-primary outline-none"
            >
              <option value="all">{t.deck.familyAll(FAMILIES.length)}</option>
              {FAMILIES.map((f) => (
                <option key={f} value={f}>
                  {getFamilyLabel(f)}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <p className="text-center text-muted-foreground text-sm py-6">{t.deck.loadingDeck}</p>
          ) : filteredLanded.length === 0 ? (
            <p className="text-center text-muted-foreground text-sm py-6">
              {landedTricks.length === 0 ? t.deck.emptyDeck : t.deck.emptyFilter}
            </p>
          ) : (
            <div className="flex flex-col gap-2 max-h-[420px] overflow-y-auto pr-1">
              {filteredLanded.map((item) => {
                const effectiveLevel = getEffectiveLevel(item);
                const style = LEVEL_STYLES[effectiveLevel];
                const desc = getTrickDescription(item);
                const proof = proofVideos?.get(item.id);
                const consistency = consistencyVideos?.get(item.id);
                const pct = trickPercentages?.get(item.id) ?? 10;
                return (
                  <div
                    key={item.id}
                    className="flex flex-col gap-2.5 p-3 bg-surface2 rounded-xl border border-border"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-col min-w-0 gap-1.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold text-foreground">{item.name}</span>
                          <span className="text-[0.68rem] font-bold px-2 py-0.5 rounded-full border border-[#A3FF12]/50 bg-[#A3FF12]/10 text-[#A3FF12]">
                            {pct}%
                          </span>
                          {!readOnly && consistency?.status === 'pending' && (
                            <span className="text-[0.65rem] font-semibold px-2 py-0.5 rounded-full border border-amber-400/40 bg-amber-400/10 text-amber-300">
                              ⏳ {t.deckGame.statusPending}
                            </span>
                          )}
                          {!readOnly && consistency?.status === 'rejected' && (
                            <span className="text-[0.65rem] font-semibold px-2 py-0.5 rounded-full border border-miss/40 bg-miss/10 text-miss">
                              ✕ {t.deckGame.statusRejected}
                            </span>
                          )}
                        </div>
                        {!readOnly &&
                          consistency?.status === 'rejected' &&
                          consistency.rejection_reason && (
                            <span className="text-[0.7rem] text-miss">
                              {t.deckGame.rejectedReasonLabel(consistency.rejection_reason)}
                            </span>
                          )}
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className={`text-[0.68rem] font-semibold ${style.text}`}>
                            {effectiveLevel}. {getLevelName(effectiveLevel)}
                          </span>
                          <CommunityLevelBadge trick={item} compact />
                          <span className="text-[0.68rem] text-muted-foreground">
                            · {t.stances[item.stance]}
                          </span>
                          <span className="text-[0.68rem] text-muted-foreground">
                            · {getFamilyLabel(item.family)}
                          </span>
                        </div>
                        {desc && (
                          <p className="text-xs text-muted-foreground leading-relaxed">{desc}</p>
                        )}
                        <TrickReportDescriptionControl
                          trick={item}
                          isLoggedIn={isLoggedIn}
                          onOpenAuth={onOpenAuth}
                          compact
                          align="start"
                        />
                        <TrickLevelVoteControl
                          trick={item}
                          isLoggedIn={isLoggedIn}
                          onOpenAuth={onOpenAuth}
                          compact
                          align="start"
                        />
                        <div className="flex items-center gap-2 flex-wrap">
                          <TrickVideoButtons trick={item} compact align="start" />
                          {onOpenTrickDetail && (
                            <button
                              type="button"
                              onClick={() => onOpenTrickDetail(item)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#A3FF12]/40 bg-[#A3FF12]/10 text-[#A3FF12] text-[0.7rem] font-semibold hover:bg-[#A3FF12]/20 transition-all"
                            >
                              🎯 {t.deckGame.consistencyButton}
                            </button>
                          )}
                        </div>
                      </div>

                      {!readOnly && onToggleTrick && (
                        <button
                          type="button"
                          disabled={busyTrickId === item.id}
                          onClick={() => onToggleTrick(item.id)}
                          className="px-3 py-1.5 rounded-lg border border-hit/50 bg-hit/10 text-hit text-xs font-bold hover:bg-miss/10 hover:border-miss/50 hover:text-miss transition-all shrink-0 disabled:opacity-50"
                          title={t.deck.removeFromDeckTitle}
                        >
                          {busyTrickId === item.id ? '...' : t.deck.landedBadge}
                        </button>
                      )}
                    </div>

                    {proof && (
                      <VideoEmbedCard
                        videoUrl={proof.video_url}
                        platform={proof.platform}
                        startSeconds={proof.start_seconds}
                        endSeconds={proof.end_seconds}
                        compact
                      />
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Pending / Rejected videos not yet landed */}
        {!readOnly && pendingOrRejectedItems.length > 0 && (
          <div className="bg-card border border-border rounded-2xl p-5 flex flex-col gap-3">
            <div>
              <div className="text-xs font-bold uppercase tracking-[0.08em] text-amber-300">
                ⏳ {t.deckGame.pendingSectionTitle(pendingOrRejectedItems.length)}
              </div>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                {t.deckGame.pendingSectionDesc}
              </p>
            </div>
            <div className="flex flex-col gap-2 max-h-[260px] overflow-y-auto pr-1">
              {pendingOrRejectedItems.map(({ trick: item, video }) => {
                const eff = getEffectiveLevel(item);
                const st = LEVEL_STYLES[eff];
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 p-2.5 bg-surface2 rounded-xl border border-border"
                  >
                    <div className="flex flex-col min-w-0 gap-0.5">
                      <span className="text-sm font-semibold text-foreground truncate">
                        {item.name}
                      </span>
                      <span className={`text-[0.68rem] ${st.text}`}>
                        {eff}. {getLevelName(eff)} · {t.stances[item.stance]}
                      </span>
                      {video.status === 'rejected' && video.rejection_reason && (
                        <span className="text-[0.7rem] text-miss">
                          {t.deckGame.rejectedReasonLabel(video.rejection_reason)}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-[0.65rem] font-semibold px-2 py-0.5 rounded-full border ${
                          video.status === 'pending'
                            ? 'border-amber-400/40 bg-amber-400/10 text-amber-300'
                            : 'border-miss/40 bg-miss/10 text-miss'
                        }`}
                      >
                        {video.status === 'pending'
                          ? t.deckGame.statusPending
                          : t.deckGame.statusRejected}
                      </span>
                      {onOpenTrickDetail && (
                        <button
                          type="button"
                          onClick={() => onOpenTrickDetail(item)}
                          className="px-2.5 py-1 rounded-lg bg-primary text-black text-xs font-bold hover:opacity-90"
                        >
                          {t.deckGame.openToResubmit}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Unverified older marks (without proof link) */}
        {!readOnly && unverifiedTricks.length > 0 && (
          <div className="bg-card border border-amber-400/40 rounded-2xl p-5 flex flex-col gap-3">
            <div>
              <div className="text-xs font-bold uppercase tracking-[0.08em] text-amber-300">
                ⚠ {t.proofVideos.unverifiedBannerTitle(unverifiedTricks.length)}
              </div>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                {t.proofVideos.unverifiedBannerDesc}
              </p>
            </div>
            <div className="flex flex-col gap-2 max-h-[260px] overflow-y-auto pr-1">
              {unverifiedTricks.map((item) => {
                const eff = getEffectiveLevel(item);
                const st = LEVEL_STYLES[eff];
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 p-2.5 bg-surface2 rounded-xl border border-border"
                  >
                    <div className="flex flex-col min-w-0">
                      <span className="text-sm font-semibold text-foreground truncate">
                        {item.name}
                      </span>
                      <span className={`text-[0.68rem] ${st.text}`}>
                        {eff}. {getLevelName(eff)} · {t.stances[item.stance]}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[0.65rem] font-semibold px-2 py-0.5 rounded-full border border-amber-400/40 bg-amber-400/10 text-amber-300">
                        {t.proofVideos.unverifiedBadge}
                      </span>
                      {onOpenTrickDetail && (
                        <button
                          type="button"
                          onClick={() => onOpenTrickDetail(item)}
                          className="px-2.5 py-1 rounded-lg bg-primary text-black text-xs font-bold hover:opacity-90"
                        >
                          {t.proofVideos.addProofLink}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
