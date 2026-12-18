import { describe, expect, it } from 'vitest';
import i18n, {
  LANGUAGE_STORAGE_KEY,
  normalizeLanguage,
  persistLanguagePreference,
  resolveInitialLanguage,
  setAppLanguage,
} from './index.js';
import { formatDate, getActiveIntlLocale, setActiveIntlLocale } from '../lib/format.js';
import en from '../locales/en.json';
import ptBR from '../locales/pt-BR.json';

function collectLeafKeys(obj, prefix = '') {
  const keys = [];
  for (const [key, value] of Object.entries(obj || {})) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      keys.push(...collectLeafKeys(value, fullKey));
    } else {
      keys.push(fullKey);
    }
  }
  return keys.sort();
}

function createMemoryStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
    removeItem(key) {
      store.delete(key);
    },
  };
}

describe('i18n language detection, persistence, and switcher', () => {
  it('prefers saved valid localStorage preference over navigator.language', () => {
    const storageEn = createMemoryStorage({ [LANGUAGE_STORAGE_KEY]: 'en' });
    expect(resolveInitialLanguage({ storage: storageEn, navigatorLanguage: 'pt-BR' })).toBe('en');

    const storagePt = createMemoryStorage({ [LANGUAGE_STORAGE_KEY]: 'pt-BR' });
    expect(resolveInitialLanguage({ storage: storagePt, navigatorLanguage: 'en-US' })).toBe('pt-BR');
  });

  it('detects Portuguese navigator.language (pt, pt-BR, pt-PT) when no valid saved preference exists', () => {
    const emptyStorage = createMemoryStorage();
    expect(resolveInitialLanguage({ storage: emptyStorage, navigatorLanguage: 'pt-BR' })).toBe('pt-BR');
    expect(resolveInitialLanguage({ storage: emptyStorage, navigatorLanguage: 'pt' })).toBe('pt-BR');
    expect(resolveInitialLanguage({ storage: emptyStorage, navigatorLanguage: 'PT-PT' })).toBe('pt-BR');

    // Invalid saved value falls through to navigator.language
    const badStorage = createMemoryStorage({ [LANGUAGE_STORAGE_KEY]: 'fr-FR' });
    expect(resolveInitialLanguage({ storage: badStorage, navigatorLanguage: 'pt-BR' })).toBe('pt-BR');
  });

  it('falls back to English for non-Portuguese or missing navigator.language', () => {
    const emptyStorage = createMemoryStorage();
    expect(resolveInitialLanguage({ storage: emptyStorage, navigatorLanguage: 'en-US' })).toBe('en');
    expect(resolveInitialLanguage({ storage: emptyStorage, navigatorLanguage: 'es-ES' })).toBe('en');
    expect(resolveInitialLanguage({ storage: emptyStorage, navigatorLanguage: '' })).toBe('en');
    expect(resolveInitialLanguage({ storage: null, navigatorLanguage: null })).toBe('en');
  });

  it('persists manual language toggle to localStorage and syncs documentElement.lang', async () => {
    const storage = createMemoryStorage();
    const fakeDoc = { documentElement: { lang: '' } };

    const persisted = persistLanguagePreference('pt-BR', { storage, doc: fakeDoc });
    expect(persisted).toBe('pt-BR');
    expect(storage.getItem(LANGUAGE_STORAGE_KEY)).toBe('pt-BR');
    expect(fakeDoc.documentElement.lang).toBe('pt-BR');
    expect(getActiveIntlLocale()).toBe('pt-BR');

    await setAppLanguage('en', { storage, doc: fakeDoc });
    expect(storage.getItem(LANGUAGE_STORAGE_KEY)).toBe('en');
    expect(fakeDoc.documentElement.lang).toBe('en');
    expect(i18n.language).toBe('en');
    expect(getActiveIntlLocale()).toBe('en-US');

    expect(normalizeLanguage('pt-BR')).toBe('pt-BR');
    expect(normalizeLanguage('en-GB')).toBe('en');
    expect(normalizeLanguage('de-DE')).toBeNull();
  });

  it('formats dates cleanly according to active locale and explicit overrides', () => {
    setActiveIntlLocale('en');
    const enDate = formatDate('2026-03-15');
    expect(enDate).toContain('2026');

    setActiveIntlLocale('pt-BR');
    const ptDate = formatDate('2026-03-15');
    expect(ptDate).toContain('2026');
    expect(ptDate.toLowerCase()).toContain('mar');

    // Reset back to default English locale for downstream tests
    setActiveIntlLocale('en');
  });
});

describe('locale dictionary parity (en.json <-> pt-BR.json)', () => {
  it('maintains 100% key parity with non-empty string values across both locales', () => {
    const enKeys = collectLeafKeys(en);
    const ptKeys = collectLeafKeys(ptBR);

    expect(ptKeys).toEqual(enKeys);
    expect(enKeys.length).toBeGreaterThan(100);

    for (const key of enKeys) {
      const enVal = key.split('.').reduce((acc, part) => acc?.[part], en);
      const ptVal = key.split('.').reduce((acc, part) => acc?.[part], ptBR);
      expect(typeof enVal, `en key ${key}`).toBe('string');
      expect(typeof ptVal, `pt-BR key ${key}`).toBe('string');
      expect(enVal.trim().length, `en key ${key} non-empty`).toBeGreaterThan(0);
      expect(ptVal.trim().length, `pt-BR key ${key} non-empty`).toBeGreaterThan(0);
    }
  });

  it('uses natural Brazilian Portuguese domain terminology in pt-BR.json', () => {
    expect(ptBR.common.noCourier).toBe('Sem motoboy');
    expect(ptBR.products.columns.unitBaseCost).toBe('Custo Unitário Base');
    expect(ptBR.dashboard.kpis.netProfit).toBe('Lucro Líquido');
    expect(ptBR.saleModal.trackingLabel).toBe('Código de Rastreio');
    expect(ptBR.deliveries.title).toContain('Motoboy');
  });
});