import React, { useCallback, useEffect, useState } from 'react';
import { Copy, Check, ExternalLink } from 'lucide-react';
import { api } from '../services/api';
import type { CalendarFeedLink } from '../services/api';
import { Button, Modal } from './setup/ui';

interface ShareCalendarModalProps {
  onClose: () => void;
}

/**
 * Lets staff copy private .ics subscription URLs (Google/Apple/Outlook)
 * and read-only web calendar links that work from any phone or laptop.
 */
export const ShareCalendarModal: React.FC<ShareCalendarModalProps> = ({ onClose }) => {
  const [links, setLinks] = useState<CalendarFeedLink[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setLinks(await api.getCalendarFeedLinks());
    } catch (err: unknown) {
      setError(err instanceof Error && err.message ? err.message : 'Could not load calendar links.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const copy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      setError('Could not copy automatically. Please select and copy the link.');
    }
  };

  return (
    <Modal
      title="Share & Subscribe to Calendar"
      onClose={onClose}
      size="lg"
      footer={
        <Button kind="secondary" onClick={onClose} className="w-full">
          Close
        </Button>
      }
    >
      <div className="space-y-4">
        <p className="text-xs text-slate-400">
          Paste an <strong className="text-slate-200">.ics link</strong> into Google Calendar, Apple Calendar, or Outlook to see bookings on any phone or laptop. Or open a <strong className="text-slate-200">Web link</strong> directly in any browser (no customer phone or email is shown).
        </p>

        {loading ? (
          <p role="status" className="py-8 text-center text-sm text-slate-400">
            Loading calendar links…
          </p>
        ) : error ? (
          <div role="alert" className="bg-rose-500/10 border border-rose-500/20 text-rose-300 rounded-xl p-4 text-sm space-y-2">
            <p>{error}</p>
            <Button kind="secondary" onClick={load}>Try again</Button>
          </div>
        ) : links.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-400">No calendar links available.</p>
        ) : (
          <ul className="space-y-3">
            {links.map((link) => {
              const id = link.employeeId ?? 'all';
              return (
                <li key={id} className="bg-slate-950/60 border border-slate-800 rounded-xl p-4 space-y-2.5">
                  <p className="text-sm font-bold text-slate-100">{link.label}</p>

                  <div className="space-y-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      iCal / .ics subscription link
                    </span>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        readOnly
                        aria-label={`${link.label} iCal subscription URL`}
                        value={link.icsUrl}
                        className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-200"
                      />
                      <Button kind="secondary" onClick={() => copy(`ics:${id}`, link.icsUrl)} className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs">
                        {copiedKey === `ics:${id}` ? <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
                        {copiedKey === `ics:${id}` ? 'Copied' : 'Copy'}
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Read-only web link
                    </span>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        readOnly
                        aria-label={`${link.label} shareable web URL`}
                        value={link.webUrl}
                        className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-200"
                      />
                      <Button kind="secondary" onClick={() => copy(`web:${id}`, link.webUrl)} className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs">
                        {copiedKey === `web:${id}` ? <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
                        {copiedKey === `web:${id}` ? 'Copied' : 'Copy'}
                      </Button>
                      <a
                        href={link.webUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Open ${link.label} in new tab`}
                        className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 shrink-0"
                      >
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Modal>
  );
};
