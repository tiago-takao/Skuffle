import React, { useState, useEffect } from 'react';
import { Header } from '@/components/Header';
import { storageService, SkaterProfile, JourneyTrickRecord } from '@/services/storage';
import { TRICKS, CAT_LABELS, CAT_COLORS, CategoryKey, getTotalTricksCount } from '@/data/tricks';
import { triggerHaptic } from '@/services/haptics';
import { Camera, Video, Plus, CheckCircle, Award, Flame, Play, X, Trash2 } from 'lucide-react';

export const Journey: React.FC<{ onBack: () => void; onOpenDonate: () => void }> = ({
  onBack,
  onOpenDonate,
}) => {
  const [profile, setProfile] = useState<SkaterProfile>({
    name: 'Skatista Skuffle',
    stance: 'Regular',
    level: 'Amador',
    bio: 'Evoluindo no skate todo dia!',
  });
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [journeyRecords, setJourneyRecords] = useState<Record<string, JourneyTrickRecord>>({});
  const [selectedCat, setSelectedCat] = useState<CategoryKey>('beginner');
  
  // Modal for registering video/trick
  const [showAddModal, setShowAddModal] = useState(false);
  const [trickNameToAdd, setTrickNameToAdd] = useState('');
  const [trickStatusToAdd, setTrickStatusToAdd] = useState<'mastered' | 'learning' | 'wishlist'>('mastered');
  const [videoUrlInput, setVideoUrlInput] = useState('');
  const [notesInput, setNotesInput] = useState('');
  const [previewVideoUrl, setPreviewVideoUrl] = useState<string | null>(null);

  const totalTricks = getTotalTricksCount();

  useEffect(() => {
    storageService.getProfile().then(setProfile);
    storageService.getJourneyRecords().then(setJourneyRecords);
  }, []);

  const handleSaveProfile = async () => {
    triggerHaptic('success');
    await storageService.saveProfile(profile);
    setIsEditingProfile(false);
  };

  const handleSaveTrickRecord = async () => {
    if (!trickNameToAdd) return;
    triggerHaptic('success');

    const newRecord: JourneyTrickRecord = {
      trickName: trickNameToAdd,
      category: selectedCat,
      status: trickStatusToAdd,
      videoUrl: videoUrlInput || undefined,
      notes: notesInput || undefined,
      landedAt: new Date().toLocaleDateString('pt-BR'),
    };

    await storageService.saveJourneyRecord(trickNameToAdd, newRecord);
    setJourneyRecords(prev => ({ ...prev, [trickNameToAdd]: newRecord }));
    
    // Reset modal
    setShowAddModal(false);
    setTrickNameToAdd('');
    setVideoUrlInput('');
    setNotesInput('');
  };

  const handleDeleteRecord = async (trickName: string) => {
    triggerHaptic('light');
    await storageService.removeJourneyRecord(trickName);
    setJourneyRecords(prev => {
      const copy = { ...prev };
      delete copy[trickName];
      return copy;
    });
  };

  // Compute progress stats
  const masteredCount = Object.values(journeyRecords).filter(r => r.status === 'mastered').length;
  const learningCount = Object.values(journeyRecords).filter(r => r.status === 'learning').length;

  const currentCatTricks = TRICKS[selectedCat] || [];
  const currentCatMastered = currentCatTricks.filter(t => journeyRecords[t]?.status === 'mastered').length;
  const currentCatPct = currentCatTricks.length > 0 ? (currentCatMastered / currentCatTricks.length) * 100 : 0;

  return (
    <div className="w-full max-w-[720px] mx-auto px-4 pb-24 flex flex-col items-center">
      <Header
        title="Jornada do Skatista"
        subtitle="Seu diário de evolução, manobras na base e vídeos"
        showBack
        onBack={onBack}
        onOpenDonate={onOpenDonate}
      />

      {/* Skater Profile Card */}
      <div className="w-full bg-card border border-border/80 rounded-2xl p-5 shadow-sm mt-2 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary via-purple-600 to-neon p-0.5 shadow-md">
              <div className="w-full h-full bg-card rounded-2xl flex items-center justify-center text-primary font-black text-xl">
                🛹
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-black text-foreground">{profile.name}</h3>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary/20 text-primary border border-primary/30">
                  {profile.stance}
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1.5">
                <Award size={13} className="text-amber-400" />
                <span>Nível {profile.level}</span>
                <span>•</span>
                <span>{masteredCount} manobras dominadas</span>
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              triggerHaptic('light');
              setIsEditingProfile(!isEditingProfile);
            }}
            className="px-3 py-1.5 rounded-xl bg-surface2 border border-border text-xs font-bold text-foreground hover:border-primary transition-all"
          >
            {isEditingProfile ? 'Fechar' : 'Editar'}
          </button>
        </div>

        {/* Edit Profile Form */}
        {isEditingProfile && (
          <div className="p-4 bg-surface2/60 rounded-xl border border-border/80 flex flex-col gap-3 animate-pop-in">
            <div>
              <label className="text-xs font-bold text-muted-foreground block mb-1">Apelido no Skate</label>
              <input
                type="text"
                value={profile.name}
                onChange={e => setProfile(p => ({ ...p, name: e.target.value }))}
                className="w-full bg-card border border-border rounded-xl px-3 py-2 text-xs font-bold text-foreground focus:outline-none focus:border-primary"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-muted-foreground block mb-1">Base</label>
                <select
                  value={profile.stance}
                  onChange={e => setProfile(p => ({ ...p, stance: e.target.value as any }))}
                  className="w-full bg-card border border-border rounded-xl px-3 py-2 text-xs font-bold text-foreground focus:outline-none focus:border-primary"
                >
                  <option value="Regular">Regular (Pé esquerdo à frente)</option>
                  <option value="Goofy">Goofy (Pé direito à frente)</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-muted-foreground block mb-1">Nível</label>
                <select
                  value={profile.level}
                  onChange={e => setProfile(p => ({ ...p, level: e.target.value as any }))}
                  className="w-full bg-card border border-border rounded-xl px-3 py-2 text-xs font-bold text-foreground focus:outline-none focus:border-primary"
                >
                  <option value="Iniciante">Iniciante</option>
                  <option value="Amador">Amador</option>
                  <option value="Semipro">Semipro</option>
                  <option value="Profissional">Profissional</option>
                  <option value="Lenda">Lenda</option>
                </select>
              </div>
            </div>
            <button
              onClick={handleSaveProfile}
              className="w-full py-2.5 rounded-xl bg-primary text-primary-foreground text-xs font-black hover:opacity-90 shadow-md mt-1"
            >
              Salvar Alterações
            </button>
          </div>
        )}

        {/* Global Progress Bars */}
        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-border/50">
          <div className="bg-surface2/60 p-2.5 rounded-xl border border-border/50 flex flex-col items-center">
            <span className="text-lg font-black text-hit">{masteredCount}</span>
            <span className="text-[10px] text-muted-foreground font-bold uppercase">Na Base</span>
          </div>
          <div className="bg-surface2/60 p-2.5 rounded-xl border border-border/50 flex flex-col items-center">
            <span className="text-lg font-black text-amber-400">{learningCount}</span>
            <span className="text-[10px] text-muted-foreground font-bold uppercase">Treinando</span>
          </div>
          <div className="bg-surface2/60 p-2.5 rounded-xl border border-border/50 flex flex-col items-center">
            <span className="text-lg font-black text-neon">{totalTricks}</span>
            <span className="text-[10px] text-muted-foreground font-bold uppercase">Total Base</span>
          </div>
        </div>
      </div>

      {/* Category Tabs */}
      <div className="w-full flex items-center justify-between mt-5 mb-3">
        <h4 className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
          <Flame size={14} className="text-primary" />
          <span>Evolução por Categoria</span>
        </h4>

        <button
          onClick={() => {
            triggerHaptic('medium');
            setShowAddModal(true);
          }}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary text-primary-foreground text-xs font-black shadow-sm hover:opacity-90 active:scale-95"
        >
          <Plus size={15} />
          <span>Registrar Vídeo</span>
        </button>
      </div>

      <div className="w-full flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none mb-3">
        {(Object.keys(TRICKS) as CategoryKey[]).map(cat => {
          const isActive = selectedCat === cat;
          const color = CAT_COLORS[cat];
          const catTricks = TRICKS[cat];
          const catDone = catTricks.filter(t => journeyRecords[t]?.status === 'mastered').length;

          return (
            <button
              key={cat}
              onClick={() => {
                triggerHaptic('light');
                setSelectedCat(cat);
              }}
              className={`px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all border flex items-center gap-1.5 ${
                isActive
                  ? `${color.text} ${color.border} bg-surface2 shadow-sm`
                  : 'border-border/80 bg-card text-muted-foreground hover:text-foreground'
              }`}
            >
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: color.hex }} />
              <span>{CAT_LABELS[cat]}</span>
              <span className="text-[10px] opacity-70">({catDone}/{catTricks.length})</span>
            </button>
          );
        })}
      </div>

      {/* Selected Category Progress Detail */}
      <div className="w-full bg-card border border-border/80 rounded-2xl p-4 mb-3">
        <div className="flex items-center justify-between text-xs mb-2">
          <span className="font-bold text-foreground">
            Progresso em {CAT_LABELS[selectedCat]}
          </span>
          <span className="font-mono font-bold text-primary">
            {currentCatMastered} de {currentCatTricks.length} ({Math.round(currentCatPct)}%)
          </span>
        </div>
        <div className="w-full h-2.5 bg-surface2 rounded-full overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{
              width: `${currentCatPct}%`,
              backgroundColor: CAT_COLORS[selectedCat].hex,
            }}
          />
        </div>
      </div>

      {/* Tricks in Category List */}
      <div className="w-full flex flex-col gap-2">
        {currentCatTricks.map((trickName, idx) => {
          const record = journeyRecords[trickName];
          const isMastered = record?.status === 'mastered';
          const isLearning = record?.status === 'learning';

          return (
            <div
              key={`${trickName}-${idx}`}
              className={`p-3.5 rounded-2xl bg-card border transition-all flex items-center justify-between ${
                isMastered
                  ? 'border-hit/40 bg-hit/5'
                  : isLearning
                  ? 'border-amber-400/40 bg-amber-400/5'
                  : 'border-border/80'
              }`}
            >
              <div className="flex items-center gap-3 overflow-hidden">
                <button
                  onClick={() => {
                    triggerHaptic('light');
                    if (isMastered) {
                      handleDeleteRecord(trickName);
                    } else {
                      storageService.saveJourneyRecord(trickName, {
                        trickName,
                        category: selectedCat,
                        status: 'mastered',
                        landedAt: new Date().toLocaleDateString('pt-BR'),
                      });
                      setJourneyRecords(prev => ({
                        ...prev,
                        [trickName]: {
                          trickName,
                          category: selectedCat,
                          status: 'mastered',
                          landedAt: new Date().toLocaleDateString('pt-BR'),
                        },
                      }));
                    }
                  }}
                  className={`w-6 h-6 rounded-lg flex items-center justify-center transition-all ${
                    isMastered
                      ? 'bg-hit text-white shadow-sm'
                      : 'border border-border bg-surface2 text-muted-foreground hover:border-hit hover:text-hit'
                  }`}
                  title={isMastered ? 'Desmarcar manobra' : 'Marcar como dominada'}
                >
                  <CheckCircle size={15} />
                </button>

                <div className="flex flex-col overflow-hidden">
                  <span className={`text-xs sm:text-sm font-bold truncate ${isMastered ? 'text-foreground font-black' : 'text-foreground'}`}>
                    {trickName}
                  </span>
                  {record && (
                    <div className="flex items-center gap-2 text-[10px] text-muted-foreground mt-0.5">
                      {record.landedAt && <span>Acertada em {record.landedAt}</span>}
                      {record.videoUrl && (
                        <button
                          onClick={() => setPreviewVideoUrl(record.videoUrl!)}
                          className="text-primary hover:underline flex items-center gap-1 font-bold"
                        >
                          <Play size={10} />
                          Ver vídeo
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => {
                    setTrickNameToAdd(trickName);
                    setShowAddModal(true);
                  }}
                  className="p-2 rounded-xl text-muted-foreground hover:text-primary hover:bg-surface2 transition-all"
                  title="Adicionar vídeo / detalhes"
                >
                  <Video size={16} />
                </button>
                {record && (
                  <button
                    onClick={() => handleDeleteRecord(trickName)}
                    className="p-2 rounded-xl text-muted-foreground hover:text-miss hover:bg-surface2 transition-all"
                    title="Remover registro"
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Add / Register Trick Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/80 z-[100] flex items-center justify-center p-4 backdrop-blur-md">
          <div className="bg-card border border-border rounded-2xl w-full max-w-[480px] p-5 shadow-2xl flex flex-col gap-4 animate-modal-in">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-base font-extrabold text-foreground flex items-center gap-2">
                <Camera size={18} className="text-primary" />
                <span>Registrar Manobra na Jornada</span>
              </h3>
              <button
                onClick={() => setShowAddModal(false)}
                className="p-1 text-muted-foreground hover:text-foreground"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex flex-col gap-3">
              <div>
                <label className="text-xs font-bold text-muted-foreground block mb-1">
                  Nome da Manobra
                </label>
                <input
                  type="text"
                  value={trickNameToAdd}
                  onChange={e => setTrickNameToAdd(e.target.value)}
                  placeholder="Ex: Kickflip, 360 Flip, Ollie..."
                  className="w-full bg-surface2 border border-border rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-bold text-foreground focus:outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-muted-foreground block mb-1">
                  Status no Skate
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setTrickStatusToAdd('mastered')}
                    className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                      trickStatusToAdd === 'mastered'
                        ? 'bg-hit/15 border-hit text-hit'
                        : 'border-border bg-surface2 text-muted-foreground'
                    }`}
                  >
                    ✓ Na Base
                  </button>
                  <button
                    type="button"
                    onClick={() => setTrickStatusToAdd('learning')}
                    className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                      trickStatusToAdd === 'learning'
                        ? 'bg-amber-400/15 border-amber-400 text-amber-400'
                        : 'border-border bg-surface2 text-muted-foreground'
                    }`}
                  >
                    ⚡ Treinando
                  </button>
                  <button
                    type="button"
                    onClick={() => setTrickStatusToAdd('wishlist')}
                    className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                      trickStatusToAdd === 'wishlist'
                        ? 'bg-neon/15 border-neon text-neon'
                        : 'border-border bg-surface2 text-muted-foreground'
                    }`}
                  >
                    🎯 Meta
                  </button>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-muted-foreground block mb-1">
                  Link do Vídeo / Gravação (Cloudflare R2 / YouTube / Instagram)
                </label>
                <input
                  type="url"
                  value={videoUrlInput}
                  onChange={e => setVideoUrlInput(e.target.value)}
                  placeholder="https://..."
                  className="w-full bg-surface2 border border-border rounded-xl px-3.5 py-2.5 text-xs text-foreground focus:outline-none focus:border-primary"
                />
                <span className="text-[10px] text-muted-foreground mt-1 block">
                  💡 No app nativo (APK), você poderá gravar diretamente da câmera do celular.
                </span>
              </div>

              <div>
                <label className="text-xs font-bold text-muted-foreground block mb-1">
                  Anotações da Sessão (Opcional)
                </label>
                <textarea
                  value={notesInput}
                  onChange={e => setNotesInput(e.target.value)}
                  placeholder="Ex: Acertei no caixote da praça com boa velocidade..."
                  rows={2}
                  className="w-full bg-surface2 border border-border rounded-xl px-3.5 py-2 text-xs text-foreground focus:outline-none focus:border-primary resize-none"
                />
              </div>
            </div>

            <button
              onClick={handleSaveTrickRecord}
              disabled={!trickNameToAdd.trim()}
              className="w-full py-3.5 rounded-xl bg-primary text-primary-foreground font-black text-xs sm:text-sm hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed shadow-md"
            >
              Salvar na Jornada
            </button>
          </div>
        </div>
      )}

      {/* Video Preview Modal */}
      {previewVideoUrl && (
        <div className="fixed inset-0 bg-black/90 z-[110] flex items-center justify-center p-4 backdrop-blur-md" onClick={() => setPreviewVideoUrl(null)}>
          <div className="bg-card border border-border rounded-2xl w-full max-w-[600px] overflow-hidden p-4 flex flex-col gap-3" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-foreground">Vídeo da Manobra</span>
              <button onClick={() => setPreviewVideoUrl(null)} className="p-1 text-muted-foreground hover:text-foreground">
                <X size={18} />
              </button>
            </div>
            <div className="w-full aspect-video bg-black rounded-xl overflow-hidden flex items-center justify-center border border-border">
              <iframe
                src={previewVideoUrl}
                className="w-full h-full"
                title="Skate Video"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
