import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { api } from '../services/api';
import type { ClinicFilter, ClinicOutcome, ClinicReport, ClinicVisit } from '../services/clinic-types';
import { can, isOwnOnly } from '../services/session';
import { formatDateLong, formatDateTime, todayKey } from '../services/time';
import { useConsultants } from '../services/consultants';

const labels: Record<ClinicFilter, string> = {
  ALL: 'All visits', SCHEDULED: 'Scheduled', COMPLETED: 'Completed', NO_SHOW: 'No-show', CANCELLED: 'Cancelled', FOLLOW_UP: 'Open follow-ups',
};
const inputStyle = 'rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100';
const buttonStyle = 'rounded-md border border-slate-700 px-3 py-2 text-sm hover:bg-slate-800 disabled:opacity-50';
const panel = 'rounded-xl border border-slate-800 bg-slate-900 p-5';

function monday(date: string): string {
  const d = new Date(date + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7);
  return d.toISOString().slice(0, 10);
}

function DoctorFilter({ value, change }: { value: string; change: (id: string) => void }) {
  const { consultants, error, reload } = useConsultants();
  return <div><label className="grid gap-1 text-sm">Doctor
    <select className={inputStyle} value={value} onChange={e => change(e.target.value)}>
      <option value="">All doctors</option>
      {consultants.map(c => <option key={c.id} value={c.id}>{c.fullName}</option>)}
    </select></label>{error && <p role="alert">{error} <button onClick={reload}>Retry</button></p>}</div>;
}

function VisitActions({ visit, today, onSave }: { visit: ClinicVisit; today: string; onSave: () => void }) {
  const [editing, setEditing] = useState(false);
  const [status, setStatus] = useState<'COMPLETED' | 'NO_SHOW'>('COMPLETED');
  const [title, setTitle] = useState('');
  const [due, setDue] = useState(today);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const task = visit.followUpDue && !visit.followUpDoneAt;
  const recordable = visit.status === 'SCHEDULED' && Date.parse(visit.appointmentDateTime) <= Date.now();
  if (!can('clinic.work') || (!task && !recordable)) return null;

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (task) await api.finishFollowUp(visit.id);
      else {
        const outcome: ClinicOutcome = status === 'NO_SHOW' ? { status } : {
          status, ...(title.trim() ? { followUp: { title: title.trim(), due } } : {}),
        };
        await api.recordVisit(visit.id, outcome);
      }
      onSave();
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not save this change.'); }
    finally { setBusy(false); }
  }
  if (!editing && !task) return <button className={buttonStyle} onClick={() => setEditing(true)}>Record outcome</button>;
  return <form onSubmit={save} className="flex flex-wrap items-end gap-2">
    {!task && <>
      <label className="grid gap-1 text-sm">Outcome<select className={inputStyle} value={status} onChange={e => setStatus(e.target.value === 'NO_SHOW' ? 'NO_SHOW' : 'COMPLETED')}>
        <option value="COMPLETED">Completed</option><option value="NO_SHOW">No-show</option>
      </select></label>
      {status === 'COMPLETED' && visit.employee && <label className="grid gap-1 text-sm">Follow-up task (optional)
        <input className={inputStyle} value={title} maxLength={160} onChange={e => setTitle(e.target.value)} /></label>}
      {status === 'COMPLETED' && title.trim() && <label className="grid gap-1 text-sm">Due date
        <input required type="date" className={inputStyle} value={due} onChange={e => setDue(e.target.value)} /></label>}
    </>}
    <button className={buttonStyle} disabled={busy}>{busy ? 'Saving…' : task ? 'Finish follow-up' : 'Save outcome'}</button>
    {!task && <button type="button" className={buttonStyle} disabled={busy} onClick={() => setEditing(false)}>Cancel</button>}
    {error && <p role="alert" className="text-rose-300">{error}</p>}
  </form>;
}

export function ClinicWorkspace({ timeZone, onBook }: { timeZone: string; onBook: () => void }) {
  const today = todayKey(timeZone);
  const personal = isOwnOnly();
  const [start, setStart] = useState(() => monday(today));
  const [day, setDay] = useState(personal ? today : '');
  const [doctor, setDoctor] = useState('');
  const [service, setService] = useState('');
  const [filter, setFilter] = useState<ClinicFilter>('ALL');
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{ key: string; report?: ClinicReport; error?: string } | null>(null);
  const params = new URLSearchParams({ start, filter, page: String(page) });
  if (service) params.set('service', service);
  if (day) params.set('day', day);
  if (doctor) params.set('employeeId', doctor);
  const query = params.toString();
  const key = query + '/' + revision;
  useEffect(() => {
    let active = true;
    api.clinicReport(new URLSearchParams(query)).then(report => {
      if (active) setResult({ key, report });
    }).catch((err: unknown) => {
      if (active) setResult({ key, error: err instanceof Error ? err.message : 'Could not load clinic work.' });
    });
    return () => { active = false; };
  }, [key, query]);
  const report = result?.key === key ? result.report : undefined;
  const error = result?.key === key ? result.error : '';
  function drill(next: ClinicFilter, date = '') { setFilter(next); setDay(date); setPage(1); }
  const refresh = () => { setRevision(v => v + 1); };
  const totals = report?.days;
  const shownDay = day ? formatDateLong(day) : 'Selected week';
  return <div className="space-y-5 text-slate-100">
    <header className="flex flex-wrap justify-between items-center gap-3">
      <div><h1 className="text-2xl font-semibold">{personal ? 'My clinic work' : 'Clinic activity'}</h1>
        <p className="text-sm text-slate-400">{timeZone}</p></div>
      {can('appointments.create') && <button className="rounded-md bg-sky-400 px-4 py-2 font-semibold text-slate-950" onClick={onBook}>Book a visit</button>}
    </header>
    <div className="flex flex-wrap items-end gap-3">
      <label className="grid gap-1 text-sm">Week starting<input type="date" className={inputStyle} value={start} onChange={e => {
        if (!e.target.value) return;
        setStart(monday(e.target.value)); setService(''); drill('ALL');
      }} /></label>
      {!personal && <DoctorFilter value={doctor} change={id => { setDoctor(id); setService(''); setPage(1); }} />}
      <button className={buttonStyle} onClick={() => { setStart(monday(today)); setService(''); drill('ALL', today); }}>Today</button>
    </div>
    {error ? <div role="alert" className={panel}>{error} <button className={buttonStyle} onClick={refresh}>Retry</button></div> :
      !report || !totals ? <p role="status">Loading clinic work…</p> : <>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
          {([
            ['ALL', totals.reduce((n,d) => n+d.total,0)], ['SCHEDULED', totals.reduce((n,d) => n+d.scheduled,0)],
            ['COMPLETED', totals.reduce((n,d) => n+d.completed,0)], ['NO_SHOW', totals.reduce((n,d) => n+d.noShow,0)],
            ['CANCELLED', totals.reduce((n,d) => n+d.cancelled,0)], ['FOLLOW_UP', report.openTasks],
          ] as const).map(([f, count]) => <button key={f} aria-pressed={!day && filter === f} onClick={() => drill(f)}
            className={panel + ' text-left hover:border-sky-400 aria-pressed:border-sky-400'}>
            <span className="block text-sm text-slate-300">{labels[f]}</span>
            <strong className="block text-2xl">{count}</strong>
            <span className="text-xs text-slate-400">{f === 'FOLLOW_UP' ? 'All due dates' : 'Visit week'}</span>
          </button>)}
        </div>
        <div className="grid gap-4 lg:grid-cols-2"><section className={panel}><h2 className="font-semibold">Completed visits by appointment day</h2>
          <div className="mt-3 grid grid-cols-7 gap-1">{totals.map(d => <button key={d.date} onClick={() => drill('COMPLETED', d.date)}
            aria-label={formatDateLong(d.date) + ', ' + d.completed + ' completed visits'} className="flex flex-col items-center gap-1 rounded p-1 hover:bg-slate-800">
            <span className="text-sm">{d.completed}</span><span className="flex h-12 items-end w-full max-w-12">
              <span className="w-full rounded-t bg-teal-400" style={{ height: (100*d.completed/Math.max(1,...totals.map(item => item.completed)))+'%' }} /></span>
            <span className="text-xs text-slate-300">{formatDateLong(d.date).slice(0,3)}</span></button>)}</div>
        </section>
        <section className={panel}><div className="flex items-baseline justify-between gap-2">
          <h2 className="font-semibold">Visits by service</h2>
          {service && <button className={buttonStyle} onClick={() => { setService(''); drill('ALL'); }}>Clear service filter</button>}
        </div>
        {report.services.length === 0 ? <p className="mt-3 text-sm text-slate-400">No visits in this week.</p> :
          <ul className="mt-3 max-h-44 overflow-auto space-y-1">{report.services.map(item =>
            <li key={item.id}><button className="w-full rounded p-1 text-left hover:bg-slate-800 aria-pressed:bg-slate-800"
              aria-pressed={service === item.id} onClick={() => { setService(item.id); drill('ALL'); }}>
              <span className="flex justify-between gap-2 text-sm"><span>{item.name}</span><span>{item.total}</span></span>
              <span className="mt-1 block h-1 rounded bg-sky-400" style={{ width: (100 * item.total / report.services[0].total) + '%' }} />
            </button></li>)}</ul>}
        </section></div>
        <section className={panel}>
          <h2 className="font-semibold">{labels[filter]} · {filter === 'FOLLOW_UP' ? 'All due dates' : shownDay}</h2>
          <p className="mb-3 text-sm text-slate-400">{report.total} {report.total === 1 ? 'record' : 'records'}</p>
          {report.visits.length === 0 ? <p className="text-sm text-slate-300">No matching work. Choose another day or view all visits.</p> :
            <ul className="divide-y divide-slate-800">{report.visits.map(v => <li key={v.id} className="space-y-2 py-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2"><strong>{v.customerName}</strong>
                <span className="text-sm text-slate-300">{labels[v.status as ClinicFilter] ?? v.status}</span></div>
              <p className="text-sm">{formatDateTime(v.appointmentDateTime, report.timeZone)} · {v.employee?.fullName ?? 'Unassigned'}{v.category && ' · ' + v.category.name}</p>
              {v.followUpDue && <p className="text-sm text-teal-200">{v.followUpTitle} · {v.followUpDoneAt ? 'Finished' : 'Due ' + v.followUpDue.slice(0,10)}</p>}
              <VisitActions visit={v} today={today} onSave={() => { setPage(1); refresh(); }} />
            </li>)}</ul>}
          {(page > 1 || report.total > report.pageSize) && <div className="mt-4 flex items-center gap-3">
            <button className={buttonStyle} disabled={page === 1} onClick={() => setPage(page-1)}>Previous</button>
            <span>Page {page}</span><button className={buttonStyle} disabled={page*report.pageSize >= report.total} onClick={() => setPage(page+1)}>Next</button></div>}
        </section>
      </>}
  </div>;
}
