import { useState, useEffect } from 'react';
import { useLanguage } from '../i18n';

export default function InstallPrompt() {
  const { t } = useLanguage();
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [show, setShow] = useState(false);

  useEffect(() => {
    const handler = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setShow(true);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setShow(false);
    }
    setDeferredPrompt(null);
  };

  if (!show) return null;

  return (
    <div className="bg-primary/10 border border-primary/30 p-3 mx-4 mt-4 rounded-xl flex items-center justify-between text-sm">
      <span className="text-foreground font-medium">{t.home.installPromptText}</span>
      <button onClick={handleInstall} className="px-3 py-1.5 bg-primary text-primary-foreground font-bold rounded-lg text-xs">
        {t.home.installPromptButton}
      </button>
    </div>
  );
}
