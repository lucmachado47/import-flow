import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Copy, ExternalLink } from 'lucide-react';
import { CORREIOS_TRACKING_URL } from '../lib/saleHelpers';

async function copyTextToClipboard(text) {
  if (navigator?.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }

  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand('copy');
  document.body.removeChild(textarea);
}

export default function TrackingActions({ trackingCode, compact = false }) {
  const { t } = useTranslation();
  const code = String(trackingCode || '').trim();
  const [copied, setCopied] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  if (!code) {
    return <span className="text-xs text-slate-400">—</span>;
  }

  async function handleCopy() {
    try {
      await copyTextToClipboard(code);
      setCopied(true);
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className={`flex flex-col ${compact ? 'gap-1' : 'gap-1.5'}`}>
      <span
        className="font-mono text-xs font-medium text-slate-800 tracking-tight truncate max-w-[160px]"
        title={code}
      >
        {code}
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={handleCopy}
          aria-label={t('tracking.copyAria', { code })}
          title={t('tracking.copyTitle')}
          className={[
            'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium transition',
            copied
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900',
          ].join(' ')}
        >
          {copied ? (
            <>
              <Check className="h-3 w-3" aria-hidden="true" />
              {t('tracking.copied')}
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" aria-hidden="true" />
              {t('tracking.copy')}
            </>
          )}
        </button>

        <a
          href={CORREIOS_TRACKING_URL}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t('tracking.correiosAria', { code })}
          title={t('tracking.correiosTitle')}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-indigo-700 transition hover:border-indigo-200 hover:bg-indigo-50"
        >
          {t('tracking.correios')}
          <ExternalLink className="h-3 w-3" aria-hidden="true" />
        </a>
      </div>
    </div>
  );
}