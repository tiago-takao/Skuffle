import React, { useEffect, useRef, useState } from 'react';
import {
  updateMyIdentity,
  uploadProfileAvatar,
  type ProfileItem,
} from '../social';
import { useLanguage } from '../i18n';

interface CompleteProfileModalProps {
  isOpen: boolean;
  userId: string;
  profile: ProfileItem | null;
  allowSkip?: boolean;
  onClose: () => void;
  onSkip?: () => void;
  onSaved: (updated: ProfileItem) => void;
}

export const CompleteProfileModal: React.FC<CompleteProfileModalProps> = ({
  isOpen,
  userId,
  profile,
  allowSkip = true,
  onClose,
  onSkip,
  onSaved,
}) => {
  const { t } = useLanguage();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [avatarUrl, setAvatarUrl] = useState<string>(profile?.avatar_url || '');
  const [instagram, setInstagram] = useState<string>(profile?.instagram_handle || '');
  const [otherSocial, setOtherSocial] = useState<string>(profile?.other_social_url || '');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setAvatarUrl(profile?.avatar_url || '');
    setInstagram(profile?.instagram_handle || '');
    setOtherSocial(profile?.other_social_url || '');
    setErrorMsg(null);
  }, [isOpen, profile]);

  if (!isOpen) return null;

  const mapIdentityError = (err: unknown): string => {
    const msg = err instanceof Error ? err.message : String(err || '');
    if (msg.includes('INSTAGRAM_URL_NOT_ALLOWED')) return t.identity.instagramUrlError;
    if (msg.includes('INVALID_INSTAGRAM_HANDLE')) return t.identity.instagramInvalidError;
    if (msg.includes('INVALID_OTHER_SOCIAL_URL')) return t.identity.otherSocialInvalidError;
    return msg || t.common.save;
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setErrorMsg(null);
    try {
      const publicUrl = await uploadProfileAvatar(userId, file);
      setAvatarUrl(publicUrl);
    } catch (err) {
      setErrorMsg(mapIdentityError(err));
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!avatarUrl.trim()) {
      setErrorMsg(t.identity.photoLabel);
      return;
    }
    if (!instagram.trim()) {
      setErrorMsg(t.identity.instagramInvalidError);
      return;
    }

    setSaving(true);
    try {
      const updated = await updateMyIdentity(userId, {
        avatarUrl,
        instagramHandle: instagram,
        otherSocialUrl: otherSocial.trim() || null,
      });
      onSaved(updated);
      onClose();
    } catch (err) {
      setErrorMsg(mapIdentityError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/80 z-[120] flex items-center justify-center p-4 backdrop-blur-[4px]"
      onClick={() => {
        if (allowSkip && onSkip) onSkip();
        else onClose();
      }}
    >
      <div
        className="bg-card border border-border rounded-2xl w-full max-w-[440px] p-6 flex flex-col gap-4 animate-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div>
          <h3 className="text-lg font-extrabold text-foreground">{t.identity.modalTitle}</h3>
          <p className="text-xs text-muted-foreground mt-1">{t.identity.modalSubtitle}</p>
        </div>

        <form onSubmit={handleSave} className="flex flex-col gap-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-full border border-border bg-surface2 overflow-hidden flex items-center justify-center text-base font-bold text-primary shrink-0">
              {avatarUrl ? (
                <img src={avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
              ) : (
                <span>🛹</span>
              )}
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-bold text-foreground">{t.identity.photoLabel}</span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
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
              <span className="text-[0.68rem] text-muted-foreground">{t.identity.photoHint}</span>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-foreground">{t.identity.instagramLabel}</label>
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
            <span className="text-[0.68rem] text-muted-foreground">{t.identity.instagramHint}</span>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-foreground">{t.identity.otherSocialLabel}</label>
            <input
              type="url"
              value={otherSocial}
              onChange={(e) => setOtherSocial(e.target.value)}
              placeholder={t.identity.otherSocialPlaceholder}
              className="w-full px-3 py-2.5 rounded-xl bg-surface2 border border-border text-sm text-foreground outline-none focus:border-primary"
            />
          </div>

          {errorMsg && (
            <div className="text-xs font-semibold text-miss bg-miss/10 border border-miss/30 rounded-xl px-3 py-2">
              {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            {allowSkip && (
              <button
                type="button"
                onClick={() => (onSkip ? onSkip() : onClose())}
                className="px-4 py-2.5 rounded-xl border border-border bg-surface2 text-xs font-semibold text-muted-foreground hover:text-foreground"
              >
                {t.identity.notNowButton}
              </button>
            )}
            <button
              type="submit"
              disabled={saving || uploading}
              className="px-5 py-2.5 rounded-xl bg-primary text-black text-xs font-extrabold hover:opacity-90 disabled:opacity-50"
            >
              {saving ? t.identity.savingButton : t.identity.saveButton}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
