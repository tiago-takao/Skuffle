import React, { useState } from 'react';
import {
  isSoundEnabled,
  setSoundEnabled,
  unlockGameAudio,
} from '../utils/gameSounds';
import { useLanguage } from '../i18n';

interface SoundToggleButtonProps {
  onChange?: (enabled: boolean) => void;
}

export const SoundToggleButton: React.FC<SoundToggleButtonProps> = ({
  onChange,
}) => {
  const { t } = useLanguage();
  const [enabled, setEnabled] = useState<boolean>(() => isSoundEnabled());

  const toggle = () => {
    const next = !enabled;
    setSoundEnabled(next);
    setEnabled(next);
    if (next) unlockGameAudio();
    onChange?.(next);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={enabled ? t.gamePolish.soundOn : t.gamePolish.soundOff}
      title={enabled ? t.gamePolish.soundOn : t.gamePolish.soundOff}
      className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold transition-all ${
        enabled
          ? 'border-primary/40 bg-primary/10 text-primary'
          : 'border-border bg-surface2 text-muted-foreground'
      }`}
    >
      {enabled ? '🔊' : '🔇'}
    </button>
  );
};
