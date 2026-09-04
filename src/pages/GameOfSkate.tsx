import React, { useState, useRef, useEffect } from 'react';
import { TRICKS, CAT_LABELS, CAT_COLORS, getPool, type TrickItem, CategoryKey } from '@/data/tricks';
import { Header } from '@/components/Header';
import { SkateLetters } from '@/components/SkateLetters';
import { CategoryBadge } from '@/components/CategoryBadge';
import { triggerHaptic } from '@/services/haptics';
import { storageService, SavedSoloMatch, SavedMultiMatch } from '@/services/storage';
import confetti from 'canvas-confetti';
import { 
  Trophy, 
  Check, 
  X as XIcon, 
  Users, 
  User, 
  RotateCcw, 
  Play, 
  AlertTriangle, 
  Plus, 
  Trash2, 
  Dices,
  ChevronRight,
  Save,
  Clock,
  PlayCircle
} from 'lucide-react';

const CATEGORIES = Object.keys(TRICKS) as CategoryKey[];
const SKATE = ['S', 'K', 'A', 'T', 'E'];

type GameMode = 'solo' | 'multiplayer';
type SoloPhase = 'setup' | 'idle' | 'spinning' | 'judging' | 'second-chance' | 'gameover' | 'win';
type MultiPhase = 'setup' | 'idle' | 'spinning' | 'judging' | 'gameover';

interface Player {
  id: string;
  name: string;
  letters: string[];
  isEliminated: boolean;
}

interface MultiHistoryItem {
  trick: TrickItem;
  results: { playerName: string; result: 'hit' | 'miss'; letterEarned?: string }[];
}

export const GameOfSkate: React.FC<{
  onBack: () => void;
  onOpenTrickList: () => void;
  onOpenDonate: () => void;
}> = ({
  onBack,
  onOpenTrickList,
  onOpenDonate,
}) => {
  const [mode, setMode] = useState<GameMode>('solo');
  const [activeFilters, setActiveFilters] = useState<Set<CategoryKey>>(new Set(CATEGORIES));
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [showExitConfirmModal, setShowExitConfirmModal] = useState(false);

  // Saved Games in Storage
  const [savedSoloGame, setSavedSoloGame] = useState<SavedSoloMatch | null>(null);
  const [savedMultiGame, setSavedMultiGame] = useState<SavedMultiMatch | null>(null);

  // Solo State
  const [soloPhase, setSoloPhase] = useState<SoloPhase>('setup');
  const [soloLetters, setSoloLetters] = useState<string[]>([]);
  const [soloPool, setSoloPool] = useState<TrickItem[]>([]);
  const [soloTotalTricks, setSoloTotalTricks] = useState(0);
  const [currentSoloTrick, setCurrentSoloTrick] = useState<TrickItem | null>(null);
  const [soloStats, setSoloStats] = useState({ rolled: 0, hit: 0, missed: 0 });
  const [soloHistory, setSoloHistory] = useState<{ trick: TrickItem; result: 'hit' | 'miss' }[]>([]);

  // Multiplayer State (Resistência até 6 jogadores)
  const [multiPhase, setMultiPhase] = useState<MultiPhase>('setup');
  const [players, setPlayers] = useState<Player[]>([
    { id: '1', name: 'Skatista 1', letters: [], isEliminated: false },
    { id: '2', name: 'Skatista 2', letters: [], isEliminated: false },
  ]);
  const [multiPool, setMultiPool] = useState<TrickItem[]>([]);
  const [currentMultiTrick, setCurrentMultiTrick] = useState<TrickItem | null>(null);
  const [multiRoundChoices, setMultiRoundChoices] = useState<Record<string, 'hit' | 'miss' | null>>({});
  const [multiHistory, setMultiHistory] = useState<MultiHistoryItem[]>([]);
  const [multiWinner, setMultiWinner] = useState<Player | null>(null);

  const spinRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Load saved matches on component mount
  useEffect(() => {
    storageService.getSavedSoloMatch().then(setSavedSoloGame);
    storageService.getSavedMultiMatch().then(setSavedMultiGame);
  }, []);

  const triggerSaveNotification = (msg: string) => {
    setSaveFeedback(msg);
    setTimeout(() => setSaveFeedback(null), 3000);
  };

  const isSoloGameInProgress = soloPhase !== 'setup' && soloPhase !== 'win' && soloPhase !== 'gameover';
  const isMultiGameInProgress = multiPhase !== 'setup' && multiPhase !== 'gameover';

  const handleHeaderBack = () => {
    triggerHaptic('light');
    if ((mode === 'solo' && isSoloGameInProgress) || (mode === 'multiplayer' && isMultiGameInProgress)) {
      setShowExitConfirmModal(true);
    } else {
      onBack();
    }
  };

  const handleSaveAndExit = async () => {
    triggerHaptic('success');
    if (mode === 'solo' && isSoloGameInProgress) {
      const matchToSave: SavedSoloMatch = {
        phase: soloPhase === 'spinning' ? 'idle' : soloPhase,
        letters: soloLetters,
        pool: soloPool,
        totalTricks: soloTotalTricks,
        currentTrick: currentSoloTrick,
        stats: soloStats,
        history: soloHistory,
        activeFilters: Array.from(activeFilters),
        savedAt: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
      };
      await storageService.saveSoloMatch(matchToSave);
      setSavedSoloGame(matchToSave);
    } else if (mode === 'multiplayer' && isMultiGameInProgress) {
      const matchToSave: SavedMultiMatch = {
        phase: multiPhase === 'spinning' ? 'idle' : multiPhase,
        players: players,
        pool: multiPool,
        currentTrick: currentMultiTrick,
        roundChoices: multiRoundChoices,
        history: multiHistory,
        activeFilters: Array.from(activeFilters),
        savedAt: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
      };
      await storageService.saveMultiMatch(matchToSave);
      setSavedMultiGame(matchToSave);
    }
    setShowExitConfirmModal(false);
    onBack();
  };

  const handleExitWithoutSaving = async () => {
    triggerHaptic('light');
    setShowExitConfirmModal(false);
    onBack();
  };

  const toggleFilter = (cat: CategoryKey) => {
    if (soloPhase !== 'setup' && multiPhase !== 'setup') return;
    triggerHaptic('light');
    setActiveFilters(prev => {
      const next = new Set(prev);
      if (next.has(cat)) {
        if (next.size === 1) return prev;
        next.delete(cat);
      } else {
        next.add(cat);
      }
      return next;
    });
  };

  /* ================= SOLO LOGIC ================= */
  const startSoloGame = () => {
    const rawPool = getPool(activeFilters);
    if (!rawPool.length) return;

    triggerHaptic('medium');
    const shuffled = rawPool.slice().sort(() => Math.random() - 0.5);
    setSoloPool(shuffled);
    setSoloTotalTricks(shuffled.length);
    setSoloLetters([]);
    setSoloStats({ rolled: 0, hit: 0, missed: 0 });
    setSoloHistory([]);
    setCurrentSoloTrick(null);
    setSoloPhase('idle');
  };

  const resumeSoloGame = () => {
    if (!savedSoloGame) return;
    triggerHaptic('success');
    setSoloPhase(savedSoloGame.phase as SoloPhase);
    setSoloLetters(savedSoloGame.letters);
    setSoloPool(savedSoloGame.pool);
    setSoloTotalTricks(savedSoloGame.totalTricks);
    setCurrentSoloTrick(savedSoloGame.currentTrick);
    setSoloStats(savedSoloGame.stats);
    setSoloHistory(savedSoloGame.history);
    setActiveFilters(new Set(savedSoloGame.activeFilters));
    triggerSaveNotification('Partida solo retomada!');
  };

  const discardSavedSoloGame = async () => {
    triggerHaptic('light');
    await storageService.clearSavedSoloMatch();
    setSavedSoloGame(null);
  };

  const rollSoloTrick = () => {
    if (soloPhase !== 'idle' || soloPool.length === 0) return;

    triggerHaptic('medium');
    const idx = Math.floor(Math.random() * soloPool.length);
    const picked = soloPool[idx];
    const newPool = [...soloPool];
    newPool.splice(idx, 1);
    setSoloPool(newPool);
    setSoloPhase('spinning');

    const spinPool = newPool.length > 0 ? newPool : getPool(activeFilters);
    const start = Date.now();

    spinRef.current = setInterval(() => {
      const elapsed = Date.now() - start;
      if (elapsed >= 900) {
        if (spinRef.current) clearInterval(spinRef.current);
        setCurrentSoloTrick(picked);
        setSoloStats(prev => ({ ...prev, rolled: prev.rolled + 1 }));
        setSoloPhase('judging');
        triggerHaptic('light');
      } else {
        const rnd = spinPool[Math.floor(Math.random() * spinPool.length)];
        setCurrentSoloTrick({ ...rnd });
      }
    }, 75);
  };

  const judgeSoloTrick = (result: 'hit' | 'miss') => {
    if (soloPhase !== 'judging' && soloPhase !== 'second-chance') return;

    if (result === 'hit') {
      triggerHaptic('success');
      setSoloStats(prev => ({ ...prev, hit: prev.hit + 1 }));
      setSoloHistory(prev => [{ trick: currentSoloTrick!, result: 'hit' }, ...prev]);

      if (soloPool.length === 0) {
        setSoloPhase('win');
        triggerWinCelebration();
        storageService.clearSavedSoloMatch();
        setSavedSoloGame(null);
        storageService.updateStats(s => ({
          ...s,
          soloGamesPlayed: s.soloGamesPlayed + 1,
          soloGamesWon: s.soloGamesWon + 1,
          totalTricksLanded: s.totalTricksLanded + 1,
        }));
      } else {
        setSoloPhase('idle');
        storageService.updateStats(s => ({ ...s, totalTricksLanded: s.totalTricksLanded + 1 }));
      }
    } else {
      triggerHaptic('error');
      // Second chance on 4 letters ('T') before receiving the 5th ('E')
      if (soloPhase === 'judging' && soloLetters.length === 4) {
        setSoloPhase('second-chance');
        triggerHaptic('warning');
        return;
      }

      setSoloStats(prev => ({ ...prev, missed: prev.missed + 1 }));
      setSoloHistory(prev => [{ trick: currentSoloTrick!, result: 'miss' }, ...prev]);
      storageService.updateStats(s => ({ ...s, totalTricksMissed: s.totalTricksMissed + 1 }));

      const nextLetter = SKATE[soloLetters.length];
      const newLetters = [...soloLetters, nextLetter];
      setSoloLetters(newLetters);

      if (newLetters.length === 5) {
        setSoloPhase('gameover');
        triggerHaptic('heavy');
        storageService.clearSavedSoloMatch();
        setSavedSoloGame(null);
        storageService.updateStats(s => ({ ...s, soloGamesPlayed: s.soloGamesPlayed + 1 }));
      } else if (soloPool.length === 0) {
        setSoloPhase('win');
        triggerWinCelebration();
        storageService.clearSavedSoloMatch();
        setSavedSoloGame(null);
        storageService.updateStats(s => ({
          ...s,
          soloGamesPlayed: s.soloGamesPlayed + 1,
          soloGamesWon: s.soloGamesWon + 1,
        }));
      } else {
        setSoloPhase('idle');
      }
    }
  };

  const triggerWinCelebration = () => {
    confetti({
      particleCount: 120,
      spread: 70,
      origin: { y: 0.6 },
    });
  };

  const resetSoloGame = () => {
    triggerHaptic('light');
    setSoloPhase('setup');
    setSoloLetters([]);
    setSoloPool([]);
    setCurrentSoloTrick(null);
    storageService.clearSavedSoloMatch();
    setSavedSoloGame(null);
  };

  /* ================= MULTIPLAYER RESISTÊNCIA LOGIC ================= */
  const addPlayer = () => {
    if (players.length >= 6) return;
    triggerHaptic('light');
    const newId = (players.length + 1).toString();
    setPlayers(prev => [...prev, { id: newId, name: `Skatista ${newId}`, letters: [], isEliminated: false }]);
  };

  const removePlayer = (id: string) => {
    if (players.length <= 2) return;
    triggerHaptic('light');
    setPlayers(prev => prev.filter(p => p.id !== id));
  };

  const updatePlayerName = (id: string, name: string) => {
    setPlayers(prev => prev.map(p => p.id === id ? { ...p, name } : p));
  };

  const startMultiGame = () => {
    const rawPool = getPool(activeFilters);
    if (!rawPool.length) return;

    triggerHaptic('medium');
    const shuffled = rawPool.slice().sort(() => Math.random() - 0.5);
    setMultiPool(shuffled);
    setPlayers(prev => prev.map(p => ({ ...p, letters: [], isEliminated: false })));
    setMultiHistory([]);
    setMultiWinner(null);
    setCurrentMultiTrick(null);
    setMultiRoundChoices({});
    setMultiPhase('idle');
  };

  const resumeMultiGame = () => {
    if (!savedMultiGame) return;
    triggerHaptic('success');
    setMultiPhase(savedMultiGame.phase as MultiPhase);
    setPlayers(savedMultiGame.players);
    setMultiPool(savedMultiGame.pool);
    setCurrentMultiTrick(savedMultiGame.currentTrick);
    setMultiRoundChoices(savedMultiGame.roundChoices);
    setMultiHistory(savedMultiGame.history);
    setActiveFilters(new Set(savedMultiGame.activeFilters));
    triggerSaveNotification('Partida multiplayer retomada!');
  };

  const discardSavedMultiGame = async () => {
    triggerHaptic('light');
    await storageService.clearSavedMultiMatch();
    setSavedMultiGame(null);
  };

  const rollMultiTrick = () => {
    if (multiPhase !== 'idle' || multiPool.length === 0) return;

    triggerHaptic('medium');
    const idx = Math.floor(Math.random() * multiPool.length);
    const picked = multiPool[idx];
    const newPool = [...multiPool];
    newPool.splice(idx, 1);
    setMultiPool(newPool);
    setMultiPhase('spinning');

    const initialChoices: Record<string, 'hit' | 'miss' | null> = {};
    players.forEach(p => {
      if (!p.isEliminated) initialChoices[p.id] = null;
    });
    setMultiRoundChoices(initialChoices);

    const spinPool = newPool.length > 0 ? newPool : getPool(activeFilters);
    const start = Date.now();

    spinRef.current = setInterval(() => {
      const elapsed = Date.now() - start;
      if (elapsed >= 900) {
        if (spinRef.current) clearInterval(spinRef.current);
        setCurrentMultiTrick(picked);
        setMultiPhase('judging');
        triggerHaptic('light');
      } else {
        const rnd = spinPool[Math.floor(Math.random() * spinPool.length)];
        setCurrentMultiTrick({ ...rnd });
      }
    }, 75);
  };

  const setPlayerRoundChoice = (playerId: string, choice: 'hit' | 'miss') => {
    triggerHaptic(choice === 'hit' ? 'success' : 'error');
    setMultiRoundChoices(prev => ({ ...prev, [playerId]: choice }));
  };

  const confirmMultiRound = () => {
    if (!currentMultiTrick) return;
    triggerHaptic('medium');

    const roundResults: { playerName: string; result: 'hit' | 'miss'; letterEarned?: string }[] = [];

    const updatedPlayers = players.map(p => {
      if (p.isEliminated) return p;

      const choice = multiRoundChoices[p.id] || 'miss';
      if (choice === 'hit') {
        roundResults.push({ playerName: p.name, result: 'hit' });
        return p;
      } else {
        const nextLetter = SKATE[p.letters.length];
        const newLetters = [...p.letters, nextLetter];
        const isOut = newLetters.length >= 5;
        roundResults.push({ playerName: p.name, result: 'miss', letterEarned: nextLetter });
        return {
          ...p,
          letters: newLetters,
          isEliminated: isOut,
        };
      }
    });

    setPlayers(updatedPlayers);
    setMultiHistory(prev => [{ trick: currentMultiTrick, results: roundResults }, ...prev]);

    const remainingActive = updatedPlayers.filter(p => !p.isEliminated);
    if (remainingActive.length <= 1) {
      const winner = remainingActive[0] || null;
      setMultiWinner(winner);
      setMultiPhase('gameover');
      triggerWinCelebration();
      storageService.clearSavedMultiMatch();
      setSavedMultiGame(null);
      storageService.updateStats(s => ({
        ...s,
        multiplayerGamesPlayed: s.multiplayerGamesPlayed + 1,
      }));
    } else {
      setMultiPhase('idle');
    }
  };

  const resetMultiGame = () => {
    triggerHaptic('light');
    setMultiPhase('setup');
    setMultiWinner(null);
    setCurrentMultiTrick(null);
    setMultiHistory([]);
    setPlayers(prev => prev.map(p => ({ ...p, letters: [], isEliminated: false })));
    storageService.clearSavedMultiMatch();
    setSavedMultiGame(null);
  };

  const rolledSoloCount = soloTotalTricks - soloPool.length;
  const soloProgressPct = soloTotalTricks > 0 ? (rolledSoloCount / soloTotalTricks) * 100 : 0;

  const activePlayers = players.filter(p => !p.isEliminated);
  const allChoicesMade = activePlayers.every(p => multiRoundChoices[p.id] !== null && multiRoundChoices[p.id] !== undefined);

  return (
    <div className="w-full max-w-[720px] mx-auto px-4 pb-24 flex flex-col items-center">
      <Header
        title="Game of Skate"
        subtitle={mode === 'solo' ? 'Desafio Solo — 5 letras e você está fora' : 'Desafio de Resistência Local (2 a 6 Skatistas)'}
        showBack
        onBack={handleHeaderBack}
        onOpenTrickList={onOpenTrickList}
        onOpenDonate={onOpenDonate}
      />

      {/* Save Feedback Banner */}
      {saveFeedback && (
        <div className="w-full bg-hit/20 border border-hit/50 text-hit text-xs font-bold py-2.5 px-4 rounded-xl text-center mb-3 animate-pop-in">
          ✓ {saveFeedback}
        </div>
      )}

      {/* Mode Switcher Tabs */}
      <div className="w-full bg-card border border-border/80 rounded-2xl p-1.5 flex items-center gap-1 mt-2 mb-4 shadow-sm">
        <button
          onClick={() => {
            triggerHaptic('light');
            setMode('solo');
          }}
          className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 ${
            mode === 'solo'
              ? 'bg-primary text-primary-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <User size={15} />
          <span>Solo Challenge</span>
        </button>
        <button
          onClick={() => {
            triggerHaptic('light');
            setMode('multiplayer');
          }}
          className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 ${
            mode === 'multiplayer'
              ? 'bg-insane text-white shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Users size={15} />
          <span>Multiplayer Resistência (2-6P)</span>
        </button>
      </div>

      {/* ============================================================ */}
      {/* -------------------- MODO SOLO CHALLENGE ------------------- */}
      {/* ============================================================ */}
      {mode === 'solo' && (
        <div className="w-full flex flex-col gap-4">
          {/* Resume Saved Solo Game Banner */}
          {soloPhase === 'setup' && savedSoloGame && (
            <div className="bg-primary/10 border border-primary/40 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-md animate-pop-in">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-primary/20 text-primary">
                  <PlayCircle size={22} />
                </div>
                <div>
                  <h4 className="text-xs sm:text-sm font-black text-foreground">
                    Partida Solo Salva Disponível
                  </h4>
                  <p className="text-[11px] text-muted-foreground flex items-center gap-1 mt-0.5">
                    <Clock size={12} />
                    <span>Salva às {savedSoloGame.savedAt} • {savedSoloGame.letters.length}/5 letras • {savedSoloGame.stats.hit} acertos</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <button
                  onClick={resumeSoloGame}
                  className="flex-1 sm:flex-initial px-4 py-2 rounded-xl bg-primary text-primary-foreground font-black text-xs hover:opacity-90 shadow-sm"
                >
                  Retomar Jogo
                </button>
                <button
                  onClick={discardSavedSoloGame}
                  className="p-2 rounded-xl bg-surface2 border border-border text-muted-foreground hover:text-miss text-xs"
                  title="Descartar partida salva"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          )}

          {/* S.K.A.T.E Board */}
          {soloPhase !== 'setup' && (
            <div className="bg-card border border-border/80 rounded-2xl p-5 shadow-sm">
              <SkateLetters letters={soloLetters} />
            </div>
          )}

          {/* Second Chance Notification */}
          {(soloPhase === 'second-chance' || (soloPhase === 'judging' && soloLetters.length === 4)) && (
            <div className="bg-miss/10 border border-miss/40 rounded-2xl p-3.5 text-xs text-miss font-bold flex items-center justify-center gap-2 animate-pulse">
              <AlertTriangle size={16} />
              <span>
                {soloPhase === 'second-chance'
                  ? '⚡ 2ª CHANCE! Você tem mais uma tentativa para acertar!'
                  : '⚠️ ALERTA: Você está no S-K-A-T! Mais um erro e você recebe o E!'}
              </span>
            </div>
          )}

          {/* Active Trick Card */}
          {soloPhase !== 'setup' && soloPhase !== 'win' && soloPhase !== 'gameover' && (
            <div
              className={`bg-card border rounded-2xl p-6 sm:p-8 text-center min-h-[170px] flex flex-col items-center justify-center gap-2 relative overflow-hidden transition-all duration-300 ${
                soloPhase === 'judging' || soloPhase === 'second-chance'
                  ? 'border-primary shadow-[0_0_30px_hsl(var(--primary)/0.25)]'
                  : 'border-border/80'
              }`}
            >
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,hsl(var(--primary)/0.06)_0%,transparent_70%)] pointer-events-none" />

              {!currentSoloTrick && soloPhase === 'idle' && (
                <div className="flex flex-col items-center gap-1.5 text-muted-foreground">
                  <Dices size={30} className="text-muted-foreground/60" />
                  <p className="text-sm font-semibold">Toque em Sortear para a próxima manobra</p>
                </div>
              )}

              {currentSoloTrick && (
                <>
                  {soloPhase !== 'spinning' && (
                    <CategoryBadge category={currentSoloTrick.cat} size="sm" />
                  )}
                  <div
                    className={`text-2xl sm:text-3xl font-black tracking-tight ${
                      soloPhase === 'spinning'
                        ? 'animate-slot-spin text-primary opacity-80'
                        : 'animate-pop-in text-foreground'
                    }`}
                  >
                    {currentSoloTrick.name}
                  </div>
                </>
              )}
            </div>
          )}

          {/* Action Buttons */}
          {soloPhase === 'setup' && (
            <button
              onClick={startSoloGame}
              disabled={getPool(activeFilters).length === 0}
              className="w-full py-4.5 rounded-2xl bg-primary text-primary-foreground text-base font-black shadow-[0_6px_25px_hsl(var(--primary)/0.35)] transition-all hover:opacity-95 active:scale-[0.98] flex items-center justify-center gap-2"
            >
              <Play size={20} />
              <span>Nova Partida ({getPool(activeFilters).length} manobras)</span>
            </button>
          )}

          {soloPhase === 'idle' && (
            <button
              onClick={rollSoloTrick}
              disabled={soloPool.length === 0}
              className="w-full py-4.5 rounded-2xl bg-primary text-primary-foreground text-base font-black shadow-[0_6px_25px_hsl(var(--primary)/0.35)] transition-all hover:opacity-95 active:scale-[0.98] flex items-center justify-center gap-2"
            >
              <Dices size={20} />
              <span>{soloPool.length === 0 ? 'Fim das Manobras' : 'Sortear Manobra'}</span>
            </button>
          )}

          {soloPhase === 'spinning' && (
            <button
              disabled
              className="w-full py-4.5 rounded-2xl bg-primary/80 text-primary-foreground text-base font-black flex items-center justify-center gap-2"
            >
              <RotateCcw size={20} className="animate-spin" />
              <span>Sorteando...</span>
            </button>
          )}

          {(soloPhase === 'judging' || soloPhase === 'second-chance') && (
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => judgeSoloTrick('hit')}
                className="py-4.5 rounded-2xl bg-hit/15 border-2 border-hit text-hit text-sm sm:text-base font-extrabold transition-all hover:bg-hit/25 hover:shadow-[0_4px_20px_rgba(34,197,94,0.3)] active:scale-[0.98] flex items-center justify-center gap-2"
              >
                <Check size={22} strokeWidth={3} />
                <span>Acertei a Manobra</span>
              </button>
              <button
                onClick={() => judgeSoloTrick('miss')}
                className="py-4.5 rounded-2xl bg-miss/15 border-2 border-miss text-miss text-sm sm:text-base font-extrabold transition-all hover:bg-miss/25 hover:shadow-[0_4px_20px_rgba(239,68,68,0.3)] active:scale-[0.98] flex items-center justify-center gap-2"
              >
                <XIcon size={22} strokeWidth={3} />
                <span>Errei a Manobra</span>
              </button>
            </div>
          )}

          {/* Win Screen */}
          {soloPhase === 'win' && (
            <div className="bg-card border-2 border-primary rounded-2xl p-7 text-center flex flex-col items-center gap-3.5 shadow-[0_0_40px_hsl(var(--primary)/0.3)] animate-pop-in">
              <div className="p-4 rounded-full bg-primary/20 text-primary border border-primary/40">
                <Trophy size={48} />
              </div>
              <h3 className="text-2xl font-black text-primary tracking-wide">
                VITÓRIA INCRÍVEL!
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed max-w-md">
                Você completou todas as {soloTotalTricks} manobras selecionadas e sobreviveu ao desafio!
              </p>
              <div className="grid grid-cols-3 gap-2.5 w-full my-2">
                <div className="bg-surface2 p-3 rounded-xl border border-border">
                  <span className="text-xl font-black text-foreground">{soloStats.rolled}</span>
                  <p className="text-[10px] text-muted-foreground uppercase font-bold mt-0.5">Sorteadas</p>
                </div>
                <div className="bg-surface2 p-3 rounded-xl border border-border">
                  <span className="text-xl font-black text-hit">{soloStats.hit}</span>
                  <p className="text-[10px] text-muted-foreground uppercase font-bold mt-0.5">Acertos</p>
                </div>
                <div className="bg-surface2 p-3 rounded-xl border border-border">
                  <span className="text-xl font-black text-miss">{soloStats.missed}</span>
                  <p className="text-[10px] text-muted-foreground uppercase font-bold mt-0.5">Erros</p>
                </div>
              </div>
              <button
                onClick={resetSoloGame}
                className="w-full py-4 rounded-xl bg-primary text-primary-foreground font-black text-sm shadow-md hover:opacity-95"
              >
                Jogar Novamente
              </button>
            </div>
          )}

          {/* Game Over Screen */}
          {soloPhase === 'gameover' && (
            <div className="bg-card border-2 border-miss rounded-2xl p-7 text-center flex flex-col items-center gap-3.5 shadow-[0_0_40px_rgba(239,68,68,0.3)] animate-pop-in">
              <div className="text-3xl font-black tracking-[0.2em] text-miss">
                S·K·A·T·E
              </div>
              <h3 className="text-xl font-black text-foreground">
                Fim de Jogo!
              </h3>
              <p className="text-xs text-muted-foreground">
                Você completou todas as letras. Mas skate é persistência: bora para mais uma!
              </p>
              <div className="grid grid-cols-3 gap-2.5 w-full my-2">
                <div className="bg-surface2 p-3 rounded-xl border border-border">
                  <span className="text-xl font-black text-foreground">{soloStats.rolled}</span>
                  <p className="text-[10px] text-muted-foreground uppercase font-bold mt-0.5">Sorteadas</p>
                </div>
                <div className="bg-surface2 p-3 rounded-xl border border-border">
                  <span className="text-xl font-black text-hit">{soloStats.hit}</span>
                  <p className="text-[10px] text-muted-foreground uppercase font-bold mt-0.5">Acertos</p>
                </div>
                <div className="bg-surface2 p-3 rounded-xl border border-border">
                  <span className="text-xl font-black text-miss">{soloStats.missed}</span>
                  <p className="text-[10px] text-muted-foreground uppercase font-bold mt-0.5">Erros</p>
                </div>
              </div>
              {currentSoloTrick && (
                <p className="text-xs text-muted-foreground">
                  Última manobra: <strong className="text-foreground">{currentSoloTrick.name}</strong>
                </p>
              )}
              <button
                onClick={resetSoloGame}
                className="w-full py-4 rounded-xl bg-primary text-primary-foreground font-black text-sm shadow-md hover:opacity-95"
              >
                Tentar de Novo
              </button>
            </div>
          )}

          {/* Progress Bar (during game) */}
          {soloPhase !== 'setup' && soloPhase !== 'win' && soloPhase !== 'gameover' && (
            <div className="bg-card border border-border/80 rounded-2xl p-4 flex items-center gap-3">
              <div className="flex flex-col shrink-0">
                <span className="text-[10px] font-bold uppercase text-muted-foreground">Manobras</span>
                <span className="text-lg font-black text-foreground leading-none">
                  {rolledSoloCount} <span className="text-xs font-normal text-muted-foreground">/ {soloTotalTricks}</span>
                </span>
              </div>
              <div className="flex-1 h-2.5 bg-surface2 rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary rounded-full transition-all duration-300"
                  style={{ width: `${soloProgressPct}%` }}
                />
              </div>
            </div>
          )}

          {/* Category Configuration (setup mode) */}
          {soloPhase === 'setup' && (
            <div className="bg-card border border-border/80 rounded-2xl p-4">
              <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3">
                Categorias no Jogo
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {CATEGORIES.map(cat => {
                  const isActive = activeFilters.has(cat);
                  const color = CAT_COLORS[cat];
                  return (
                    <button
                      key={cat}
                      onClick={() => toggleFilter(cat)}
                      className={`flex items-center justify-between px-3 py-2 rounded-xl border text-xs font-semibold transition-all ${
                        isActive
                          ? `${color.text} ${color.border} bg-surface2`
                          : 'border-border/60 bg-surface2/40 text-muted-foreground'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 truncate">
                        <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: color.hex }} />
                        <span className="truncate">{CAT_LABELS[cat]}</span>
                      </div>
                      <span className="text-[10px] opacity-70 font-mono">{TRICKS[cat].length}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Game History */}
          {soloHistory.length > 0 && soloPhase !== 'win' && soloPhase !== 'gameover' && (
            <div className="bg-card border border-border/80 rounded-2xl p-4">
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Manobras desta Partida
                </span>
                <span className="text-xs text-muted-foreground font-semibold">
                  {soloStats.hit} acertos · {soloStats.missed} erros
                </span>
              </div>
              <div className="flex flex-col gap-1.5 max-h-[160px] overflow-y-auto">
                {soloHistory.map((h, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between px-3 py-1.5 bg-surface2/50 rounded-xl text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full ${h.result === 'hit' ? 'bg-hit' : 'bg-miss'}`} />
                      <span className="font-semibold text-foreground">{h.trick.name}</span>
                    </div>
                    <span className="text-[10px] text-muted-foreground font-medium">
                      {CAT_LABELS[h.trick.cat]}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ============================================================ */}
      {/* ---------- MODO MULTIPLAYER RESISTÊNCIA (2 a 6) ------------ */}
      {/* ============================================================ */}
      {mode === 'multiplayer' && (
        <div className="w-full flex flex-col gap-4">
          {/* Resume Saved Multi Game Banner */}
          {multiPhase === 'setup' && savedMultiGame && (
            <div className="bg-insane/10 border border-insane/40 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-md animate-pop-in">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-insane/20 text-insane">
                  <PlayCircle size={22} />
                </div>
                <div>
                  <h4 className="text-xs sm:text-sm font-black text-foreground">
                    Partida Multiplayer Salva Disponível
                  </h4>
                  <p className="text-[11px] text-muted-foreground flex items-center gap-1 mt-0.5">
                    <Clock size={12} />
                    <span>Salva às {savedMultiGame.savedAt} • {savedMultiGame.players.length} skatistas</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <button
                  onClick={resumeMultiGame}
                  className="flex-1 sm:flex-initial px-4 py-2 rounded-xl bg-insane text-white font-black text-xs hover:opacity-90 shadow-sm"
                >
                  Retomar Jogo
                </button>
                <button
                  onClick={discardSavedMultiGame}
                  className="p-2 rounded-xl bg-surface2 border border-border text-muted-foreground hover:text-miss text-xs"
                  title="Descartar partida salva"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          )}

          {multiPhase === 'setup' && (
            /* Setup Players */
            <div className="bg-card border border-border/80 rounded-2xl p-5 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-extrabold text-foreground">Skatistas na Sessão</h3>
                  <p className="text-xs text-muted-foreground">Adicione de 2 a 6 jogadores para o desafio de resistência</p>
                </div>
                {players.length < 6 && (
                  <button
                    onClick={addPlayer}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-surface2 border border-border text-xs font-bold text-foreground hover:border-primary"
                  >
                    <Plus size={14} />
                    <span>Adicionar</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {players.map((player, idx) => (
                  <div key={player.id} className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-lg bg-surface2 text-muted-foreground font-bold text-xs flex items-center justify-center border border-border shrink-0">
                      {idx + 1}
                    </span>
                    <input
                      type="text"
                      value={player.name}
                      onChange={e => updatePlayerName(player.id, e.target.value)}
                      placeholder={`Skatista ${idx + 1}`}
                      className="flex-1 bg-surface2 border border-border rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold text-foreground focus:outline-none focus:border-primary"
                    />
                    {players.length > 2 && (
                      <button
                        onClick={() => removePlayer(player.id)}
                        className="p-2 text-muted-foreground hover:text-miss transition-colors"
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {/* Category Configuration */}
              <div className="pt-2 border-t border-border/50">
                <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2">
                  Categorias do Sorteador
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {CATEGORIES.map(cat => {
                    const isActive = activeFilters.has(cat);
                    const color = CAT_COLORS[cat];
                    return (
                      <button
                        key={cat}
                        onClick={() => toggleFilter(cat)}
                        className={`flex items-center justify-between px-3 py-2 rounded-xl border text-xs font-semibold transition-all ${
                          isActive
                            ? `${color.text} ${color.border} bg-surface2`
                            : 'border-border/60 bg-surface2/40 text-muted-foreground'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 truncate">
                          <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: color.hex }} />
                          <span className="truncate">{CAT_LABELS[cat]}</span>
                        </div>
                        <span className="text-[10px] opacity-70 font-mono">{TRICKS[cat].length}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                onClick={startMultiGame}
                disabled={getPool(activeFilters).length === 0}
                className="w-full py-4 rounded-xl bg-insane text-white font-black text-sm shadow-[0_4px_20px_hsl(var(--insane)/0.3)] transition-all hover:opacity-95 active:scale-[0.98] mt-2 flex items-center justify-center gap-2 disabled:opacity-40"
              >
                <Play size={18} />
                <span>Começar Desafio ({getPool(activeFilters).length} manobras)</span>
              </button>
            </div>
          )}

          {multiPhase === 'gameover' && multiWinner && (
            /* Winner Screen */
            <div className="bg-card border-2 border-insane rounded-2xl p-7 text-center flex flex-col items-center gap-3.5 shadow-[0_0_40px_hsl(var(--insane)/0.3)] animate-pop-in">
              <div className="p-4 rounded-full bg-insane/20 text-insane border border-insane/40">
                <Trophy size={48} />
              </div>
              <h3 className="text-2xl font-black text-insane tracking-wide">
                CAMPEÃO DA RESISTÊNCIA!
              </h3>
              <p className="text-lg font-black text-foreground">
                🛹 {multiWinner.name} resistiu e venceu o Game!
              </p>
              <p className="text-xs text-muted-foreground">
                Todos os outros competidores completaram S-K-A-T-E.
              </p>
              <button
                onClick={resetMultiGame}
                className="w-full py-4 rounded-xl bg-insane text-white font-black text-sm shadow-md hover:opacity-95 mt-2"
              >
                Nova Partida
              </button>
            </div>
          )}

          {(multiPhase === 'idle' || multiPhase === 'spinning' || multiPhase === 'judging') && (
            /* Active Match */
            <div className="flex flex-col gap-4">
              {/* Active Rolled Trick Card */}
              <div
                className={`bg-card border rounded-2xl p-6 sm:p-7 text-center min-h-[160px] flex flex-col items-center justify-center gap-2 relative overflow-hidden transition-all duration-300 ${
                  multiPhase === 'judging'
                    ? 'border-insane shadow-[0_0_30px_hsl(var(--insane)/0.25)]'
                    : 'border-border/80'
                }`}
              >
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,hsl(var(--insane)/0.06)_0%,transparent_70%)] pointer-events-none" />

                {!currentMultiTrick && multiPhase === 'idle' && (
                  <div className="flex flex-col items-center gap-1 text-muted-foreground">
                    <Dices size={30} className="text-muted-foreground/60" />
                    <p className="text-sm font-semibold">Toque em Sortear Manobra para a rodada</p>
                    <span className="text-[11px] opacity-70">Todos os skatistas tentarão a mesma manobra</span>
                  </div>
                )}

                {currentMultiTrick && (
                  <>
                    {multiPhase !== 'spinning' && (
                      <CategoryBadge category={currentMultiTrick.cat} size="sm" />
                    )}
                    <div
                      className={`text-2xl sm:text-3xl font-black tracking-tight ${
                        multiPhase === 'spinning'
                          ? 'animate-slot-spin text-insane opacity-80'
                          : 'animate-pop-in text-foreground'
                      }`}
                    >
                      {currentMultiTrick.name}
                    </div>
                  </>
                )}
              </div>

              {/* Action Buttons */}
              {multiPhase === 'idle' && (
                <button
                  onClick={rollMultiTrick}
                  disabled={multiPool.length === 0}
                  className="w-full py-4.5 rounded-2xl bg-insane text-white text-base font-black shadow-[0_6px_25px_hsl(var(--insane)/0.35)] transition-all hover:opacity-95 active:scale-[0.98] flex items-center justify-center gap-2"
                >
                  <Dices size={20} />
                  <span>Sortear Manobra da Rodada</span>
                </button>
              )}

              {multiPhase === 'spinning' && (
                <button
                  disabled
                  className="w-full py-4.5 rounded-2xl bg-insane/80 text-white text-base font-black flex items-center justify-center gap-2"
                >
                  <RotateCcw size={20} className="animate-spin" />
                  <span>Sorteando para todos os skatistas...</span>
                </button>
              )}

              {multiPhase === 'judging' && (
                <div className="flex flex-col gap-2">
                  <div className="text-xs font-bold text-muted-foreground flex items-center justify-between px-1">
                    <span>Marque o resultado de cada skatista:</span>
                    <span className="text-[11px] text-insane font-semibold">
                      {activePlayers.length} skatistas ativos
                    </span>
                  </div>

                  <button
                    onClick={confirmMultiRound}
                    disabled={!allChoicesMade}
                    className="w-full py-3.5 rounded-xl bg-hit hover:bg-hit/90 text-white font-black text-sm shadow-[0_4px_20px_rgba(34,197,94,0.3)] transition-all active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-1.5"
                  >
                    <span>Confirmar Rodada e Aplicar Letras</span>
                    <ChevronRight size={16} />
                  </button>
                </div>
              )}

              {/* Skater Boards */}
              <div className="flex flex-col gap-3">
                {players.map((p) => {
                  const choice = multiRoundChoices[p.id];

                  return (
                    <div
                      key={p.id}
                      className={`bg-card border rounded-2xl p-4 transition-all ${
                        p.isEliminated
                          ? 'opacity-40 border-border bg-surface2/30'
                          : 'border-border/80 shadow-sm'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-black text-foreground">
                            {p.name}
                          </span>
                          {p.isEliminated ? (
                            <span className="text-[10px] bg-miss/20 text-miss font-extrabold px-2 py-0.5 rounded-full border border-miss/40">
                              ELIMINADO (S-K-A-T-E)
                            </span>
                          ) : (
                            <span className="text-[10px] text-muted-foreground font-semibold">
                              {p.letters.length === 0 ? 'Sem letras' : `${p.letters.length}/5 letras`}
                            </span>
                          )}
                        </div>

                        {!p.isEliminated && multiPhase === 'judging' && (
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => setPlayerRoundChoice(p.id, 'hit')}
                              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-all flex items-center gap-1 ${
                                choice === 'hit'
                                  ? 'bg-hit text-white border-hit shadow-sm'
                                  : 'bg-surface2 border-border text-muted-foreground hover:text-hit'
                              }`}
                            >
                              <Check size={14} />
                              <span>Acertou</span>
                            </button>
                            <button
                              onClick={() => setPlayerRoundChoice(p.id, 'miss')}
                              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-all flex items-center gap-1 ${
                                choice === 'miss'
                                  ? 'bg-miss text-white border-miss shadow-sm'
                                  : 'bg-surface2 border-border text-muted-foreground hover:text-miss'
                              }`}
                            >
                              <XIcon size={14} />
                              <span>Errou (+{SKATE[p.letters.length] || 'E'})</span>
                            </button>
                          </div>
                        )}
                      </div>

                      <SkateLetters letters={p.letters} />
                    </div>
                  );
                })}
              </div>

              {/* Match History with per-skater details */}
              {multiHistory.length > 0 && (
                <div className="bg-card border border-border/80 rounded-2xl p-4 shadow-sm">
                  <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground block mb-2.5">
                    Histórico Detalhado da Partida
                  </span>
                  <div className="flex flex-col gap-2 max-h-[220px] overflow-y-auto pr-1">
                    {multiHistory.map((item, i) => (
                      <div
                        key={i}
                        className="p-3 bg-surface2/60 rounded-xl border border-border/50 text-xs flex flex-col gap-1.5"
                      >
                        <div className="flex items-center justify-between">
                          <strong className="text-foreground font-bold">
                            {item.trick.name}
                          </strong>
                          <span className="text-[10px] text-muted-foreground">
                            {CAT_LABELS[item.trick.cat]}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-2 text-[11px] pt-1 border-t border-border/40">
                          {item.results.map((res, j) => (
                            <span
                              key={j}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-semibold ${
                                res.result === 'hit'
                                  ? 'bg-hit/15 text-hit border border-hit/30'
                                  : 'bg-miss/15 text-miss border border-miss/30'
                              }`}
                            >
                              <span>{res.playerName}:</span>
                              <span>{res.result === 'hit' ? '✓ Acertou' : `✗ Errou (+${res.letterEarned})`}</span>
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <button
                onClick={resetMultiGame}
                className="w-full py-3 rounded-xl bg-card border border-border text-muted-foreground text-xs font-bold hover:text-foreground mt-1"
              >
                Encerrar Partida
              </button>
            </div>
          )}
        </div>
      )}

      {/* Exit & Save Confirmation Modal */}
      {showExitConfirmModal && (
        <div className="fixed inset-0 bg-black/80 z-[120] flex items-center justify-center p-4 backdrop-blur-md animate-fade-in">
          <div className="bg-card border border-border/90 rounded-2xl w-full max-w-[420px] p-5 shadow-2xl flex flex-col gap-4 animate-modal-in">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-2xl bg-primary/15 text-primary">
                <Save size={24} />
              </div>
              <div>
                <h3 className="text-base font-black text-foreground">
                  Salvar Partida?
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Você possui uma partida em andamento. Deseja salvá-la para continuar depois?
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2 mt-2">
              <button
                onClick={handleSaveAndExit}
                className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-black text-xs sm:text-sm shadow-md hover:opacity-90 active:scale-98 flex items-center justify-center gap-2"
              >
                <Save size={16} />
                <span>Salvar e Sair</span>
              </button>
              <button
                onClick={handleExitWithoutSaving}
                className="w-full py-2.5 rounded-xl bg-surface2 border border-border text-miss font-bold text-xs hover:bg-miss/10 hover:border-miss/40 transition-all"
              >
                Sair sem Salvar
              </button>
              <button
                onClick={() => setShowExitConfirmModal(false)}
                className="w-full py-2 text-muted-foreground hover:text-foreground text-xs font-semibold"
              >
                Continuar Jogando
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
