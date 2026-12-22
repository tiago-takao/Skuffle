import React, { useState } from 'react';
import { TRICKS_DATA, type TrickItem } from '../data/tricks';
import type { SavedGameRecord } from '../data/savedGames';

const SKATE = ['S', 'K', 'A', 'T', 'E'];
const trickById = new Map<number, TrickItem>(TRICKS_DATA.map((t) => [t.id, t]));

const formatDate = (iso: string): string => {
  try {
    return new Date(iso).toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
};

interface SavedGamesScreenProps {
  games: SavedGameRecord[];
  onResume: (game: SavedGameRecord) => void;
  onDelete: (id: string) => void;
  onBack: () => void;
}

export const SavedGamesScreen: React.FC<SavedGamesScreenProps> = ({
  games,
  onResume,
  onDelete,
  onBack,
}) => {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  return (
    <div className="w-full flex flex-col items-center min-h-screen p-6">
      <div className="w-full max-w-[720px] flex items-center justify-between mb-6">
        <button
          onClick={onBack}
          className="px-3.5 py-2 rounded-lg border-[1.5px] border-border bg-card text-muted-foreground text-[0.82rem] font-medium hover:border-primary hover:text-primary transition-all"
        >
          ← Voltar
        </button>
        <h1 className="text-xl font-extrabold tracking-[-0.4px]">
          Games <span className="text-primary">salvos</span>
        </h1>
        <div className="w-[76px]" />
      </div>

      {confirmDeleteId && (
        <div
          className="fixed inset-0 bg-black/75 z-[100] flex items-center justify-center p-4 backdrop-blur-[4px]"
          onClick={() => setConfirmDeleteId(null)}
        >
          <div
            className="bg-card border border-border rounded-2xl w-full max-w-[360px] p-6 flex flex-col gap-4 animate-modal-in"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-foreground">Excluir este game salvo?</h3>
            <p className="text-xs text-muted-foreground">
              Essa ação remove a partida salva deste aparelho e não pode ser desfeita.
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="py-2.5 rounded-xl border border-border bg-surface2 text-foreground text-sm font-semibold hover:border-primary"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  onDelete(confirmDeleteId);
                  setConfirmDeleteId(null);
                }}
                className="py-2.5 rounded-xl bg-miss text-white text-sm font-bold hover:opacity-90"
              >
                Excluir
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="w-full max-w-[720px] flex flex-col gap-3">
        {games.length === 0 ? (
          <div className="bg-card border border-border rounded-2xl p-8 text-center flex flex-col items-center gap-2">
            <span className="text-3xl">💾</span>
            <p className="text-sm font-bold text-foreground">Nenhum game salvo</p>
            <p className="text-xs text-muted-foreground max-w-sm">
              Ao sair de uma partida Solo ou Local em andamento, escolha &quot;Salvar e sair&quot; para retomá-la depois aqui.
            </p>
          </div>
        ) : (
          games.map((g) => {
            const isSolo = g.mode === 'solo';
            const currentTrickId = isSolo
              ? g.solo?.currentTrickId ?? null
              : g.local?.snapshot.currentTrickId ?? null;
            const currentTrick =
              currentTrickId !== null ? trickById.get(currentTrickId) ?? null : null;

            return (
              <div
                key={g.id}
                className="bg-card border-[1.5px] border-border rounded-2xl p-4 flex flex-col gap-3"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[0.68rem] font-bold uppercase tracking-[0.08em] px-2.5 py-0.5 rounded-full border ${
                        isSolo
                          ? 'border-insane/50 bg-insane/10 text-insane'
                          : 'border-primary/50 bg-primary/10 text-primary'
                      }`}
                    >
                      {isSolo ? 'Solo' : 'Local'}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      Salvo em {formatDate(g.savedAt)}
                    </span>
                  </div>
                  <span className="text-xs font-semibold text-muted-foreground">
                    {isSolo
                      ? `${g.solo?.stats.rolled ?? 0}/${g.solo?.totalTricks ?? 0} manobras`
                      : `Rodada ${g.local?.snapshot.round ?? 1}`}
                  </span>
                </div>

                {isSolo && g.solo ? (
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-foreground font-semibold">Letras:</span>
                    <span className={g.solo.letters.length > 0 ? 'text-miss font-bold' : 'text-hit font-semibold'}>
                      {g.solo.letters.length > 0 ? g.solo.letters.join('.') : 'Limpo (0)'}
                    </span>
                    <span className="text-muted-foreground">
                      · {g.solo.stats.hit} acertos · {g.solo.stats.missed} erros
                    </span>
                  </div>
                ) : g.local ? (
                  <div className="flex flex-wrap gap-2">
                    {g.local.snapshot.players.map((p) => {
                      const label =
                        p.letters === 0 ? '0' : SKATE.slice(0, p.letters).join('.');
                      return (
                        <span
                          key={p.id}
                          className={`text-xs px-2.5 py-1 rounded-lg border bg-surface2 ${
                            p.letters >= 5
                              ? 'border-miss/40 text-miss line-through opacity-75'
                              : p.letters === 4
                                ? 'border-miss/50 text-miss font-bold'
                                : 'border-border text-foreground'
                          }`}
                        >
                          {p.name}: <span className="font-bold">{label}</span>
                        </span>
                      );
                    })}
                  </div>
                ) : null}

                {currentTrick && (
                  <div className="text-xs text-muted-foreground">
                    Manobra atual: <span className="text-foreground font-semibold">{currentTrick.name}</span>
                  </div>
                )}

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onResume(g)}
                    className="flex-1 py-2.5 rounded-xl bg-primary text-primary-foreground text-xs font-bold hover:opacity-90 transition-all"
                  >
                    ▶ Retomar
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(g.id)}
                    className="px-3.5 py-2.5 rounded-xl border border-border bg-surface2 text-muted-foreground text-xs font-semibold hover:border-miss hover:text-miss transition-all"
                  >
                    Excluir
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
