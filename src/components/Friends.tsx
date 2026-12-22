import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { fetchUserLandedTricks } from '../data/userDeck';
import { DeckView } from './DeckView';
import {
  SKATER_STANCE_LABELS,
  acceptFriendRequest,
  deleteFriendship,
  formatSkaterStance,
  getFriendshipsData,
  getMyProfile,
  normalizeSearchTerm,
  searchProfiles,
  sendFriendRequest,
  updateMyStance,
  upsertMyProfile,
  type FriendshipRecord,
  type ProfileItem,
  type SkaterStance,
} from '../social';
import { getCurrentUser, signOut } from '../auth';

const formatError = (err: unknown): string => {
  if (err && typeof err === 'object' && 'message' in err) {
    return String((err as { message: unknown }).message);
  }
  return 'Erro inesperado ao comunicar com o Supabase.';
};

const ProfileAvatar: React.FC<{ profile?: ProfileItem }> = ({ profile }) => {
  if (profile?.avatar_url) {
    return (
      <img
        src={profile.avatar_url}
        alt={profile.username || 'Skatista'}
        className="w-9 h-9 rounded-full object-cover border border-border shrink-0"
      />
    );
  }
  const initial = (profile?.display_name || profile?.username || 'S')[0].toUpperCase();
  return (
    <div className="w-9 h-9 rounded-full bg-primary/15 border border-primary/40 text-primary font-bold text-sm flex items-center justify-center shrink-0">
      {initial}
    </div>
  );
};

export const Friends: React.FC<{
  onBack: () => void;
  onRegisterBackHandler?: (fn: (() => boolean) | null) => void;
}> = ({ onBack, onRegisterBackHandler }) => {
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [myProfile, setMyProfile] = useState<ProfileItem | null>(null);
  const [newUsername, setNewUsername] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newStance, setNewStance] = useState<SkaterStance | ''>('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingStance, setSavingStance] = useState(false);
  const [stanceNotice, setStanceNotice] = useState<string | null>(null);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [friendships, setFriendships] = useState<FriendshipRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState<ProfileItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [viewingFriend, setViewingFriend] = useState<ProfileItem | null>(null);
  const [friendDeckIds, setFriendDeckIds] = useState<Set<number>>(new Set());
  const [loadingFriendDeck, setLoadingFriendDeck] = useState(false);
  const [friendDeckError, setFriendDeckError] = useState<string | null>(null);

  useEffect(() => {
    if (!onRegisterBackHandler) return;
    onRegisterBackHandler(() => {
      if (showLogoutConfirm) {
        if (!loggingOut) setShowLogoutConfirm(false);
        return true;
      }
      if (viewingFriend) {
        setViewingFriend(null);
        return true;
      }
      return false;
    });
    return () => onRegisterBackHandler(null);
  }, [onRegisterBackHandler, showLogoutConfirm, loggingOut, viewingFriend]);

  const loadFriendships = useCallback(async (uid: string) => {
    const list = await getFriendshipsData(uid);
    setFriendships(list);
  }, []);

  useEffect(() => {
    let mounted = true;
    async function init() {
      try {
        setErrorMsg(null);
        const user = await getCurrentUser();
        if (!mounted) return;
        if (user) {
          setUserId(user.id);
          setUserEmail(user.email ?? null);
          const [profile] = await Promise.all([
            getMyProfile(user.id),
            loadFriendships(user.id),
          ]);
          if (mounted) {
            setMyProfile(profile);
          }
        } else {
          setUserId(null);
          setMyProfile(null);
        }
      } catch (err) {
        if (mounted) setErrorMsg(formatError(err));
      } finally {
        if (mounted) setLoading(false);
      }
    }
    init();
    return () => {
      mounted = false;
    };
  }, [loadFriendships]);

  const runSearch = useCallback(
    async (raw: string) => {
      if (!userId) return;
      const clean = normalizeSearchTerm(raw);
      if (!clean) {
        setSearchResults([]);
        setHasSearched(false);
        return;
      }
      setSearching(true);
      setErrorMsg(null);
      try {
        const res = await searchProfiles(clean, userId);
        setSearchResults(res);
        setHasSearched(true);
      } catch (err) {
        setErrorMsg(formatError(err));
      } finally {
        setSearching(false);
      }
    },
    [userId]
  );

  // Debounce search on typing
  useEffect(() => {
    if (!userId) return;
    const clean = normalizeSearchTerm(searchTerm);
    if (!clean) {
      setSearchResults([]);
      setHasSearched(false);
      return;
    }
    const timer = setTimeout(() => {
      runSearch(searchTerm);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchTerm, userId, runSearch]);

  const friendshipByOtherId = useMemo(() => {
    const map = new Map<string, FriendshipRecord>();
    if (!userId) return map;
    for (const f of friendships) {
      const otherId = f.requester_id === userId ? f.addressee_id : f.requester_id;
      map.set(otherId, f);
    }
    return map;
  }, [friendships, userId]);

  const incomingRequests = useMemo(
    () =>
      friendships.filter(
        (f) => f.status === 'pending' && f.addressee_id === userId
      ),
    [friendships, userId]
  );

  const outgoingRequests = useMemo(
    () =>
      friendships.filter(
        (f) => f.status === 'pending' && f.requester_id === userId
      ),
    [friendships, userId]
  );

  const acceptedFriends = useMemo(
    () => friendships.filter((f) => f.status === 'accepted'),
    [friendships]
  );

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) return;
    setSavingProfile(true);
    setErrorMsg(null);
    setStanceNotice(null);
    try {
      const saved = await upsertMyProfile(
        userId,
        newUsername,
        newDisplayName,
        newStance || undefined
      );
      setMyProfile(saved);
    } catch (err) {
      setErrorMsg(formatError(err));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleUpdateStance = async (nextStance: SkaterStance) => {
    if (!userId || savingStance || myProfile?.stance === nextStance) return;
    setSavingStance(true);
    setErrorMsg(null);
    setStanceNotice(null);
    try {
      const updated = await updateMyStance(userId, nextStance);
      setMyProfile(updated);
      setStanceNotice(`Base atualizada para ${SKATER_STANCE_LABELS[nextStance]}.`);
    } catch (err) {
      setErrorMsg(formatError(err));
    } finally {
      setSavingStance(false);
    }
  };

  const handleConfirmLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    setErrorMsg(null);
    try {
      await signOut();
      setUserId(null);
      setUserEmail(null);
      setMyProfile(null);
      setNewUsername('');
      setNewDisplayName('');
      setNewStance('');
      setFriendships([]);
      setSearchTerm('');
      setSearchResults([]);
      setSearching(false);
      setHasSearched(false);
      setBusyId(null);
      setViewingFriend(null);
      setFriendDeckIds(new Set());
      setLoadingFriendDeck(false);
      setFriendDeckError(null);
      setStanceNotice(null);
      setErrorMsg(null);
      setShowLogoutConfirm(false);
      onBack();
    } catch (err) {
      setErrorMsg(formatError(err));
    } finally {
      setLoggingOut(false);
    }
  };

  const handleAdd = async (targetUserId: string) => {
    if (!userId) return;
    setBusyId(targetUserId);
    setErrorMsg(null);
    try {
      await sendFriendRequest(userId, targetUserId);
      await loadFriendships(userId);
    } catch (err) {
      setErrorMsg(formatError(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleAccept = async (friendshipId: string) => {
    if (!userId) return;
    setBusyId(friendshipId);
    setErrorMsg(null);
    try {
      await acceptFriendRequest(friendshipId);
      await loadFriendships(userId);
    } catch (err) {
      setErrorMsg(formatError(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (friendshipId: string) => {
    if (!userId) return;
    setBusyId(friendshipId);
    setErrorMsg(null);
    try {
      await deleteFriendship(friendshipId);
      await loadFriendships(userId);
    } catch (err) {
      setErrorMsg(formatError(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleOpenFriendDeck = async (profile: ProfileItem) => {
    setViewingFriend(profile);
    setFriendDeckIds(new Set());
    setFriendDeckError(null);
    setLoadingFriendDeck(true);
    try {
      const ids = await fetchUserLandedTricks(profile.id);
      setFriendDeckIds(ids);
    } catch (err) {
      setFriendDeckError(formatError(err));
    } finally {
      setLoadingFriendDeck(false);
    }
  };

  const renderProfileInfo = (profile?: ProfileItem, fallbackId?: string) => {
    const stanceLabel = formatSkaterStance(profile?.stance);
    return (
      <div className="flex items-center gap-3 min-w-0">
        <ProfileAvatar profile={profile} />
        <div className="flex flex-col min-w-0">
          <span className="text-foreground font-semibold text-sm truncate">
            {profile?.display_name || (profile?.username ? `@${profile.username}` : 'Skatista')}
          </span>
          <span className="text-xs text-muted-foreground truncate">
            {profile?.username ? `@${profile.username}` : fallbackId?.slice(0, 8)}
            {stanceLabel ? ` · ${stanceLabel}` : ''}
          </span>
        </div>
      </div>
    );
  };

  if (viewingFriend) {
    const friendStance = formatSkaterStance(viewingFriend.stance);
    const subtitleParts = [
      viewingFriend.display_name || undefined,
      friendStance || undefined,
    ].filter(Boolean);
    return (
      <DeckView
        title={`Deck de @${viewingFriend.username || 'skatista'}`}
        subtitle={subtitleParts.length > 0 ? subtitleParts.join(' · ') : undefined}
        landedIds={friendDeckIds}
        loading={loadingFriendDeck}
        errorMsg={friendDeckError}
        readOnly
        onBack={() => setViewingFriend(null)}
      />
    );
  }

  const myStanceLabel = formatSkaterStance(myProfile?.stance);
  const hasLegacyStance = Boolean(myProfile?.stance && !myStanceLabel);

  return (
    <div className="w-full flex flex-col items-center p-6">
      <div className="w-full max-w-[700px] flex items-center justify-between mb-6">
        <button
          onClick={onBack}
          className="px-3.5 py-2 rounded-lg border border-border bg-card text-muted-foreground text-sm hover:border-primary hover:text-primary transition-all"
        >
          ← Voltar
        </button>
        <h2 className="text-xl font-extrabold text-foreground">Amigos & Comunidade</h2>
        {userId ? (
          <button
            type="button"
            disabled={loggingOut}
            onClick={() => setShowLogoutConfirm(true)}
            className="px-3 py-2 rounded-lg border border-miss/40 bg-miss/10 text-miss text-xs font-bold hover:bg-miss/20 disabled:opacity-50 transition-all shrink-0"
          >
            {loggingOut ? 'Saindo...' : 'Sair da conta'}
          </button>
        ) : (
          <div className="w-[72px]" />
        )}
      </div>

      {showLogoutConfirm && (
        <div
          className="fixed inset-0 bg-black/75 z-[100] flex items-center justify-center p-4 backdrop-blur-[4px]"
          onClick={() => {
            if (!loggingOut) setShowLogoutConfirm(false);
          }}
        >
          <div
            className="bg-card border border-border rounded-2xl w-full max-w-[360px] p-6 flex flex-col gap-4 animate-modal-in"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-foreground">Sair desta conta?</h3>
            <p className="text-xs text-muted-foreground">
              Você voltará para a tela inicial e poderá entrar com outra conta. Seus dados no Supabase permanecem salvos.
            </p>
            {errorMsg && (
              <div className="p-2.5 rounded-lg border border-miss/40 bg-miss/10 text-miss text-xs">
                <strong>Erro:</strong> {errorMsg}
              </div>
            )}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={loggingOut}
                onClick={() => setShowLogoutConfirm(false)}
                className="py-2.5 rounded-xl border border-border bg-surface2 text-foreground text-sm font-semibold hover:border-primary disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={loggingOut}
                onClick={handleConfirmLogout}
                className="py-2.5 rounded-xl bg-miss text-white text-sm font-bold hover:opacity-90 disabled:opacity-50"
              >
                {loggingOut ? 'Saindo...' : 'Sair'}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="w-full max-w-[700px] flex flex-col gap-5">
        {errorMsg && (
          <div className="p-3.5 rounded-xl border border-miss/40 bg-miss/10 text-miss text-sm">
            <strong>Erro:</strong> {errorMsg}
          </div>
        )}

        {loading ? (
          <div className="bg-card border border-border rounded-2xl p-6 text-center text-muted-foreground">
            Carregando...
          </div>
        ) : !userId ? (
          <div className="bg-card border border-border rounded-2xl p-6 text-center text-muted-foreground">
            Faça login na sua conta para buscar e adicionar amigos.
          </div>
        ) : !myProfile?.username ? (
          <div className="bg-card border border-border rounded-2xl p-6 flex flex-col gap-4">
            <div>
              <h3 className="text-base font-bold text-foreground">Escolha seu @username</h3>
              <p className="text-xs text-muted-foreground mt-1">
                Para buscar e ser encontrado por outros skatistas, defina um @username único para sua conta
                {userEmail ? ` (${userEmail})` : ''}.
              </p>
            </div>
            <form onSubmit={handleSaveProfile} className="flex flex-col gap-3">
              <input
                type="text"
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
                placeholder="@username (ex: tiago_skate)"
                required
                className="px-3.5 py-2.5 rounded-xl border border-border bg-surface2 text-foreground text-sm focus:border-primary outline-none"
              />
              <input
                type="text"
                value={newDisplayName}
                onChange={(e) => setNewDisplayName(e.target.value)}
                placeholder="Nome de exibição (opcional)"
                className="px-3.5 py-2.5 rounded-xl border border-border bg-surface2 text-foreground text-sm focus:border-primary outline-none"
              />
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-muted-foreground">Sua base</span>
                <div className="grid grid-cols-2 gap-2">
                  {(['regular', 'goofy'] as const).map((option) => {
                    const selected = newStance === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setNewStance(option)}
                        className={`py-2.5 rounded-xl border text-sm font-bold transition-all ${
                          selected
                            ? 'border-primary bg-primary/15 text-primary'
                            : 'border-border bg-surface2 text-muted-foreground hover:border-[#444] hover:text-foreground'
                        }`}
                      >
                        {SKATER_STANCE_LABELS[option]}
                      </button>
                    );
                  })}
                </div>
              </div>
              <button
                type="submit"
                disabled={savingProfile || !normalizeSearchTerm(newUsername)}
                className="w-full py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-bold hover:opacity-90 disabled:opacity-50"
              >
                {savingProfile ? 'Salvando...' : 'Salvar @username e continuar'}
              </button>
            </form>
          </div>
        ) : (
          <>
            <div className="bg-card border border-border rounded-xl px-4 py-3 flex flex-col gap-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-foreground font-semibold">
                  Você é <span className="text-primary">@{myProfile.username}</span>
                  {myProfile.display_name ? ` (${myProfile.display_name})` : ''}
                  {myStanceLabel ? (
                    <span className="text-muted-foreground font-medium"> · {myStanceLabel}</span>
                  ) : null}
                </span>
                {userEmail && <span className="text-muted-foreground">{userEmail}</span>}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border">
                <span className="text-muted-foreground font-semibold">Sua base:</span>
                <div className="flex items-center gap-2">
                  {(['regular', 'goofy'] as const).map((option) => {
                    const active = myProfile.stance === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        disabled={savingStance}
                        onClick={() => handleUpdateStance(option)}
                        className={`px-3 py-1 rounded-lg border text-xs font-bold transition-all disabled:opacity-50 ${
                          active
                            ? 'border-primary bg-primary/15 text-primary'
                            : 'border-border bg-surface2 text-muted-foreground hover:border-[#444] hover:text-foreground'
                        }`}
                      >
                        {savingStance && !active ? 'Salvando...' : SKATER_STANCE_LABELS[option]}
                      </button>
                    );
                  })}
                </div>
              </div>

              {hasLegacyStance && (
                <p className="text-[0.7rem] text-amateur3">
                  Valor atual salvo na base: &quot;{myProfile.stance}&quot;. Escolha Regular ou Goofy acima para atualizar.
                </p>
              )}

              {stanceNotice && (
                <p className="text-[0.7rem] text-hit font-semibold">{stanceNotice}</p>
              )}
            </div>

            {/* Search Card */}
            <div className="bg-card border border-border rounded-2xl p-5 flex flex-col gap-3.5">
              <div className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                Buscar skatistas por @username
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runSearch(searchTerm);
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Digite o @username (ex: tiago)"
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-border bg-surface2 text-foreground text-sm focus:border-primary outline-none"
                />
                <button
                  type="submit"
                  disabled={searching || !normalizeSearchTerm(searchTerm)}
                  className="px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-bold hover:opacity-90 disabled:opacity-40 transition-all"
                >
                  {searching ? 'Buscando...' : 'Buscar'}
                </button>
              </form>

              {hasSearched && !searching && searchResults.length === 0 && (
                <p className="text-xs text-muted-foreground py-2">
                  Nenhum usuário encontrado para "{normalizeSearchTerm(searchTerm)}".
                </p>
              )}

              {searchResults.length > 0 && (
                <div className="flex flex-col gap-2 pt-1">
                  {searchResults.map((p) => {
                    const rel = friendshipByOtherId.get(p.id);
                    const isBusy = busyId === p.id || (rel ? busyId === rel.id : false);

                    return (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-3 p-3 bg-surface2 rounded-xl border border-border"
                      >
                        {renderProfileInfo(p, p.id)}
                        <div className="flex items-center gap-2 shrink-0">
                          {!rel && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleAdd(p.id)}
                              className="px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-bold hover:opacity-90 disabled:opacity-50"
                            >
                              {isBusy ? '...' : 'Adicionar'}
                            </button>
                          )}

                          {rel && rel.status === 'pending' && rel.requester_id === userId && (
                            <>
                              <span className="px-2.5 py-1 rounded-lg border border-amateur3/40 bg-amateur3/10 text-amateur3 text-xs font-semibold">
                                Pendente
                              </span>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleDelete(rel.id)}
                                className="px-2.5 py-1 rounded-lg border border-border text-muted-foreground text-xs hover:border-miss hover:text-miss disabled:opacity-50"
                              >
                                Cancelar
                              </button>
                            </>
                          )}

                          {rel && rel.status === 'pending' && rel.addressee_id === userId && (
                            <>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleAccept(rel.id)}
                                className="px-3 py-1.5 rounded-lg bg-hit/15 border border-hit text-hit text-xs font-bold hover:bg-hit/25 disabled:opacity-50"
                              >
                                Aceitar
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleDelete(rel.id)}
                                className="px-3 py-1.5 rounded-lg bg-miss/10 border border-miss/50 text-miss text-xs font-bold hover:bg-miss/20 disabled:opacity-50"
                              >
                                Recusar
                              </button>
                            </>
                          )}

                          {rel && rel.status === 'accepted' && (
                            <>
                              <span className="px-2.5 py-1 rounded-lg border border-hit/40 bg-hit/10 text-hit text-xs font-semibold">
                                Amigos
                              </span>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleDelete(rel.id)}
                                className="px-2.5 py-1 rounded-lg border border-border text-muted-foreground text-xs hover:border-miss hover:text-miss disabled:opacity-50"
                              >
                                Remover
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Incoming Friend Requests */}
            {incomingRequests.length > 0 && (
              <div className="bg-card border border-border rounded-2xl p-5 flex flex-col gap-3">
                <div className="text-xs font-semibold uppercase tracking-[0.08em] text-primary">
                  Pedidos recebidos ({incomingRequests.length})
                </div>
                <div className="flex flex-col gap-2">
                  {incomingRequests.map((req) => (
                    <div
                      key={req.id}
                      className="flex items-center justify-between gap-3 p-3 bg-surface2 rounded-xl border border-border"
                    >
                      {renderProfileInfo(req.profile, req.requester_id)}
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={busyId === req.id}
                          onClick={() => handleAccept(req.id)}
                          className="px-3 py-1.5 rounded-lg bg-hit/15 border border-hit text-hit text-xs font-bold hover:bg-hit/25 disabled:opacity-50"
                        >
                          Aceitar
                        </button>
                        <button
                          type="button"
                          disabled={busyId === req.id}
                          onClick={() => handleDelete(req.id)}
                          className="px-3 py-1.5 rounded-lg bg-miss/10 border border-miss/50 text-miss text-xs font-bold hover:bg-miss/20 disabled:opacity-50"
                        >
                          Recusar
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Outgoing Pending Requests */}
            {outgoingRequests.length > 0 && (
              <div className="bg-card border border-border rounded-2xl p-5 flex flex-col gap-3">
                <div className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                  Pedidos enviados ({outgoingRequests.length})
                </div>
                <div className="flex flex-col gap-2">
                  {outgoingRequests.map((req) => (
                    <div
                      key={req.id}
                      className="flex items-center justify-between gap-3 p-3 bg-surface2 rounded-xl border border-border"
                    >
                      {renderProfileInfo(req.profile, req.addressee_id)}
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs text-amateur3 font-semibold">Pendente</span>
                        <button
                          type="button"
                          disabled={busyId === req.id}
                          onClick={() => handleDelete(req.id)}
                          className="px-2.5 py-1 rounded-lg border border-border text-muted-foreground text-xs hover:border-miss hover:text-miss disabled:opacity-50"
                        >
                          Cancelar
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Accepted Friends */}
            <div className="bg-card border border-border rounded-2xl p-5 flex flex-col gap-3">
              <div className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                Meus Amigos ({acceptedFriends.length})
              </div>
              {acceptedFriends.length === 0 ? (
                <p className="text-muted-foreground text-sm text-center py-4">
                  Nenhum amigo adicionado ainda. Use a busca acima para encontrar skatistas!
                </p>
              ) : (
                <div className="flex flex-col gap-2">
                  {acceptedFriends.map((f) => {
                    const otherId = f.requester_id === userId ? f.addressee_id : f.requester_id;
                    return (
                      <div
                        key={f.id}
                        className="flex items-center justify-between gap-3 p-3 bg-surface2 rounded-xl border border-border"
                      >
                        {renderProfileInfo(f.profile, otherId)}
                        <div className="flex items-center gap-2 shrink-0">
                          {f.profile && (
                            <button
                              type="button"
                              onClick={() => handleOpenFriendDeck(f.profile!)}
                              className="px-3 py-1.5 rounded-lg border border-primary/50 bg-primary/10 text-primary text-xs font-bold hover:bg-primary/20 transition-all"
                            >
                              Ver Deck
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busyId === f.id}
                            onClick={() => handleDelete(f.id)}
                            className="px-2.5 py-1.5 rounded-lg border border-border text-muted-foreground text-xs hover:border-miss hover:text-miss disabled:opacity-50"
                          >
                            Remover
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
