// ── Showing times in the business's time zone ───────────────────────────────
//
// Appointment times are stored and sent in UTC. A person must see them in the business's own time
// zone, not in whatever zone their browser happens to use (UXD-003). The zone comes from the server
// (`timeZone` in the tenant vocabulary and branding answers).
// ────────────────────────────────────────────────────────────────────────────

import { DEFAULT_LOCALIZATION } from './admin-types';
import type { LocalizationSettings } from './admin-types';

/** The browser's own zone. Only a stand-in until the server's zone has been loaded. */
export function browserTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/** Formats a date part according to the tenant's dateFormat preference. */
export function formatDate(iso: string, timeZone: string, loc: LocalizationSettings = DEFAULT_LOCALIZATION): string {
  const date = new Date(iso);
  if (loc.dateFormat === 'MMM D, YYYY') {
    return date.toLocaleDateString(loc.locale, { month: 'short', day: 'numeric', year: 'numeric', timeZone });
  }
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const y = parts.find((p) => p.type === 'year')?.value ?? '';
  const m = parts.find((p) => p.type === 'month')?.value ?? '';
  const d = parts.find((p) => p.type === 'day')?.value ?? '';
  if (loc.dateFormat === 'MM/DD/YYYY') return `${m}/${d}/${y}`;
  if (loc.dateFormat === 'DD/MM/YYYY') return `${d}/${m}/${y}`;
  return `${y}-${m}-${d}`;
}

/** "9:30 AM" or "09:30" depending on timeFormat. */
export function formatTime(iso: string, timeZone: string, loc: LocalizationSettings = DEFAULT_LOCALIZATION): string {
  const is24h = loc.timeFormat === '24h';
  return new Date(iso).toLocaleTimeString(loc.locale, {
    hour: is24h ? '2-digit' : 'numeric',
    minute: '2-digit',
    hour12: !is24h,
    timeZone,
  });
}

/** Formatted date + time respecting the tenant's locale, dateFormat, and timeFormat. */
export function formatDateTime(iso: string, timeZone: string, loc: LocalizationSettings = DEFAULT_LOCALIZATION): string {
  return `${formatDate(iso, timeZone, loc)}, ${formatTime(iso, timeZone, loc)}`;
}

/** Formats a currency amount using the tenant's currency, display style, and number format. */
export function formatCurrency(amount: number, loc: LocalizationSettings = DEFAULT_LOCALIZATION): string {
  const numLocale = loc.numberFormat === 'comma' ? 'de-DE' : loc.locale;
  return new Intl.NumberFormat(numLocale, {
    style: 'currency',
    currency: loc.currency,
    currencyDisplay: loc.currencyDisplay === 'code' ? 'code' : 'symbol',
  }).format(amount);
}

/** Formats a plain number using the tenant's decimal/thousands convention. */
export function formatNumber(value: number, loc: LocalizationSettings = DEFAULT_LOCALIZATION): string {
  const numLocale = loc.numberFormat === 'comma' ? 'de-DE' : loc.locale;
  return new Intl.NumberFormat(numLocale, { maximumFractionDigits: 2 }).format(value);
}

/** Weekday start index: 0 = Sunday, 1 = Monday, 6 = Saturday. */
export function weekStartIndex(loc: LocalizationSettings = DEFAULT_LOCALIZATION): number {
  if (loc.firstDayOfWeek === 'sunday') return 0;
  if (loc.firstDayOfWeek === 'saturday') return 6;
  return 1;
}

/** The calendar date of an instant in a zone, as YYYY-MM-DD. */
export function dateKey(iso: string | Date, timeZone: string): string {
  const date = typeof iso === 'string' ? new Date(iso) : iso;
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

/** Today's date in a zone, as YYYY-MM-DD. */
export function todayKey(timeZone: string, now: Date = new Date()): string {
  return dateKey(now, timeZone);
}

/** The hour of the day (0-23) of an instant in a zone. */
export function hourInZone(iso: string, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, hour: 'numeric', hourCycle: 'h23' }).formatToParts(new Date(iso));
  return Number(parts.find((p) => p.type === 'hour')?.value ?? 0);
}

/** "9 AM", "12 PM" for an hour 0-23. */
export function hourLabel(hour: number): string {
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12} ${hour < 12 ? 'AM' : 'PM'}`;
}

/** "09:30" (24 hours) for an instant in a zone. Used to match an appointment to a calendar row. */
export function timeKey(iso: string, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
  return `${get('hour')}:${get('minute')}`;
}

/** How far a zone is ahead of UTC at an instant, in minutes. */
function offsetMinutes(utcMs: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(new Date(utcMs));
  const get = (type: string): number => Number(parts.find((p) => p.type === type)?.value);
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
  return (asUtc - utcMs) / 60000;
}

/**
 * The UTC instant for a wall-clock time ('YYYY-MM-DD', 'HH:MM') in a zone. This is what must be sent
 * to the server when someone picks "9:00 AM" on a calendar: 9:00 in the business's zone, not 9:00 UTC.
 * Handles summer time. Same method as the server's availability code (which has tests).
 */
export function zonedTimeToUtc(date: string, time: string, timeZone: string): Date {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  const first = guess - offsetMinutes(guess, timeZone) * 60000;
  return new Date(guess - offsetMinutes(first, timeZone) * 60000);
}

/** The day of the week (0 = Sunday) of a calendar date written YYYY-MM-DD. */
export function weekdayOf(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** "Tuesday, Nov 10, 2026" for a calendar date written YYYY-MM-DD (the same in every browser zone). */
export function formatDateLong(date: string): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}
