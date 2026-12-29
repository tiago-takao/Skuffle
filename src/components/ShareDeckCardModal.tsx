import React, { useEffect, useState } from 'react';
import { SKUFFLE_PUBLIC_URL } from '../config/campaignConfig';
import { useLanguage } from '../i18n';
import type { ProfileItem } from '../social';

interface ShareDeckCardModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: ProfileItem | null;
  provenCount: number;
  bestConsistencyPct: number;
  bestConsistencyCount: number;
  rankingPosition: number | null;
}

export const ShareDeckCardModal: React.FC<ShareDeckCardModalProps> = ({
  isOpen,
  onClose,
  profile,
  provenCount,
  bestConsistencyPct,
  bestConsistencyCount,
  rankingPosition,
}) => {
  const { t } = useLanguage();
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;

    const renderCard = async () => {
      setBusy(true);
      const canvas = document.createElement('canvas');
      canvas.width = 1080;
      canvas.height = 1920;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Background gradient
      const bg = ctx.createLinearGradient(0, 0, 1080, 1920);
      bg.addColorStop(0, '#0f0f0f');
      bg.addColorStop(0.55, '#19130f');
      bg.addColorStop(1, '#0c0c0c');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 1080, 1920);

      // Decorative accent glow
      const glow = ctx.createRadialGradient(540, 420, 40, 540, 420, 540);
      glow.addColorStop(0, 'rgba(249, 115, 22, 0.25)');
      glow.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, 1080, 1080);

      // Header brand
      ctx.fillStyle = '#f97316';
      ctx.font = '900 72px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SKUFFLE', 540, 175);

      ctx.fillStyle = '#a3ff12';
      ctx.font = '700 30px system-ui, -apple-system, sans-serif';
      ctx.fillText('SKATEBOARD DECK CARD', 540, 228);

      // Avatar circle
      const cx = 540;
      const cy = 440;
      const r = 135;

      let avatarImg: HTMLImageElement | null = null;
      if (profile?.avatar_url) {
        try {
          avatarImg = await new Promise<HTMLImageElement>((resolve, reject) => {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => resolve(img);
            img.onerror = () => reject(new Error('img'));
            img.src = profile.avatar_url!;
          });
        } catch {
          avatarImg = null;
        }
      }

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      if (avatarImg) {
        ctx.drawImage(avatarImg, cx - r, cy - r, r * 2, r * 2);
      } else {
        ctx.fillStyle = '#242424';
        ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
        const label = (profile?.username || profile?.display_name || 'SK')
          .slice(0, 2)
          .toUpperCase();
        ctx.fillStyle = '#f97316';
        ctx.font = '900 84px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, cx, cy);
      }
      ctx.restore();

      ctx.beginPath();
      ctx.arc(cx, cy, r + 4, 0, Math.PI * 2);
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 8;
      ctx.stroke();

      // @username & Instagram
      const userHandle = profile?.username
        ? `@${profile.username}`
        : profile?.display_name || '@skater';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#f5f5f5';
      ctx.font = '900 58px system-ui, -apple-system, sans-serif';
      ctx.fillText(userHandle, 540, 665);

      if (profile?.instagram_handle) {
        ctx.fillStyle = '#f472b6';
        ctx.font = '700 36px system-ui, -apple-system, sans-serif';
        ctx.fillText(`IG @${profile.instagram_handle.replace(/^@+/, '')}`, 540, 725);
      }

      if (profile?.beat_tiago) {
        ctx.fillStyle = 'rgba(251, 191, 36, 0.2)';
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.7)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(330, 760, 420, 62, 31);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fcd34d';
        ctx.font = '800 30px system-ui, -apple-system, sans-serif';
        ctx.fillText(`🏆 ${t.campaign.beatTiagoBadge}`, 540, 801);
      }

      // 3 Stat boxes
      const stats = [
        {
          label: t.campaign.shareDeckProvenLabel,
          value: String(provenCount),
          sub: null as string | null,
          color: '#a3ff12',
          y: 910,
        },
        {
          label: t.campaign.shareDeckBestConsistencyLabel,
          value: `${bestConsistencyPct}%`,
          sub:
            bestConsistencyCount > 0
              ? t.campaign.shareDeckBestConsistencySub(
                  bestConsistencyCount,
                  bestConsistencyPct
                )
              : null,
          color: '#f97316',
          y: 1170,
        },
        {
          label: t.campaign.shareDeckRankLabel,
          value: rankingPosition ? `#${rankingPosition}` : '-',
          sub: null as string | null,
          color: '#38bdf8',
          y: 1430,
        },
      ];

      for (const st of stats) {
        ctx.fillStyle = '#1a1a1a';
        ctx.strokeStyle = '#2e2e2e';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(120, st.y, 840, 218, 32);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#888888';
        ctx.font = '700 28px system-ui, -apple-system, sans-serif';
        ctx.fillText(st.label, 540, st.y + 60);

        ctx.fillStyle = st.color;
        ctx.font = '900 82px system-ui, -apple-system, sans-serif';
        ctx.fillText(st.value, 540, st.y + (st.sub ? 148 : 162));

        if (st.sub) {
          ctx.fillStyle = '#d4d4d4';
          ctx.font = '700 28px system-ui, -apple-system, sans-serif';
          ctx.fillText(st.sub, 540, st.y + 194);
        }
      }

      // Footer URL
      ctx.fillStyle = '#f5f5f5';
      ctx.font = '800 42px system-ui, -apple-system, sans-serif';
      ctx.fillText(SKUFFLE_PUBLIC_URL, 540, 1790);

      const url = canvas.toDataURL('image/png');
      const generatedBlob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/png')
      );

      if (!cancelled) {
        setDataUrl(url);
        setBlob(generatedBlob);
        setBusy(false);
      }
    };

    renderCard();
    return () => {
      cancelled = true;
    };
  }, [isOpen, profile, provenCount, bestConsistencyPct, bestConsistencyCount, rankingPosition, t]);

  if (!isOpen) return null;

  const handleDownload = () => {
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `skuffle-deck-${profile?.username || 'skater'}.png`;
    a.click();
  };

  const handleNativeShare = async () => {
    if (!blob) return;
    const file = new File([blob], `skuffle-deck-${profile?.username || 'skater'}.png`, {
      type: 'image/png',
    });
    const nav = navigator as Navigator & {
      canShare?: (data?: ShareData) => boolean;
    };
    if (nav.share && nav.canShare?.({ files: [file] })) {
      try {
        await nav.share({
          files: [file],
          title: t.campaign.shareDeckTitle,
          text: SKUFFLE_PUBLIC_URL,
        });
        return;
      } catch {
        // fallback to download
      }
    }
    handleDownload();
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[130] bg-black/80 backdrop-blur-[4px] flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[380px] bg-card border border-border rounded-2xl p-5 flex flex-col gap-3.5 animate-modal-in max-h-[92vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-extrabold text-foreground">
              {t.campaign.shareDeckTitle}
            </h3>
            <p className="text-xs text-muted-foreground">
              {t.campaign.shareDeckSubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-2.5 py-1 rounded-lg border border-border text-xs text-muted-foreground"
          >
            ✕
          </button>
        </div>

        <div className="w-full aspect-[9/16] max-h-[55vh] mx-auto rounded-xl overflow-hidden border border-border bg-black flex items-center justify-center">
          {busy || !dataUrl ? (
            <span className="text-xs text-muted-foreground">...</span>
          ) : (
            <img
              src={dataUrl}
              alt={t.campaign.shareDeckTitle}
              className="w-full h-full object-contain"
            />
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={!blob}
            onClick={handleNativeShare}
            className="py-2.5 rounded-xl bg-primary text-black text-xs font-extrabold hover:opacity-90 disabled:opacity-40"
          >
            {t.campaign.shareDeckNative}
          </button>
          <button
            type="button"
            disabled={!dataUrl}
            onClick={handleDownload}
            className="py-2.5 rounded-xl border border-border bg-surface2 text-foreground text-xs font-bold hover:border-primary disabled:opacity-40"
          >
            {t.campaign.shareDeckDownload}
          </button>
        </div>
      </div>
    </div>
  );
};
