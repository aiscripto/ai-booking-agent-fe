import React, { useEffect, useState } from 'react';
import { CalendarPlus, CheckCircle2, AlertCircle, Clock, Phone, Mail, User } from 'lucide-react';
import { api } from '../services/api';
import type { Appointment, AvailableSlots } from '../services/api';
import { useVocabulary } from '../services/vocabulary';
import { can } from '../services/session';
import { dateKey, formatDateTime, todayKey } from '../services/time';
import { useConsultants } from '../services/consultants';
import { emailProblem, phoneProblem } from '../services/geo';

const errorText = (err: unknown, fallback: string): string => (err instanceof Error && err.message ? err.message : fallback);

/**
 * Book an appointment for a customer (staff use: the whole app is behind the login).
 *
 * The free times come from the server, in the business's time zone. Only what the server records is
 * asked for: time, name, phone and email. The confirmation shows what the server saved.
 */
export const NewBookingPage: React.FC<{ onViewCalendar: (appointment: Appointment, date: string) => void }> = ({ onViewCalendar }) => {
  const { vocabulary, timeZone } = useVocabulary();
  // With consultants, a booking is with one of them (or "anyone" free), for a service.
  const consultantInfo = useConsultants();
  const [categoryId, setCategoryId] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const offered = consultantInfo.consultants.filter((c) => !categoryId || c.categoryIds.includes(categoryId));

  const [pickedDate, setPickedDate] = useState('');
  const date = pickedDate || todayKey(timeZone);

  const [revision, setRevision] = useState(0);
  const refreshSlots = () => setRevision((value) => value + 1);
  const requestKey = JSON.stringify([date, categoryId, employeeId, revision]);
  const [response, setResponse] = useState<{ key: string; data?: AvailableSlots; error?: string } | null>(null);
  const current = response?.key === requestKey ? response : null;
  const availability = current?.data;
  const slotsLoading = !current;
  const slotsError = current?.error;
  const [chosenIso, setChosenIso] = useState('');
  const selectedIso = availability?.slots.some((s) => s.iso === chosenIso) ? chosenIso : '';
  const needsAlternative = Boolean(chosenIso && availability && !availability.unavailable && !selectedIso);
  const visibleSlots = [...(availability?.slots ?? [])];
  if (needsAlternative) {
    const distance = (iso: string) => Math.abs(Date.parse(iso) - Date.parse(chosenIso));
    visibleSlots.sort((a, b) => distance(a.iso) - distance(b.iso));
  }

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [nameTouched, setNameTouched] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [confirmed, setConfirmed] = useState<Appointment | null>(null);

  const nameError = nameTouched && !customerName.trim() ? 'Enter the full name.' : '';
  const phoneError = phoneProblem(customerPhone);
  const emailError = emailProblem(customerEmail);
  const blockedReason = !selectedIso
    ? 'Pick a free time first.'
    : !customerName.trim()
      ? 'Enter the full name.'
      : !customerPhone.trim()
        ? 'Enter the phone number.'
        : phoneError || emailError;

  const consultantsReady = !consultantInfo.loading;
  useEffect(() => {
    if (!consultantsReady) return;
    let active = true;
    api.getAvailableSlots(date, { categoryId: categoryId || undefined, employeeId: employeeId || undefined })
      .then((data) => {
        if (active) setResponse({ key: requestKey, data });
      })
      .catch((err: unknown) => {
        if (active) setResponse({ key: requestKey, error: errorText(err, 'Could not load the free times.') });
      });
    return () => { active = false; };
  }, [consultantsReady, date, categoryId, employeeId, requestKey]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setNameTouched(true);
    if (blockedReason) {
      setSubmitError(blockedReason);
      return;
    }

    setSubmitting(true);
    setSubmitError('');
    try {
      const saved = await api.createAppointment({
        dateTime: selectedIso,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        customerEmail: customerEmail.trim() || undefined,
        employeeId: employeeId || undefined,
        categoryId: categoryId || undefined,
      });
      setConfirmed(saved);
      setChosenIso('');
      refreshSlots(); // the booked time is not free any more
    } catch (err: unknown) {
      setSubmitError(errorText(err, 'The appointment could not be saved.'));
      refreshSlots(); // the time may have been taken meanwhile
    } finally {
      setSubmitting(false);
    }
  };

  const startAnother = () => {
    setConfirmed(null);
    setCustomerName('');
    setCustomerPhone('');
    setCustomerEmail('');
    setNameTouched(false);
  };

  if (confirmed) {
    return (
      <div className="max-w-xl mx-auto bg-slate-900 border border-slate-800 rounded-2xl p-8 shadow-2xl text-center space-y-6 font-sans">
        <div className="w-16 h-16 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-full flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-10 h-10" aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <h2 className="text-2xl font-bold text-slate-100">Appointment saved</h2>
          <p className="text-sm text-slate-400">This is what the system recorded.</p>
        </div>
        <dl className="bg-slate-950 border border-slate-800 p-5 rounded-xl text-left space-y-3 text-xs">
          <div className="flex justify-between border-b border-slate-800/80 pb-2">
            <dt className="text-slate-400">{vocabulary.customerLabel}</dt>
            <dd className="font-bold text-slate-200">{confirmed.customerName}</dd>
          </div>
          <div className="flex justify-between border-b border-slate-800/80 pb-2">
            <dt className="text-slate-400">Phone</dt>
            <dd className="font-mono text-sky-400">{confirmed.customerPhone}</dd>
          </div>
          {confirmed.consultant && (
            <div className="flex justify-between border-b border-slate-800/80 pb-2">
              <dt className="text-slate-400">With</dt>
              <dd className="font-bold text-slate-200">{confirmed.consultant.fullName}</dd>
            </div>
          )}
          <div className="flex justify-between border-b border-slate-800/80 pb-2">
            <dt className="text-slate-400">Date and time</dt>
            <dd className="font-mono text-sky-400 font-bold">{formatDateTime(confirmed.appointmentDateTime, timeZone)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-slate-400">Status</dt>
            <dd className="font-bold text-emerald-400">{confirmed.status}</dd>
          </div>
        </dl>
        <div className="flex flex-wrap justify-center gap-3">
          {can('appointments.view') && (
            <button onClick={() => onViewCalendar(confirmed, dateKey(confirmed.appointmentDateTime, timeZone))}
              className="px-5 py-2.5 bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm rounded-xl">
              View in calendar
            </button>
          )}
          <button
            onClick={startAnother}
            className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-sm rounded-xl transition-colors"
          >
            Book another appointment
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-5 font-sans">
      <div className="bg-slate-900 border border-slate-800 rounded-xl px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
          <CalendarPlus className="w-5 h-5 text-sky-400" aria-hidden="true" /> New {vocabulary.serviceLabel.toLowerCase()}
        </h2>
        <p className="text-xs text-slate-400">Times are shown in {timeZone}.</p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5">
        {consultantInfo.error && (
          <div role="alert" className="bg-amber-500/10 border border-amber-500/20 text-amber-300 rounded-xl p-3 text-xs font-medium">
            The consultants could not be loaded ({consultantInfo.error}). Times shown may not match a consultant.
          </div>
        )}

        <fieldset disabled={submitting} className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          {/* Availability options */}
          <div className="space-y-5">
            {consultantInfo.active && (
              <section className="space-y-2.5" aria-labelledby="step-who">
                <h2 id="step-who" className="text-xs font-bold uppercase tracking-wider text-slate-400">Service and consultant</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label htmlFor="booking-category" className="text-xs text-slate-400 font-semibold">Service</label>
                    <select
                      id="booking-category"
                      value={categoryId}
                      onChange={(e) => {
                        const next = e.target.value;
                        setCategoryId(next);
                        // Keep the chosen consultant only if they offer the new service.
                        const stillOffered = consultantInfo.consultants.find((c) => c.id === employeeId)?.categoryIds.includes(next) ?? false;
                        if (next && !stillOffered) setEmployeeId('');
                      }}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/50"
                    >
                      <option value="">Any service</option>
                      {consultantInfo.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="booking-consultant" className="text-xs text-slate-400 font-semibold">Consultant</label>
                    <select
                      id="booking-consultant"
                      value={employeeId}
                      onChange={(e) => setEmployeeId(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/50"
                    >
                      <option value="">Anyone free</option>
                      {offered.map((c) => <option key={c.id} value={c.id}>{c.fullName}{c.title ? ` (${c.title})` : ''}</option>)}
                    </select>
                  </div>
                </div>
                {!employeeId && <p className="text-xs text-slate-400">With "Anyone free", the system picks a free consultant when you save.</p>}
              </section>
            )}

            <section className="space-y-2" aria-labelledby="step-date">
              <h2 id="step-date" className="text-xs font-bold uppercase tracking-wider text-slate-400">Date</h2>
              <label htmlFor="booking-date" className="sr-only">Date</label>
              <input
                id="booking-date"
                type="date"
                value={date}
                min={todayKey(timeZone)}
                onChange={(e) => setPickedDate(e.target.value)}
                className="w-full sm:w-auto bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/50"
              />
            </section>

            <section className="space-y-2.5" aria-labelledby="step-time">
              <h2 id="step-time" className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-sky-400" aria-hidden="true" /> Free times
              </h2>

              {needsAlternative && (
                <p role="status" className="text-sm text-amber-300">
                  Your previous time is unavailable. {visibleSlots.length ? 'Choose another time below. Closest times are listed first.' : 'Try another date.'}
                </p>
              )}
              {slotsLoading ? (
                <p role="status" className="text-sm text-slate-400">Loading the free times…</p>
              ) : slotsError ? (
                <div role="alert" className="bg-rose-500/10 border border-rose-500/20 text-rose-300 rounded-xl p-4 text-sm space-y-2">
                  <p>{slotsError}</p>
                  <button type="button" onClick={refreshSlots} className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold">
                    Try again
                  </button>
                </div>
              ) : availability?.unavailable ? (
                <div role="alert" className="bg-amber-500/10 border border-amber-500/20 text-amber-300 rounded-xl p-4 text-sm space-y-2">
                  <p>The calendar cannot be checked right now, so no times can be shown.</p>
                  <button type="button" onClick={refreshSlots} className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold">
                    Try again
                  </button>
                </div>
              ) : availability && availability.slots.length > 0 ? (
                <div className="grid grid-cols-3 gap-2 max-h-[290px] overflow-y-auto pr-1">
                  {visibleSlots.map((slot) => (
                    <button
                      type="button"
                      key={slot.iso}
                      aria-pressed={selectedIso === slot.iso}
                      onClick={() => { setChosenIso(slot.iso); setSubmitError(''); }}
                      className={`px-2.5 py-2 rounded-xl border text-xs font-semibold transition-colors ${
                        selectedIso === slot.iso
                          ? 'bg-sky-500/10 border-sky-500 text-sky-300 ring-1 ring-sky-500'
                          : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      {slot.label}
                      {!employeeId && slot.consultants.length > 0 && (
                        <span className="block text-[10px] font-normal text-slate-400 mt-0.5 truncate">{slot.consultants.join(', ')}</span>
                      )}
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-400">{availability?.closed ? 'The business is closed on this date.' : 'There are no free times on this date.'}</p>
              )}
            </section>
          </div>

          {/* Customer details */}
          <div className="space-y-5">
            <section className="space-y-3" aria-labelledby="step-details">
              <h2 id="step-details" className="text-xs font-bold uppercase tracking-wider text-slate-400">{vocabulary.customerLabel} details</h2>

              {submitError && (
                <div role="alert" className="bg-rose-500/10 border border-rose-500/20 text-rose-300 p-3 rounded-xl text-xs font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{submitError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="booking-name" className="text-xs text-slate-400 font-semibold flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5" aria-hidden="true" /> Full name *
                  </label>
                  <input
                    id="booking-name"
                    type="text"
                    required
                    aria-invalid={Boolean(nameError)}
                    placeholder="Full name"
                    value={customerName}
                    onChange={(e) => {
                      setNameTouched(true);
                      setCustomerName(e.target.value);
                    }}
                    onBlur={() => setNameTouched(true)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/50 aria-invalid:border-rose-500"
                  />
                  {nameError && <p role="alert" className="text-xs text-rose-300">{nameError}</p>}
                </div>
                <div className="space-y-1">
                  <label htmlFor="booking-phone" className="text-xs text-slate-400 font-semibold flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5" aria-hidden="true" /> Phone number *
                  </label>
                  <input
                    id="booking-phone"
                    type="tel"
                    required
                    aria-invalid={Boolean(phoneError)}
                    placeholder="Phone number"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/50 aria-invalid:border-rose-500"
                  />
                  {phoneError && <p role="alert" className="text-xs text-rose-300">{phoneError}</p>}
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <label htmlFor="booking-email" className="text-xs text-slate-400 font-semibold flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5" aria-hidden="true" /> Email (optional)
                  </label>
                  <input
                    id="booking-email"
                    type="email"
                    aria-invalid={Boolean(emailError)}
                    placeholder="Email address"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/50 aria-invalid:border-rose-500"
                  />
                  {emailError && <p role="alert" className="text-xs text-rose-300">{emailError}</p>}
                </div>
              </div>
            </section>

            <div className="space-y-2 pt-1">
              <button
                type="submit"
                disabled={submitting || Boolean(blockedReason)}
                className="w-full py-3 bg-sky-600 hover:bg-sky-500 text-white font-bold rounded-xl text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {submitting ? 'Saving…' : 'Save appointment'}
              </button>
              {!submitting && blockedReason && (
                <p className="text-xs text-slate-400">{blockedReason}</p>
              )}
            </div>
          </div>
        </fieldset>
      </form>
    </div>
  );
};
