import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { TrickFamily, TrickItem, TrickLevel } from '../data/tricks';
import { pt } from './pt';
import { en } from './en';
import type { Language, TranslationDict } from './types';

export type { Language, TranslationDict };

const LANGUAGE_STORAGE_KEY = 'skuffle_language';

function detectInitialLanguage(): Language {
  try {
    const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (saved === 'pt' || saved === 'en') return saved;
  } catch {
    // Ignore storage read errors
  }

  try {
    const navLangs =
      typeof navigator !== 'undefined'
        ? [...(navigator.languages || []), navigator.language].filter(Boolean)
        : [];
    const first = navLangs[0]?.toLowerCase() || '';
    if (first.startsWith('pt')) return 'pt';
    return 'en';
  } catch {
    return 'pt';
  }
}

interface LanguageContextValue {
  lang: Language;
  setLang: (next: Language) => void;
  t: TranslationDict;
  locale: string;
  formatNumber: (n: number) => string;
  formatDateTime: (iso: string) => string;
  getLevelName: (level: TrickLevel) => string;
  getFamilyLabel: (family: TrickFamily) => string;
  getTrickDescription: (trick: TrickItem) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Language>(detectInitialLanguage);

  useEffect(() => {
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
    } catch {
      // Ignore storage write errors
    }
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang === 'pt' ? 'pt-BR' : 'en';
    }
  }, [lang]);

  const setLang = useCallback((next: Language) => {
    setLangState(next);
  }, []);

  const value = useMemo<LanguageContextValue>(() => {
    const t = lang === 'pt' ? pt : en;
    const locale = lang === 'pt' ? 'pt-BR' : 'en-US';

    return {
      lang,
      setLang,
      t,
      locale,
      formatNumber: (n: number) => n.toLocaleString(locale),
      formatDateTime: (iso: string) => {
        try {
          return new Date(iso).toLocaleString(locale, {
            day: '2-digit',
            month: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
          });
        } catch {
          return iso;
        }
      },
      getLevelName: (level: TrickLevel) => t.levels[level],
      getFamilyLabel: (family: TrickFamily) => t.families[family],
      getTrickDescription: (trick: TrickItem) => {
        if (lang === 'en') {
          return trick.description_en?.trim() ? trick.description_en : trick.description;
        }
        return trick.description;
      },
    };
  }, [lang, setLang]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}
