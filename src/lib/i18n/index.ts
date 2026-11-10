import { useMemo, useEffect } from 'react';
import { useAppSettings } from '../theme';
import { fr } from './locales/fr';
import { en } from './locales/en';
import type { AppLanguage, ResolvedLanguage, TranslationSchema } from './types';

export * from './types';
export { fr } from './locales/fr';
export { en } from './locales/en';

/**
 * Détermine la langue effective ('fr' ou 'en') en résolvant l'option 'system'
 * via la langue déclarée par le navigateur de l'utilisateur.
 */
export function getResolvedLanguage(lang?: AppLanguage): ResolvedLanguage {
  if (!lang || lang === 'system') {
    if (typeof window !== 'undefined' && window.navigator) {
      const navLang = (window.navigator.language || 'fr').toLowerCase();
      if (navLang.startsWith('en')) {
        return 'en';
      }
    }
    return 'fr';
  }
  return lang;
}

/**
 * Récupère le dictionnaire de traduction correspondant à la langue demandée
 */
export function getTranslations(lang?: AppLanguage): TranslationSchema {
  const resolved = getResolvedLanguage(lang);
  return resolved === 'en' ? en : fr;
}

/**
 * Hook React principal d'internationalisation
 * Réactif aux changements de paramètres et synchronisé avec le stockage local
 */
export function useTranslation() {
  const { settings, updateSettings } = useAppSettings();

  const language = settings.language || 'system';
  const resolvedLanguage = useMemo(() => getResolvedLanguage(language), [language]);
  const t = useMemo(() => (resolvedLanguage === 'en' ? en : fr), [resolvedLanguage]);

  // Synchronise l'attribut lang sur la balise <html> du DOM
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = resolvedLanguage;
    }
  }, [resolvedLanguage]);

  const setLanguage = (newLang: AppLanguage) => {
    updateSettings({ language: newLang });
  };

  /**
   * Helper de formatage de date selon la langue active
   */
  const formatDate = (date: Date | string | number, options?: Intl.DateTimeFormatOptions): string => {
    try {
      const d = typeof date === 'string' || typeof date === 'number' ? new Date(date) : date;
      return new Intl.DateTimeFormat(resolvedLanguage === 'en' ? 'en-US' : 'fr-FR', options).format(d);
    } catch {
      return String(date);
    }
  };

  /**
   * Helper de formatage de nombre selon la langue active
   */
  const formatNumber = (num: number, options?: Intl.NumberFormatOptions): string => {
    try {
      return new Intl.NumberFormat(resolvedLanguage === 'en' ? 'en-US' : 'fr-FR', options).format(num);
    } catch {
      return String(num);
    }
  };

  return {
    t,
    language,
    resolvedLanguage,
    setLanguage,
    formatDate,
    formatNumber,
  };
}
