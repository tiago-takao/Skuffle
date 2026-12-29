import React, { useEffect, useRef, useState } from 'react';
import { useLanguage, type Language } from '../i18n';
import InstallPrompt from './InstallPrompt';
import {
  buildInstagramUrl,
  updateMyIdentity,
  uploadProfileAvatar,
  type ProfileItem,
} from '../social';

export const SettingsScreen: React.FC<{
  onBack: () => void;
  onOpenDonate?: () => void;
  onShareDeck?: () => void;
  userId?: string | null;
  profile?: ProfileItem | null;
  onProfileUpdated?: (updated: ProfileItem) => void;
}> = ({ onBack, onOpenDonate, onShareDeck, userId, profile, onProfileUpdated }) => {
  const { lang, setLang, t } = useLanguage();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [avatarUrl, setAvatarUrl] = useState(profile?.avatar_url || '');
  const [instagram, setInstagram] = useState(profile?.instagram_handle || '');
  const [otherSocial, setOtherSocial] = useState(profile?.other_social_url || '');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [identityMsg, setIdentityMsg] = useState<string | null>(null);
  const [identityError, setIdentityError] = useState<string | null>(null);

  useEffect(() => {
    setAvatarUrl(profile?.avatar_url || '');
    setInstagram(profile?.instagram_handle || '');
    setOtherSocial(profile?.other_social_url || '');
  }, [profile]);

  const mapIdentityError = (err: unknown): string => {
    const msg = err instanceof Error ? err.message : String(err || '');
    if (msg.includes('INSTAGRAM_URL_NOT_ALLOWED')) return t.identity.instagramUrlError;
    if (msg.includes('INVALID_INSTAGRAM_HANDLE')) return t.identity.instagramInvalidError;
    if (msg.includes('INVALID_OTHER_SOCIAL_URL')) return t.identity.otherSocialInvalidError;
    return msg || t.common.save;
  };

  const handleUploadAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !userId) return;
    setUploading(true);
    setIdentityError(null);
    setIdentityMsg(null);
    try {
      const publicUrl = await uploadProfileAvatar(userId, file);
      setAvatarUrl(publicUrl);
    } catch (err) {
      setIdentityError(mapIdentityError(err));
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSaveIdentity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) return;
    setIdentityError(null);
    setIdentityMsg(null);
    setSaving(true);
    try {
      const updated = await updateMyIdentity(userId, {
        avatarUrl: avatarUrl.trim() || null,
        instagramHandle: instagram.trim() || null,
        otherSocialUrl: otherSocial.trim() || null,
      });
      onProfileUpdated?.(updated);
      setIdentityMsg(t.identity.savedSuccess);
    } catch (err) {
      setIdentityError(mapIdentityError(err));
    } finally {
      setSaving(false);
    }
  };

  const igUrl = buildInstagramUrl(profile?.instagram_handle);

  const options: { id: Language; label: string; flag: string }[] = [
    { id: 'pt', label: t.settings.portuguese, flag: '🇧🇷' },
    { id: 'en', label: t.settings.english, flag: '🇺🇸' },
  ];

  return (
    <div className="w-full flex flex-col items-center min-h-screen p-6">
      <div className="w-full max-w-[700px] flex items-center justify-between mb-6">
        <button
          onClick={onBack}
          className="px-3.5 py-2 rounded-lg border-[1.5px] border-border bg-card text-muted-foreground text-sm font-medium hover:border-primary hover:text-primary transition-all"
        >
          ← {t.common.back}
        </button>
        <h2 className="text-xl font-extrabold text-foreground">{t.settings.title}</h2>
        <div className="w-[76px]" />
      </div>

      <div className="w-full max-w-[700px] flex flex-col gap-5">
        {userId && (
          <div className="bg-card border border-border rounded-2xl p-6 flex flex-col gap-4">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div>
                <h3 className="text-base font-bold text-foreground">
                  {t.identity.settingsSectionTitle}
                </h3>
                <p className="text-xs text-muted-foreground mt-1">
                  {t.identity.settingsSectionDesc}
                </p>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {profile?.beat_tiago && (
                  <span className="text-[0.7rem] font-extrabold px-2.5 py-1 rounded-full border border-amber-400/50 bg-amber-400/15 text-amber-300">
                    🏆 {t.campaign.beatTiagoBadge}
                  </span>
                )}
                <span
                  className={`text-[0.7rem] font-bold px-2.5 py-1 rounded-full border ${
                    profile?.is_profile_complete
                      ? 'border-hit/40 bg-hit/15 text-hit'
                      : 'border-amber-400/40 bg-amber-400/10 text-amber-300'
                  }`}
                >
                  {profile?.is_profile_complete
                    ? `✓ ${t.identity.completeBadge}`
                    : t.identity.incompleteBadge}
                </span>
              </div>
            </div>

            {onShareDeck && (
              <button
                type="button"
                onClick={onShareDeck}
                className="w-full py-2.5 px-4 rounded-xl border border-[#A3FF12]/40 bg-[#A3FF12]/10 text-[#A3FF12] text-xs font-extrabold hover:bg-[#A3FF12]/20 transition-all"
              >
                🖼️ {t.campaign.shareDeckButton}
              </button>
            )}

            {profile?.auto_approve_revoked && (
              <div className="bg-miss/10 border border-miss/30 rounded-xl p-3 text-xs text-miss">
                <div className="font-bold">{t.identity.autoApproveRevokedTitle}</div>
                <div className="mt-0.5 text-muted-foreground">
                  {t.identity.autoApproveRevokedDesc}
                </div>
              </div>
            )}

            <form onSubmit={handleSaveIdentity} className="flex flex-col gap-3.5">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-full border border-border bg-surface2 overflow-hidden flex items-center justify-center text-base font-bold text-primary shrink-0">
                  {avatarUrl ? (
                    <img src={avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
                  ) : (
                    <span>🛹</span>
                  )}
                </div>
                <div className="flex flex-col gap-1">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleUploadAvatar}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3.5 py-2 rounded-xl border border-primary/40 bg-primary/10 text-primary text-xs font-bold hover:bg-primary/20 disabled:opacity-50 w-fit"
                  >
                    {uploading
                      ? '...'
                      : avatarUrl
                        ? t.identity.changePhotoButton
                        : t.identity.uploadPhotoButton}
                  </button>
                  <span className="text-[0.68rem] text-muted-foreground">
                    {t.identity.photoHint}
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-bold text-foreground">
                  {t.identity.instagramLabel}
                </label>
                <div className="flex items-center bg-surface2 border border-border rounded-xl px-3 focus-within:border-primary">
                  <span className="text-sm text-muted-foreground font-bold mr-1">@</span>
                  <input
                    type="text"
                    value={instagram}
                    onChange={(e) => setInstagram(e.target.value)}
                    placeholder={t.identity.instagramPlaceholder}
                    className="w-full py-2.5 bg-transparent text-sm text-foreground outline-none"
                  />
                </div>
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[0.68rem] text-muted-foreground">
                    {t.identity.instagramHint}
                  </span>
                  {igUrl && profile?.instagram_handle && (
                    <a
                      href={igUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[0.7rem] text-pink-400 hover:underline"
                    >
                      {igUrl} ↗
                    </a>
                  )}
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-bold text-foreground">
                  {t.identity.otherSocialLabel}
                </label>
                <input
                  type="url"
                  value={otherSocial}
                  onChange={(e) => setOtherSocial(e.target.value)}
                  placeholder={t.identity.otherSocialPlaceholder}
                  className="w-full px-3 py-2.5 rounded-xl bg-surface2 border border-border text-sm text-foreground outline-none focus:border-primary"
                />
              </div>

              {identityError && (
                <p className="text-xs font-semibold text-miss">{identityError}</p>
              )}
              {identityMsg && (
                <p className="text-xs font-semibold text-hit">{identityMsg}</p>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving || uploading}
                  className="px-4 py-2 rounded-xl bg-primary text-black text-xs font-extrabold hover:opacity-90 disabled:opacity-50"
                >
                  {saving ? t.identity.savingButton : t.identity.saveButton}
                </button>
              </div>
            </form>
          </div>
        )}

        <InstallPrompt variant="settings" />

        <div className="bg-card border border-border rounded-2xl p-6 flex flex-col gap-4">
          <div>
            <h3 className="text-base font-bold text-foreground">{t.settings.languageSection}</h3>
            <p className="text-xs text-muted-foreground mt-1">{t.settings.languageDesc}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {options.map((opt) => {
              const active = lang === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setLang(opt.id)}
                  className={`flex items-center justify-between gap-3 px-4 py-3.5 rounded-xl border-[1.5px] text-sm font-bold transition-all ${
                    active
                      ? 'border-primary bg-primary/15 text-primary'
                      : 'border-border bg-surface2 text-muted-foreground hover:border-[#444] hover:text-foreground'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <span className="text-xl">{opt.flag}</span>
                    <span>{opt.label}</span>
                  </span>
                  {active && <span className="text-xs font-extrabold">✓</span>}
                </button>
              );
            })}
          </div>

          <p className="text-xs text-hit font-medium">{t.settings.savedNotice}</p>
        </div>

        {onOpenDonate && (
          <button
            type="button"
            onClick={onOpenDonate}
            className="w-full bg-card border-[1.5px] border-border rounded-2xl p-4 flex items-center justify-between gap-3 hover:border-hit transition-all"
          >
            <div className="flex items-center gap-3">
              <span className="text-xl">💚</span>
              <span className="text-sm font-bold text-foreground">
                {t.home.supportTitle}
              </span>
            </div>
            <span className="text-[0.68rem] font-semibold uppercase tracking-widest text-hit border border-hit/40 rounded-full px-2.5 py-0.5">
              Pix
            </span>
          </button>
        )}
      </div>
    </div>
  );
};
