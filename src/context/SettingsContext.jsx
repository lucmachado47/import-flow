import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import i18n from '../i18n';
import { DEFAULT_SETTINGS } from '../lib/calculations';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';

const SettingsContext = createContext(null);

function normalizeSettingsRow(row) {
  if (!row) {
    return {
      ...DEFAULT_SETTINGS,
      id: null,
      user_id: null,
      updated_at: null,
    };
  }

  return {
    id: row.id ?? null,
    user_id: row.user_id ?? null,
    jpy_to_brl: Number(row.jpy_to_brl ?? DEFAULT_SETTINGS.jpy_to_brl),
    cny_to_brl: Number(row.cny_to_brl ?? DEFAULT_SETTINGS.cny_to_brl),
    usd_to_brl: Number(row.usd_to_brl ?? DEFAULT_SETTINGS.usd_to_brl),
    default_commission_brl: Number(
      row.default_commission_brl ?? DEFAULT_SETTINGS.default_commission_brl,
    ),
    default_delivery_fee_brl: Number(
      row.default_delivery_fee_brl ?? DEFAULT_SETTINGS.default_delivery_fee_brl,
    ),
    created_at: row.created_at ?? null,
    updated_at: row.updated_at ?? null,
  };
}

export function validateSettingsValues(values, t = null) {
  const msg = (key, fallback) => (typeof t === 'function' ? t(key) : fallback);
  const errors = {};

  const toStrictNum = (v) => (v === '' || v === null || v === undefined ? Number.NaN : Number(v));
  const jpy = toStrictNum(values?.jpy_to_brl);
  const cny = toStrictNum(values?.cny_to_brl);
  const usd = toStrictNum(values?.usd_to_brl);
  const commission = toStrictNum(values?.default_commission_brl);
  const deliveryFee = toStrictNum(values?.default_delivery_fee_brl);

  if (!Number.isFinite(jpy) || jpy <= 0) {
    errors.jpy_to_brl = msg('validation.settings.jpyPositive', 'JPY → BRL rate must be greater than 0.');
  }
  if (!Number.isFinite(cny) || cny <= 0) {
    errors.cny_to_brl = msg('validation.settings.cnyPositive', 'CNY → BRL rate must be greater than 0.');
  }
  if (!Number.isFinite(usd) || usd <= 0) {
    errors.usd_to_brl = msg('validation.settings.usdPositive', 'USD → BRL rate must be greater than 0.');
  }
  if (!Number.isFinite(commission) || commission < 0) {
    errors.default_commission_brl = msg(
      'validation.settings.commissionNonNegative',
      'Default exporter commission must be 0 or greater.',
    );
  }
  if (!Number.isFinite(deliveryFee) || deliveryFee < 0) {
    errors.default_delivery_fee_brl = msg(
      'validation.settings.deliveryFeeNonNegative',
      'Default courier delivery fee must be 0 or greater.',
    );
  }

  return {
    errors,
    isValid: Object.keys(errors).length === 0,
    parsed: {
      jpy_to_brl: jpy,
      cny_to_brl: cny,
      usd_to_brl: usd,
      default_commission_brl: commission,
      default_delivery_fee_brl: deliveryFee,
    },
  };
}

export function SettingsProvider({ children }) {
  const { user, loading: authLoading } = useAuth();
  const [settings, setSettings] = useState(() => normalizeSettingsRow(null));
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const loadSettings = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase || !user?.id) {
      setSettings(normalizeSettingsRow(null));
      setLoading(false);
      setError(null);
      return null;
    }

    setLoading(true);
    setError(null);

    try {
      const { data: existing, error: fetchError } = await supabase
        .from('settings')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle();

      if (fetchError) {
        throw fetchError;
      }

      if (existing) {
        const normalized = normalizeSettingsRow(existing);
        setSettings(normalized);
        return normalized;
      }

      const { data: created, error: upsertError } = await supabase
        .from('settings')
        .upsert(
          {
            user_id: user.id,
            jpy_to_brl: DEFAULT_SETTINGS.jpy_to_brl,
            cny_to_brl: DEFAULT_SETTINGS.cny_to_brl,
            usd_to_brl: DEFAULT_SETTINGS.usd_to_brl,
            default_commission_brl: DEFAULT_SETTINGS.default_commission_brl,
            default_delivery_fee_brl: DEFAULT_SETTINGS.default_delivery_fee_brl,
          },
          { onConflict: 'user_id' },
        )
        .select()
        .single();

      if (upsertError) {
        throw upsertError;
      }

      const normalized = normalizeSettingsRow(created);
      setSettings(normalized);
      return normalized;
    } catch (err) {
      setError(err?.message || i18n.t('settings.loadError'));
      setSettings(normalizeSettingsRow(null));
      return null;
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    if (authLoading) return;
    loadSettings();
  }, [authLoading, loadSettings]);

  const updateSettings = useCallback(
    async (values) => {
      const t = i18n.t.bind(i18n);
      if (!isSupabaseConfigured || !supabase || !user?.id) {
        return { data: null, error: new Error(t('settings.mustSignIn')) };
      }

      const { errors, isValid, parsed } = validateSettingsValues(values, t);
      if (!isValid) {
        const firstError = Object.values(errors)[0] || t('settings.invalidValues');
        return { data: null, error: new Error(firstError), validationErrors: errors };
      }

      setSaving(true);
      setError(null);

      try {
        const { data, error: upsertError } = await supabase
          .from('settings')
          .upsert(
            {
              user_id: user.id,
              ...parsed,
            },
            { onConflict: 'user_id' },
          )
          .select()
          .single();

        if (upsertError) {
          throw upsertError;
        }

        const normalized = normalizeSettingsRow(data);
        setSettings(normalized);
        return { data: normalized, error: null };
      } catch (err) {
        const message = err?.message || t('settings.saveError');
        setError(message);
        return { data: null, error: new Error(message) };
      } finally {
        setSaving(false);
      }
    },
    [user?.id],
  );

  const value = useMemo(
    () => ({
      settings,
      loading,
      saving,
      error,
      refreshSettings: loadSettings,
      updateSettings,
    }),
    [settings, loading, saving, error, loadSettings, updateSettings],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error('useSettings must be used within a SettingsProvider.');
  }
  return context;
}