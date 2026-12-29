import React from 'react';
import { buildInstagramUrl } from '../social';
import { useLanguage } from '../i18n';

interface SkaterIdentityBadgeProps {
  username?: string | null;
  displayName?: string | null;
  avatarUrl?: string | null;
  instagramHandle?: string | null;
  isProfileComplete?: boolean;
  beatTiago?: boolean;
  size?: 'sm' | 'md';
  onClickUser?: () => void;
  showInstagram?: boolean;
}

export const SkaterIdentityBadge: React.FC<SkaterIdentityBadgeProps> = ({
  username,
  displayName,
  avatarUrl,
  instagramHandle,
  isProfileComplete,
  beatTiago,
  size = 'md',
  onClickUser,
  showInstagram = true,
}) => {
  const { t } = useLanguage();
  const label = username ? `@${username}` : displayName || 'Skater';
  const initials = label.replace(/^@/, '').slice(0, 2).toUpperCase();
  const igUrl = buildInstagramUrl(instagramHandle);
  const avatarSize = size === 'sm' ? 'w-7 h-7 text-[0.65rem]' : 'w-9 h-9 text-xs';

  return (
    <div className="flex items-center gap-2.5 min-w-0">
      <button
        type="button"
        onClick={onClickUser}
        disabled={!onClickUser}
        className={`${avatarSize} rounded-full overflow-hidden border border-border bg-surface2 flex items-center justify-center font-bold text-primary shrink-0 ${
          onClickUser ? 'hover:border-primary transition-colors cursor-pointer' : 'cursor-default'
        }`}
      >
        {avatarUrl ? (
          <img src={avatarUrl} alt={label} className="w-full h-full object-cover" />
        ) : (
          <span>{initials}</span>
        )}
      </button>

      <div className="flex flex-col min-w-0">
        <div className="flex items-center gap-1.5 min-w-0">
          {onClickUser ? (
            <button
              type="button"
              onClick={onClickUser}
              className="text-sm font-bold text-foreground hover:text-primary truncate text-left"
            >
              {label}
            </button>
          ) : (
            <span className="text-sm font-bold text-foreground truncate">{label}</span>
          )}
          {isProfileComplete && (
            <span
              title={t.identity.completeBadge}
              aria-label={t.identity.completeBadge}
              className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-hit/20 border border-hit/50 text-hit text-[0.6rem] font-extrabold shrink-0"
            >
              ✓
            </span>
          )}
          {beatTiago && (
            <span
              title={t.campaign.beatTiagoBadge}
              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-400/50 text-amber-300 text-[0.58rem] font-extrabold shrink-0"
            >
              🏆 {t.campaign.beatTiagoBadge}
            </span>
          )}
        </div>

        {showInstagram && igUrl && instagramHandle && (
          <a
            href={igUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="text-[0.7rem] text-pink-400 hover:underline truncate"
          >
            IG @{instagramHandle.replace(/^@+/, '')}
          </a>
        )}
      </div>
    </div>
  );
};
