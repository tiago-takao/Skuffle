import React, { useState } from 'react';
import {
  buildInviteUrl,
  buildWhatsAppShareUrl,
  canUseNativeShare,
  shareInviteNative,
  type InviteGameMode,
} from '../data/gameInvites';
import { useLanguage } from '../i18n';

interface InviteShareBoxProps {
  token: string;
  mode: InviteGameMode;
  expiresAt?: string | null;
  onCancel?: () => void;
  cancelBusy?: boolean;
  compact?: boolean;
}

export const InviteShareBox: React.FC<InviteShareBoxProps> = ({
  token,
  mode,
  expiresAt,
  onCancel,
  cancelBusy = false,
  compact = false,
}) => {
  const { lang, t, formatDateTime } = useLanguage();
  const [copied, setCopied] = useState(false);
  const [showDesktopOptions, setShowDesktopOptions] = useState(!canUseNativeShare());

  const inviteUrl = buildInviteUrl(token);
  const whatsappUrl = buildWhatsAppShareUrl(token, mode, lang);

  const handlePrimaryShare = async () => {
    const res = await shareInviteNative(token, mode, lang);
    if (res === 'unsupported') {
      setShowDesktopOptions(true);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback: select visible input
    }
  };

  return (
    <div
      className={`w-full bg-surface2 border border-primary/40 rounded-xl ${
        compact ? 'p-3' : 'p-4'
      } flex flex-col gap-2.5`}
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="text-xs font-bold text-primary">
          🔗 {t.invites.shareReadyTitle}
        </span>
        {expiresAt && (
          <span className="text-[0.68rem] text-muted-foreground">
            {t.invites.expiresLabel(formatDateTime(expiresAt))}
          </span>
        )}
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <button
          type="button"
          onClick={handlePrimaryShare}
          className="px-4 py-2 rounded-lg bg-primary text-black text-xs font-extrabold hover:opacity-90"
        >
          📤 {t.invites.inviteByLinkButton}
        </button>

        {onCancel && (
          <button
            type="button"
            disabled={cancelBusy}
            onClick={onCancel}
            className="px-3 py-2 rounded-lg border border-border bg-card text-xs font-semibold text-muted-foreground hover:text-miss disabled:opacity-50"
          >
            {t.invites.ownerCancelButton}
          </button>
        )}
      </div>

      {showDesktopOptions && (
        <div className="flex flex-col gap-2 pt-1 border-t border-border/60">
          <div className="flex items-center gap-2 flex-wrap">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-lg bg-[#25D366]/15 border border-[#25D366]/40 text-[#25D366] text-xs font-bold hover:bg-[#25D366]/25"
            >
              💬 {t.invites.shareWhatsApp}
            </a>
            <button
              type="button"
              onClick={handleCopy}
              className="px-3 py-1.5 rounded-lg border border-border bg-card text-foreground text-xs font-bold hover:border-primary"
            >
              📋 {copied ? t.invites.linkCopied : t.invites.copyLink}
            </button>
          </div>
          <input
            type="text"
            readOnly
            value={inviteUrl}
            onFocus={(e) => e.target.select()}
            className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-card text-[0.72rem] text-muted-foreground font-mono outline-none"
          />
          <p className="text-[0.68rem] text-muted-foreground">
            {t.invites.instagramDirectHint}
          </p>
        </div>
      )}
    </div>
  );
};
