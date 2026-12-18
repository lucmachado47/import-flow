import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { setActiveIntlLocale } from '../lib/format.js';
import en from '../locales/en.json';
import ptBR from '../locales/pt-BR.json';

export const LANGUAGE_STORAGE_KEY = 'import-flow:lang';
export const SUPPORTED_LANGUAGES = Object.freeze(['en', 'pt-BR']);
export const DEFAULT_LANGUAGE = 'en';

export function normalizeLanguage(raw) {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().toLowerCase();
  if (!cleaned) return null;
  if (cleaned === 'pt' || cleaned.startsWith('pt-') || cleaned.startsWith('pt_')) {
    return 'pt-BR';
  }
  if (cleaned === 'en' || cleaned.startsWith('en-') || cleaned.startsWith('en_')) {
    return 'en';
  }
  return null;
}

function getSafeLocalStorage(overrideStorage) {
  if (overrideStorage !== undefined) return overrideStorage;
  try {
    return typeof globalThis !== 'undefined' && globalThis.localStorage
      ? globalThis.localStorage
      : null;
  } catch {
    return null;
  }
}

function getSafeNavigatorLanguage(overrideNavigatorLanguage) {
  if (overrideNavigatorLanguage !== undefined) return overrideNavigatorLanguage;
  try {
    return typeof globalThis !== 'undefined' && globalThis.navigator
      ? globalThis.navigator.language
      : null;
  } catch {
    return null;
  }
}

function getSafeDocument(overrideDoc) {
  if (overrideDoc !== undefined) return overrideDoc;
  try {
    return typeof globalThis !== 'undefined' && globalThis.document
      ? globalThis.document
      : null;
  } catch {
    return null;
  }
}

/**
 * Resolves initial interface language:
 * 1. Saved valid preference in localStorage ('en' or 'pt-BR')
 * 2. Browser navigator.language starting with 'pt' (case-insensitive) -> 'pt-BR'
 * 3. Fallback -> 'en'
 */
export function resolveInitialLanguage({ storage, navigatorLanguage } = {}) {
  const safeStorage = getSafeLocalStorage(storage);
  if (safeStorage && typeof safeStorage.getItem === 'function') {
    try {
      const saved = safeStorage.getItem(LANGUAGE_STORAGE_KEY);
      if (saved && SUPPORTED_LANGUAGES.includes(saved)) {
        return saved;
      }
    } catch {
      // Ignore storage access errors in restricted environments
    }
  }

  const navLang = getSafeNavigatorLanguage(navigatorLanguage);
  if (typeof navLang === 'string' && navLang.trim().toLowerCase().startsWith('pt')) {
    return 'pt-BR';
  }

  return DEFAULT_LANGUAGE;
}

export function syncDocumentLanguage(language, overrideDoc) {
  const safeDoc = getSafeDocument(overrideDoc);
  const resolved = normalizeLanguage(language) || DEFAULT_LANGUAGE;
  if (safeDoc?.documentElement) {
    try {
      safeDoc.documentElement.lang = resolved;
    } catch {
      // Ignore read-only DOM errors
    }
  }
  return resolved;
}

export function persistLanguagePreference(language, { storage, doc } = {}) {
  const resolved = normalizeLanguage(language) || DEFAULT_LANGUAGE;
  const safeStorage = getSafeLocalStorage(storage);
  if (safeStorage && typeof safeStorage.setItem === 'function') {
    try {
      safeStorage.setItem(LANGUAGE_STORAGE_KEY, resolved);
    } catch {
      // Ignore storage quota or privacy-mode errors
    }
  }
  syncDocumentLanguage(resolved, doc);
  setActiveIntlLocale(resolved);
  return resolved;
}

export async function setAppLanguage(language, { storage, doc } = {}) {
  const resolved = persistLanguagePreference(language, { storage, doc });
  if (i18n.language !== resolved) {
    await i18n.changeLanguage(resolved);
  }
  return resolved;
}

const initialLanguage = resolveInitialLanguage();
syncDocumentLanguage(initialLanguage);
setActiveIntlLocale(initialLanguage);

if (!i18n.isInitialized) {
  i18n.use(initReactI18next).init({
    resources: {
      en: { translation: en },
      'pt-BR': { translation: ptBR },
    },
    lng: initialLanguage,
    fallbackLng: DEFAULT_LANGUAGE,
    supportedLngs: [...SUPPORTED_LANGUAGES],
    interpolation: {
      escapeValue: false,
    },
  });

  i18n.on('languageChanged', (lng) => {
    const resolved = normalizeLanguage(lng) || DEFAULT_LANGUAGE;
    syncDocumentLanguage(resolved);
    setActiveIntlLocale(resolved);
  });
}

export default i18n;