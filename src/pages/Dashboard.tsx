import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api';
import type { Appointment, CallLog, GoogleSource } from '../services/api';
import { useVocabulary } from '../services/vocabulary';
import { StatusBoard } from '../components/StatusBoard';
import type { BookingItem } from '../components/StatusBoard';
import { CallTranscriptDrawer } from '../components/CallTranscriptDrawer';
import { can, isOwnOnly } from '../services/session';
import { ClinicWorkspace } from './ClinicWorkspace';
import { Calendar, Phone, CheckCircle, AlertCircle, Link, Layers, Plus } from 'lucide-react';

interface DashboardProps {
  setActiveTab: (tab: string) => void;
}

const errorText = (err: unknown, fallback: string): string => (err instanceof Error && err.message ? err.message : fallback);

export const Dashboard: React.FC<DashboardProps> = ({ setActiveTab }) => {
  const settings = useVocabulary();
  if (settings.loading) return <p role="status">Loading workspace…</p>;
  if (settings.error) return <div role="alert">{settings.error} <button onClick={settings.reload}>Retry</button></div>;
  if (settings.industry === 'HEALTHCARE' && can('appointments.view')) {
    return <ClinicWorkspace timeZone={settings.timeZone} onBook={() => setActiveTab('book-online')} />;
  }
  return <BookingOverview setActiveTab={setActiveTab} />;
};

export const BookingOverview: React.FC<DashboardProps> = ({ setActiveTab }) => {
  const { vocabulary, industry, timeZone, localization } = useVocabulary();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [callLogs, setCallLogs] = useState<CallLog[]>([]);
  const [googleSource, setGoogleSource] = useState<GoogleSource | null>(null);
  const [selectedBooking, setSelectedBooking] = useState<BookingItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [googleAuthLoading, setGoogleAuthLoading] = useState(false);
  const [googleError, setGoogleError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      // Call logs only for roles that may see them (a consultant login does not).
      const [appts, logs] = await Promise.all([api.getAppointments(), can('calls.view') ? api.getCallLogs() : Promise.resolve<CallLog[]>([])]);
      setAppointments(appts);
      setCallLogs(logs);
    } catch (err: unknown) {
      setError(errorText(err, 'Failed to load the dashboard.'));
    } finally {
      setLoading(false);
    }
    // The calendar status is separate: if it fails, the rest of the page still works.
    api
      .getGoogleStatus()
      .then(setGoogleSource)
      .catch(() => setGoogleSource(null));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleConnectCalendar = async () => {
    setGoogleAuthLoading(true);
    setGoogleError('');
    try {
      const authUrl = await api.getGoogleAuthUrl();
      window.open(authUrl, '_blank', 'noopener,noreferrer');
    } catch (err: unknown) {
      setGoogleError(errorText(err, 'Could not start the Google connection.'));
    } finally {
      setGoogleAuthLoading(false);
    }
  };

  // Appointments record a customer, a phone number and a time, and (with consultants) who and what for.
  // Older bookings have neither, so none is shown (nothing is made up to fill those columns).
  const mappedBookings: BookingItem[] = appointments.map((a) => ({
    id: a.id,
    customerName: a.customerName,
    customerPhone: a.customerPhone,
    customerEmail: a.customerEmail,
    appointmentDateTime: a.appointmentDateTime,
    status: a.status,
    // Shown only when the booking really records them (consultant mode); empty for older bookings.
    providerName: a.employee?.fullName,
    serviceName: a.category?.name,
  }));

  if (loading) {
    return (
      <div role="status" className="flex items-center justify-center min-h-[400px] text-sm text-slate-400">
        Loading the dashboard…
      </div>
    );
  }

  // A failed load is an error, not an empty dashboard with zeros.
  if (error) {
    return (
      <div role="alert" className="bg-rose-500/10 border border-rose-500/20 text-rose-300 rounded-2xl p-6 space-y-3">
        <p className="font-semibold">Could not load the dashboard.</p>
        <p className="text-sm">{error}</p>
        <button
          onClick={load}
          className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-sm font-semibold"
        >
          Try again
        </button>
      </div>
    );
  }

  const calendarState = {
    tenant: { label: 'Connected', detail: "This business's own Google account", ok: true },
    shared: { label: 'Shared account', detail: 'Using the shared Google account from the server settings', ok: true },
    none: { label: 'Not connected', detail: 'No Google account: calendar events are not read or created', ok: false },
  } as const;
  const calendar = googleSource ? calendarState[googleSource] : null;

  return (
    <div className="space-y-5 font-sans">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {industry && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-900 border border-slate-800 text-xs font-medium text-slate-300">
              <Layers className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
              <span>{industry}</span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="text-slate-400">{vocabulary.resourceLabel} / {vocabulary.customerLabel}</span>
            </span>
          )}
          {isOwnOnly() && (
            <span className="text-xs text-slate-300 bg-slate-900 border border-slate-800 rounded-md px-2.5 py-1">
              Showing only your own appointments
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {can('appointments.view') && (
            <button
              type="button"
              onClick={() => setActiveTab('calendar')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-semibold transition-colors"
            >
              <Calendar className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
              <span>Open calendar</span>
            </button>
          )}
          {can('appointments.create') && (
            <button
              type="button"
              onClick={() => setActiveTab('book-online')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-semibold transition-colors"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>New booking</span>
            </button>
          )}
        </div>
      </div>

      <div className={`grid grid-cols-1 ${can('calls.view') ? 'md:grid-cols-3' : 'md:grid-cols-2'} gap-4`}>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex items-center space-x-4">
          <div className="bg-sky-500/10 border border-sky-500/20 p-3 rounded-lg text-sky-400">
            <Calendar className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider">Scheduled appointments</p>
            <p className="text-2xl font-bold tabular-nums text-slate-100 mt-0.5">{appointments.length}</p>
          </div>
        </div>

        {can('calls.view') && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex items-center space-x-4">
          <div className="bg-cyan-500/10 border border-cyan-500/20 p-3 rounded-lg text-cyan-400">
            <Phone className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider">Latest calls</p>
            <p className="text-2xl font-bold tabular-nums text-slate-100 mt-0.5">{callLogs.length}</p>
            <p className="text-xs text-slate-400">Up to the latest 30</p>
          </div>
        </div>
        )}

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center space-x-4">
              <div
                className={`p-3 rounded-lg border ${
                  calendar === null
                    ? 'bg-slate-800 border-slate-700 text-slate-400'
                    : calendar.ok
                      ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                      : 'bg-amber-500/10 border-amber-500/20 text-amber-400'
                }`}
              >
                {calendar?.ok ? <CheckCircle className="w-5 h-5" aria-hidden="true" /> : <AlertCircle className="w-5 h-5" aria-hidden="true" />}
              </div>
              <div>
                <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider">Google Calendar</p>
                <p className="text-sm font-semibold mt-0.5 text-slate-100">{calendar ? calendar.label : 'Status unknown'}</p>
              </div>
            </div>
            {googleSource !== 'tenant' && can('settings.business') && (
              <button
                type="button"
                onClick={handleConnectCalendar}
                disabled={googleAuthLoading}
                className="flex items-center space-x-1.5 px-3 py-1.5 bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs rounded-lg transition-colors disabled:opacity-60"
              >
                <Link className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{googleAuthLoading ? 'Opening…' : 'Connect'}</span>
              </button>
            )}
          </div>
          <p className="text-xs text-slate-400">{calendar ? calendar.detail : 'The calendar status could not be read.'}</p>
          {googleError && (
            <p role="alert" className="text-xs text-rose-300">
              {googleError}
            </p>
          )}
        </div>
      </div>

      <StatusBoard
        bookings={mappedBookings}
        vocabulary={vocabulary}
        timeZone={timeZone}
        localization={localization}
        onSelectBooking={(b) => setSelectedBooking(b)}
      />

      <CallTranscriptDrawer
        booking={selectedBooking}
        vocabulary={vocabulary}
        timeZone={timeZone}
        calls={callLogs}
        onClose={() => setSelectedBooking(null)}
      />
    </div>
  );
};
