import { useTranslation } from 'react-i18next';
import { normalizeLanguage, setAppLanguage } from '../i18n';

const OPTIONS = [
  { code: 'pt-BR', labelKey: 'language.ptLabel', titleKey: 'language.ptTitle' },
  { code: 'en', labelKey: 'language.enLabel', titleKey: 'language.enTitle' },
];

export default function LanguageSwitcher({ className = '' }) {
  const { t, i18n } = useTranslation();
  const activeLanguage = normalizeLanguage(i18n.resolvedLanguage || i18n.language) || 'en';

  return (
    <div
      role="group"
      aria-label={t('language.switcherAriaLabel')}
      className={`inline-flex items-center rounded-lg border border-slate-200 bg-slate-100/90 p-0.5 text-[11px] font-semibold shadow-2xs ${className}`}
    >
      {OPTIONS.map((option) => {
        const active = activeLanguage === option.code;
        return (
          <button
            key={option.code}
            type="button"
            onClick={() => setAppLanguage(option.code)}
            aria-pressed={active}
            title={t(option.titleKey)}
            className={[
              'rounded-md px-2 py-1 leading-none transition focus:outline-none focus:ring-2 focus:ring-slate-900/20',
              active
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900',
            ].join(' ')}
          >
            {t(option.labelKey)}
          </button>
        );
      })}
    </div>
  );
}