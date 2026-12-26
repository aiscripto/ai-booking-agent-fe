import React, { useCallback, useEffect, useState } from 'react';
import { Calendar, Clock, AlertCircle } from 'lucide-react';
import { api } from '../services/api';
import type { PublicCalendarSchedule } from '../services/api';
import { formatDateLong, formatTime } from '../services/time';

interface PublicCalendarPageProps {
  token: string;
}

/**
 * Read-only schedule view that anyone with the signed share link can open from any device.
 * Never shows customer names, phone numbers, or emails.
 */
export const PublicCalendarPage: React.FC<PublicCalendarPageProps> = ({ token }) => {
  const [date, setDate] = useState('');
  const [schedule, setSchedule] = useState<PublicCalendarSchedule | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.getPublicCalendar(token, date || undefined);
      setSchedule(data);
      if (!date) setDate(data.date);
    } catch (err: unknown) {
      setSchedule(null);
      setError(err instanceof Error && err.message ? err.message : 'Could not load this calendar.');
    } finally {
      setLoading(false);
    }
  }, [token, date]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!cancelled) await load();
    })();
    return () => {
      cancelled = true;
    };
  }, [load]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 sm:p-8 font-sans">
      <div className="max-w-3xl mx-auto space-y-5">
        <header className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-sky-500/10 border border-sky-500/20 text-sky-400">
              <Calendar className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-100">
                {schedule ? schedule.businessName : 'Shared Calendar'}
              </h1>
              <p className="text-xs text-slate-400">
                {schedule ? `${schedule.scopeName} · ${schedule.timeZone}` : 'Read-only booking schedule'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="public-calendar-date" className="text-xs font-semibold text-slate-400">
              Date
            </label>
            <input
              id="public-calendar-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/60"
            />
          </div>
        </header>

        <main className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
          {loading ? (
            <p role="status" className="py-12 text-center text-sm text-slate-400">
              Loading schedule…
            </p>
          ) : error ? (
            <div role="alert" className="bg-rose-500/10 border border-rose-500/20 text-rose-300 rounded-xl p-5 space-y-3">
              <p className="font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" /> Could not load calendar
              </p>
              <p className="text-sm">{error}</p>
              <button
                type="button"
                onClick={load}
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-sm font-semibold"
              >
                Try again
              </button>
            </div>
          ) : schedule && schedule.appointments.length === 0 ? (
            <div className="py-12 text-center space-y-2 border border-dashed border-slate-800 rounded-xl">
              <Clock className="w-7 h-7 text-slate-400 mx-auto" aria-hidden="true" />
              <p className="text-sm font-semibold text-slate-200">No bookings on {formatDateLong(schedule.date)}</p>
              <p className="text-xs text-slate-400">Pick another date above to check its schedule.</p>
            </div>
          ) : schedule ? (
            <>
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h2 className="text-sm font-bold text-slate-200">{formatDateLong(schedule.date)}</h2>
                <span className="text-xs font-semibold text-slate-400">
                  {schedule.appointments.length} booked
                </span>
              </div>
              <ul className="space-y-2.5">
                {schedule.appointments.map((appt) => (
                  <li
                    key={appt.id}
                    className="flex flex-wrap items-center justify-between gap-2 bg-slate-950/60 border border-slate-800 rounded-xl px-4 py-3"
                  >
                    <div className="space-y-0.5">
                      <p className="font-mono text-sm font-bold text-sky-400">
                        {formatTime(appt.startIso, schedule.timeZone)} – {formatTime(appt.endIso, schedule.timeZone)}
                      </p>
                      <p className="text-xs text-slate-300">
                        {appt.serviceName || 'Appointment'}
                        {appt.consultantName ? ` · ${appt.consultantName}` : ''}
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-500/15 text-rose-200 border border-rose-500/40">
                      Booked
                    </span>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </main>
      </div>
    </div>
  );
};
