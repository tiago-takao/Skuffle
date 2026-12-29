import React, { useState } from 'react';
import type { TrickItem } from '../data/tricks';
import type { UserProofVideo } from '../data/trickVideos';
import type { DeckHubTab } from '../router';
import { useLanguage } from '../i18n';
import { DeckView } from './DeckView';
import { DeckGameScreen } from './DeckGameScreen';

interface DeckHubScreenProps {
  activeTab: DeckHubTab;
  onSelectTab: (tab: DeckHubTab) => void;
  onBack: () => void;
  userId: string | null;
  userEmail?: string;
  landedIds: Set<number>;
  unverifiedIds: Set<number>;
  proofVideos: Map<number, UserProofVideo>;
  consistencyVideos: Map<number, UserProofVideo>;
  trickPercentages: Map<number, number>;
  deckLoading: boolean;
  deckError: string | null;
  busyTrickId: number | null;
  isProfileComplete: boolean;
  initialGameId?: string | null;
  attentionCount?: number;
  onToggleTrick: (trickId: number) => void;
  onOpenTrickDetail: (trick: TrickItem) => void;
  onOpenBulkImport: () => void;
  onShareDeck?: () => void;
  onOpenCompleteProfile: () => void;
  onOpenAuth: () => void;
  onRegisterBackHandler?: (fn: (() => boolean) | null) => void;
  onInMatchChange?: (inMatch: boolean) => void;
}

export const DeckHubScreen: React.FC<DeckHubScreenProps> = ({
  activeTab,
  onSelectTab,
  onBack,
  userId,
  userEmail,
  landedIds,
  unverifiedIds,
  proofVideos,
  consistencyVideos,
  trickPercentages,
  deckLoading,
  deckError,
  busyTrickId,
  isProfileComplete,
  initialGameId = null,
  attentionCount = 0,
  onToggleTrick,
  onOpenTrickDetail,
  onOpenBulkImport,
  onShareDeck,
  onOpenCompleteProfile,
  onOpenAuth,
  onRegisterBackHandler,
  onInMatchChange,
}) => {
  const { t } = useLanguage();
  const [inMatch, setInMatch] = useState(false);

  const handleInMatchChange = (nextInMatch: boolean) => {
    setInMatch(nextInMatch);
    onInMatchChange?.(nextInMatch);
  };

  const tabs: Array<{ key: DeckHubTab; label: string; dot?: boolean }> = [
    { key: 'my-deck', label: t.deckHub.tabMyDeck },
    { key: 'battle', label: t.deckHub.tabBattle, dot: attentionCount > 0 },
    { key: 'ranking', label: t.deckHub.tabRanking },
    { key: 'history', label: t.deckHub.tabHistory },
  ];

  const controlledBattleTab: 'battles' | 'ranking' | 'history' =
    activeTab === 'ranking'
      ? 'ranking'
      : activeTab === 'history'
        ? 'history'
        : 'battles';

  const needsTricks = landedIds.size < 10;

  return (
    <div className="w-full flex flex-col items-center min-h-screen">
      {!inMatch && (
        <div className="sticky top-0 z-40 w-full bg-background/95 backdrop-blur-md border-b border-border flex flex-col items-center px-4 sm:px-6 pt-4 pb-3">
          <div className="w-full max-w-[760px] flex items-center justify-between mb-3">
            <button
              type="button"
              onClick={onBack}
              className="px-3.5 py-2 rounded-lg border border-border bg-card text-muted-foreground text-sm hover:border-primary hover:text-primary transition-all"
            >
              ← {t.common.back}
            </button>
            <h2 className="text-xl font-extrabold text-foreground">
              {t.deckHub.title}
            </h2>
            <div className="w-[72px]" />
          </div>

          <div className="w-full max-w-[760px] grid grid-cols-4 gap-1.5 p-1 bg-card border border-border rounded-xl">
            {tabs.map(({ key, label, dot }) => {
              const active = activeTab === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onSelectTab(key)}
                  className={`relative py-2.5 px-1.5 rounded-lg text-xs sm:text-sm font-bold transition-all truncate ${
                    active
                      ? 'bg-primary text-black'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <span>{label}</span>
                  {dot && !active && (
                    <span
                      aria-hidden="true"
                      className="inline-block w-2 h-2 rounded-full bg-amber-400 ml-1 align-middle"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div
        className={`w-full flex flex-col items-center ${
          inMatch ? '' : 'px-4 sm:px-6 pt-4 pb-8'
        }`}
      >
        {/* Aba Meu Deck (mantida montada para não perder busca/filtros) */}
        <div className={activeTab === 'my-deck' && !inMatch ? 'w-full flex flex-col items-center gap-4' : 'hidden'}>
          {!userId ? (
            <div className="w-full max-w-[760px] bg-card border border-border rounded-2xl p-8 text-center flex flex-col items-center gap-4">
              <span className="text-4xl">🛹</span>
              <h3 className="text-lg font-bold text-foreground">{t.deck.signInTitle}</h3>
              <p className="text-sm text-muted-foreground max-w-md">{t.deck.signInDesc}</p>
              <button
                type="button"
                onClick={onOpenAuth}
                className="px-6 py-3 rounded-xl bg-primary text-primary-foreground font-bold text-sm hover:opacity-90 transition-all"
              >
                {t.common.signInOrRegister}
              </button>
            </div>
          ) : (
            <>
              {(needsTricks || !isProfileComplete) && (
                <div className="w-full max-w-[760px] bg-card border border-amber-400/40 rounded-2xl p-4 flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex flex-col gap-0.5 text-xs">
                    {needsTricks && (
                      <span className="font-bold text-amber-300">
                        ⚔️ {t.deckHub.progressToBattle(landedIds.size)}
                      </span>
                    )}
                    {!isProfileComplete && (
                      <span className="text-muted-foreground">
                        {t.identity.battleGateReason}
                      </span>
                    )}
                  </div>
                  {!isProfileComplete && (
                    <button
                      type="button"
                      onClick={onOpenCompleteProfile}
                      className="px-3.5 py-2 rounded-xl bg-amber-400 text-black text-xs font-extrabold hover:opacity-90 shrink-0"
                    >
                      {t.identity.completeNowButton}
                    </button>
                  )}
                </div>
              )}

              <DeckView
                embedded
                title={t.deck.myDeckTitle}
                subtitle={userEmail}
                landedIds={landedIds}
                unverifiedIds={unverifiedIds}
                proofVideos={proofVideos}
                consistencyVideos={consistencyVideos}
                trickPercentages={trickPercentages}
                loading={deckLoading}
                errorMsg={deckError}
                busyTrickId={busyTrickId}
                onToggleTrick={onToggleTrick}
                onOpenTrickDetail={onOpenTrickDetail}
                onOpenBulkImport={onOpenBulkImport}
                onShareDeck={onShareDeck}
                onBack={onBack}
              />
            </>
          )}
        </div>

        {/* Abas Batalha / Ranking / Histórico (ou sala da partida ativa) */}
        <div className={activeTab !== 'my-deck' || inMatch ? 'w-full flex flex-col items-center' : 'hidden'}>
          <DeckGameScreen
            embedded
            controlledTab={controlledBattleTab}
            onInMatchChange={handleInMatchChange}
            onBack={() => onSelectTab('my-deck')}
            userId={userId}
            landedIds={landedIds}
            trickPercentages={trickPercentages}
            initialGameId={initialGameId}
            isProfileComplete={isProfileComplete}
            onOpenCompleteProfile={onOpenCompleteProfile}
            onOpenAuth={onOpenAuth}
            onGoToDeck={() => onSelectTab('my-deck')}
            onRegisterBackHandler={onRegisterBackHandler}
          />
        </div>
      </div>
    </div>
  );
};
