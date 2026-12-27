import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Globe, CheckCircle2 } from 'lucide-react';
import { api } from '../../services/api';
import { DEFAULT_LOCALIZATION } from '../../services/admin-types';
import type { Business, CurrencyDisplayOption, DateFormatOption, FirstDayOfWeekOption, LocalizationSettings, NumberFormatOption, TimeFormatOption } from '../../services/admin-types';
import { Button, Card, Field, TextInput } from '../../components/setup/ui';
import { messageOf } from '../../components/setup/useAsyncList';
import { formatCurrency, formatDate, formatNumber, formatTime } from '../../services/time';

const LOCALES = [
  { value: 'en-US', label: 'English (United States)' },
  { value: 'en-GB', label: 'English (United Kingdom)' },
  { value: 'en-PK', label: 'English (Pakistan)' },
  { value: 'ar-SA', label: 'Arabic (Saudi Arabia)' },
  { value: 'ar-AE', label: 'Arabic (UAE)' },
  { value: 'es-ES', label: 'Spanish (Spain)' },
  { value: 'fr-FR', label: 'French (France)' },
  { value: 'de-DE', label: 'German (Germany)' },
  { value: 'ur-PK', label: 'Urdu (Pakistan)' },
];

const CURRENCIES = [
  { value: 'USD', label: 'USD — US Dollar ($)' },
  { value: 'EUR', label: 'EUR — Euro (€)' },
  { value: 'GBP', label: 'GBP — British Pound (£)' },
  { value: 'PKR', label: 'PKR — Pakistani Rupee' },
  { value: 'SAR', label: 'SAR — Saudi Riyal' },
  { value: 'AED', label: 'AED — UAE Dirham' },
  { value: 'CAD', label: 'CAD — Canadian Dollar' },
  { value: 'AUD', label: 'AUD — Australian Dollar' },
];

const WEEK_LABELS: Record<FirstDayOfWeekOption, string[]> = {
  monday: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  sunday: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  saturday: ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
};

const selectClass =
  'w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/60';

const PHONE_CODE_RE = /^\+[1-9]\d{0,3}$/;

/**
 * Setup > Business > Regional.
 * Two-column layout (Rule R10): compact dropdown form on the left, Live Preview card on the right.
 */
export const RegionalSection: React.FC = () => {
  const [business, setBusiness] = useState<Business | null>(null);
  const [loc, setLoc] = useState<LocalizationSettings>(DEFAULT_LOCALIZATION);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const b = await api.admin.getBusiness();
      setBusiness(b);
      setLoc(b.localization ?? DEFAULT_LOCALIZATION);
    } catch (err: unknown) {
      setLoadError(messageOf(err, 'Could not load the regional settings.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const phoneCodeProblem = useMemo(() => {
    const trimmed = loc.phoneCountryCode.trim();
    if (!PHONE_CODE_RE.test(trimmed)) return 'Use a calling code like +1, +44, +92, or +966.';
    return '';
  }, [loc.phoneCountryCode]);

  const update = (patch: Partial<LocalizationSettings>) => {
    setSaved(false);
    setLoc((prev) => ({ ...prev, ...patch }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!business || phoneCodeProblem) return;
    setSaving(true);
    setError('');
    setSaved(false);
    try {
      const updated = await api.admin.saveBusiness({
        name: business.name,
        phone: business.phone ?? '',
        email: business.email ?? '',
        address: business.address ?? '',
        city: business.city ?? '',
        state: business.state ?? '',
        country: business.country ?? '',
        zip: business.zip ?? '',
        latitude: business.latitude,
        longitude: business.longitude,
        timeZone: business.timeZone,
        businessHours: business.businessHours,
        localization: { ...loc, phoneCountryCode: loc.phoneCountryCode.trim() },
      });
      setBusiness(updated);
      setLoc(updated.localization ?? loc);
      setSaved(true);
    } catch (err: unknown) {
      setError(messageOf(err, 'Could not save the regional settings.'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p role="status" className="py-12 text-center text-sm text-slate-400">Loading…</p>;
  if (loadError || !business) {
    return (
      <div role="alert" className="bg-rose-500/10 border border-rose-500/20 text-rose-300 rounded-xl p-6 space-y-3">
        <p className="font-semibold">Could not load the regional settings.</p>
        <p className="text-sm">{loadError}</p>
        <Button kind="secondary" onClick={load}>Try again</Button>
      </div>
    );
  }

  const sampleIso = '2026-12-28T15:30:00.000Z';

  return (
    <form onSubmit={handleSave} noValidate className="grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-5 items-start">
      {/* Left: Settings form */}
      <Card>
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Field label="Language / Locale">
              {(id) => (
                <select id={id} value={loc.locale} onChange={(e) => update({ locale: e.target.value })} className={selectClass}>
                  {LOCALES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              )}
            </Field>

            <Field label="Date format">
              {(id) => (
                <select id={id} value={loc.dateFormat} onChange={(e) => update({ dateFormat: e.target.value as DateFormatOption })} className={selectClass}>
                  <option value="MMM D, YYYY">Dec 28, 2026</option>
                  <option value="MM/DD/YYYY">12/28/2026 (MM/DD/YYYY)</option>
                  <option value="DD/MM/YYYY">28/12/2026 (DD/MM/YYYY)</option>
                  <option value="YYYY-MM-DD">2026-12-28 (ISO)</option>
                </select>
              )}
            </Field>

            <Field label="Time format">
              {(id) => (
                <select id={id} value={loc.timeFormat} onChange={(e) => update({ timeFormat: e.target.value as TimeFormatOption })} className={selectClass}>
                  <option value="12h">12-hour (10:30 AM)</option>
                  <option value="24h">24-hour (10:30 / 22:30)</option>
                </select>
              )}
            </Field>

            <Field label="First day of week">
              {(id) => (
                <select id={id} value={loc.firstDayOfWeek} onChange={(e) => update({ firstDayOfWeek: e.target.value as FirstDayOfWeekOption })} className={selectClass}>
                  <option value="monday">Monday</option>
                  <option value="sunday">Sunday</option>
                  <option value="saturday">Saturday</option>
                </select>
              )}
            </Field>

            <Field label="Currency">
              {(id) => (
                <select id={id} value={loc.currency} onChange={(e) => update({ currency: e.target.value })} className={selectClass}>
                  {CURRENCIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                </select>
              )}
            </Field>

            <Field label="Currency display">
              {(id) => (
                <select id={id} value={loc.currencyDisplay} onChange={(e) => update({ currencyDisplay: e.target.value as CurrencyDisplayOption })} className={selectClass}>
                  <option value="symbol">Symbol ($150.00)</option>
                  <option value="code">Code (USD 150.00)</option>
                </select>
              )}
            </Field>

            <Field label="Number format">
              {(id) => (
                <select id={id} value={loc.numberFormat} onChange={(e) => update({ numberFormat: e.target.value as NumberFormatOption })} className={selectClass}>
                  <option value="dot">1,234.56</option>
                  <option value="comma">1.234,56</option>
                </select>
              )}
            </Field>

            <Field label="Default phone code" error={phoneCodeProblem}>
              {(id) => (
                <TextInput
                  id={id}
                  value={loc.phoneCountryCode}
                  onChange={(e) => update({ phoneCountryCode: e.target.value })}
                  aria-invalid={Boolean(phoneCodeProblem)}
                  placeholder="+1"
                />
              )}
            </Field>
          </div>

          {error && (
            <p role="alert" className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-800">
            <div className="text-xs">
              {saved ? (
                <span className="inline-flex items-center gap-1.5 text-emerald-400 font-semibold">
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" /> Regional settings saved.
                </span>
              ) : phoneCodeProblem ? (
                <span className="text-rose-300">{phoneCodeProblem}</span>
              ) : (
                <span className="text-slate-400">Time zone ({business.timeZone}) is set under Opening hours.</span>
              )}
            </div>
            <Button type="submit" disabled={saving || Boolean(phoneCodeProblem)}>
              {saving ? 'Saving…' : 'Save changes'}
            </Button>
          </div>
        </div>
      </Card>

      {/* Right: Live preview */}
      <Card>
        <div className="space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
            <Globe className="w-4 h-4 text-sky-400" aria-hidden="true" />
            <h3 className="text-sm font-bold text-slate-100">Live preview</h3>
          </div>

          <dl className="space-y-2.5 text-sm">
            <div className="flex justify-between gap-3 border-b border-slate-800 pb-2">
              <dt className="text-slate-400">Date</dt>
              <dd className="font-mono font-semibold text-slate-100 tabular-nums">{formatDate(sampleIso, business.timeZone, loc)}</dd>
            </div>
            <div className="flex justify-between gap-3 border-b border-slate-800 pb-2">
              <dt className="text-slate-400">Time</dt>
              <dd className="font-mono font-semibold text-sky-400 tabular-nums">{formatTime(sampleIso, business.timeZone, loc)}</dd>
            </div>
            <div className="flex justify-between gap-3 border-b border-slate-800 pb-2">
              <dt className="text-slate-400">Currency</dt>
              <dd className="font-mono font-semibold text-slate-100 tabular-nums">{formatCurrency(150.5, loc)}</dd>
            </div>
            <div className="flex justify-between gap-3 border-b border-slate-800 pb-2">
              <dt className="text-slate-400">Number</dt>
              <dd className="font-mono font-semibold text-slate-100 tabular-nums">{formatNumber(12345.67, loc)}</dd>
            </div>
            <div className="flex justify-between gap-3 border-b border-slate-800 pb-2">
              <dt className="text-slate-400">Phone prefix</dt>
              <dd className="font-mono font-semibold text-slate-100">{loc.phoneCountryCode || '—'}</dd>
            </div>
          </dl>

          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Calendar week order</p>
            <div className="grid grid-cols-7 gap-1 text-center">
              {WEEK_LABELS[loc.firstDayOfWeek].map((day, idx) => (
                <span
                  key={day}
                  className={`py-1 rounded-md text-xs font-semibold ${
                    idx === 0 ? 'bg-sky-500/15 text-sky-300 border border-sky-500/30' : 'bg-slate-950 text-slate-300 border border-slate-800'
                  }`}
                >
                  {day}
                </span>
              ))}
            </div>
          </div>
        </div>
      </Card>
    </form>
  );
};
