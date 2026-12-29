import React from 'react';
import { useLanguage, type Language } from '../i18n';

export const SettingsScreen: React.FC<{
  onBack: () => void;
  onOpenDonate?: () => void;
}> = ({ onBack, onOpenDonate }) => {
  const { lang, setLang, t } = useLanguage();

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
