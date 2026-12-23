import React from 'react';
import type { TrickItem } from '../data/tricks';
import { useLanguage } from '../i18n';

interface TrickVideoButtonsProps {
  trick: TrickItem;
  compact?: boolean;
  align?: 'center' | 'start';
}

export const TrickVideoButtons: React.FC<TrickVideoButtonsProps> = ({
  trick,
  compact = false,
  align = 'center',
}) => {
  const { t } = useLanguage();
  const baseClass = compact
    ? 'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[0.7rem] font-semibold transition-all'
    : 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[0.76rem] font-semibold transition-all';

  return (
    <div
      className={`flex flex-wrap items-center gap-2 ${align === 'start' ? 'justify-start' : 'justify-center'}`}
      onClick={(e) => e.stopPropagation()}
    >
      {trick.jamie_video_url && (
        <a
          href={trick.jamie_video_url}
          target="_blank"
          rel="noopener noreferrer"
          className={`${baseClass} border-red-500/40 bg-red-500/10 text-red-400 hover:bg-red-500/20 hover:border-red-400`}
        >
          {t.trickList.jamieButton}
        </a>
      )}

      {trick.tutorial_search_url && (
        <a
          href={trick.tutorial_search_url}
          target="_blank"
          rel="noopener noreferrer"
          className={`${baseClass} border-border bg-surface2 text-muted-foreground hover:border-primary hover:text-primary`}
        >
          {t.trickList.tutorialButton}
        </a>
      )}

      {trick.tiago_instagram_url && (
        <a
          href={trick.tiago_instagram_url}
          target="_blank"
          rel="noopener noreferrer"
          className={`${baseClass} border-pink-500/40 bg-pink-500/10 text-pink-400 hover:bg-pink-500/20 hover:border-pink-400`}
        >
          {t.trickList.tiagoButton}
        </a>
      )}
    </div>
  );
};
