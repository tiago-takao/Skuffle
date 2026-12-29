import { useEffect, useState } from 'react';
import { PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { useLanguage } from '../i18n';
import {
  dismissHomeInstallPrompt,
  isIosSafari,
  isStandaloneMode,
  shouldShowHomeInstallPrompt,
  subscribeInstallPrompt,
  triggerNativeInstall,
} from '../utils/pwa';

interface InstallPromptProps {
  variant?: 'banner' | 'settings';
}

export default function InstallPrompt({ variant = 'banner' }: InstallPromptProps) {
  const { t } = useLanguage();
  const [nativeAvailable, setNativeAvailable] = useState(false);
  const [standalone] = useState(() => isStandaloneMode());
  const [visible, setVisible] = useState(() =>
    variant === 'settings' ? !isStandaloneMode() : shouldShowHomeInstallPrompt()
  );
  const [showInstructions, setShowInstructions] = useState(false);

  useEffect(() => {
    return subscribeInstallPrompt(setNativeAvailable);
  }, []);

  if (variant === 'settings') {
    if (standalone) {
      return (
        <div className="bg-card border border-border rounded-2xl p-5 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-foreground">
              {t.pwa.settingsSectionTitle}
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              {t.pwa.installDesc}
            </p>
          </div>
          <span className="text-[0.7rem] font-extrabold px-2.5 py-1 rounded-full border border-hit/40 bg-hit/15 text-hit shrink-0">
            ✓ {t.pwa.alreadyInstalledBadge}
          </span>
        </div>
      );
    }
  } else if (!visible || standalone) {
    return null;
  }

  const ios = isIosSafari();

  const handleAction = async () => {
    if (nativeAvailable) {
      const outcome = await triggerNativeInstall();
      if (outcome === 'accepted' && variant === 'banner') {
        setVisible(false);
      }
      return;
    }
    setShowInstructions(true);
  };

  const handleDismiss = () => {
    dismissHomeInstallPrompt();
    setVisible(false);
  };

  return (
    <>
      <div
        className={
          variant === 'settings'
            ? 'bg-card border border-border rounded-2xl p-5 flex items-center justify-between gap-3 flex-wrap'
            : 'w-full bg-card border-[1.5px] border-primary/35 rounded-2xl p-3.5 sm:p-4 flex items-center justify-between gap-3'
        }
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-primary/15 border border-primary/35 text-primary flex items-center justify-center shrink-0">
            <Smartphone className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-extrabold text-foreground">
              {t.pwa.installTitle}
            </div>
            <p className="text-[0.7rem] sm:text-xs text-muted-foreground leading-snug mt-0.5">
              {t.pwa.installDesc}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleAction}
            className="px-3.5 py-2 rounded-xl bg-primary text-black font-extrabold text-xs hover:opacity-90 transition-all"
          >
            {nativeAvailable ? t.pwa.installButton : t.pwa.howToInstallButton}
          </button>
          {variant === 'banner' && (
            <button
              type="button"
              onClick={handleDismiss}
              aria-label={t.common.close}
              className="p-2 rounded-lg text-muted-foreground hover:text-foreground"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {showInstructions && (
        <div
          onClick={() => setShowInstructions(false)}
          className="fixed inset-0 z-[135] bg-black/80 backdrop-blur-[4px] flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[380px] bg-card border border-border rounded-2xl p-5 flex flex-col gap-3.5 animate-modal-in"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-extrabold text-foreground">
                {t.pwa.iosModalTitle}
              </h3>
              <button
                type="button"
                onClick={() => setShowInstructions(false)}
                className="p-1.5 rounded-lg border border-border text-muted-foreground hover:text-foreground"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {ios ? (
              <div className="flex flex-col gap-2.5 text-xs text-foreground">
                <div className="flex items-center gap-2.5 p-3 rounded-xl bg-surface2 border border-border">
                  <Share className="w-4 h-4 text-primary shrink-0" />
                  <span>{t.pwa.iosStep1}</span>
                </div>
                <div className="flex items-center gap-2.5 p-3 rounded-xl bg-surface2 border border-border">
                  <PlusSquare className="w-4 h-4 text-primary shrink-0" />
                  <span>{t.pwa.iosStep2}</span>
                </div>
                <div className="p-3 rounded-xl bg-surface2 border border-border">
                  <span>{t.pwa.iosStep3}</span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground leading-relaxed bg-surface2 border border-border rounded-xl p-3.5">
                {t.pwa.genericBrowserHint}
              </p>
            )}

            <button
              type="button"
              onClick={() => setShowInstructions(false)}
              className="w-full py-2.5 rounded-xl bg-primary text-black text-xs font-extrabold"
            >
              {t.common.close}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
