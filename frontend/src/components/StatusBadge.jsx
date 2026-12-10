import React from 'react';

const STATUS_STYLES = {
  Waiting: 'bg-amber-50 text-amber-700 border-amber-200 ring-amber-500/20',
  'In-Progress': 'bg-emerald-50 text-emerald-700 border-emerald-200 ring-emerald-500/20',
  Completed: 'bg-slate-100 text-slate-700 border-slate-200 ring-slate-400/20',
  'No-Show': 'bg-rose-50 text-rose-700 border-rose-200 ring-rose-500/20',
};

const SOURCE_STYLES = {
  Website: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  'Phone Call': 'bg-sky-50 text-sky-700 border-sky-200',
  WhatsApp: 'bg-green-50 text-green-700 border-green-200',
  'Walk-in': 'bg-purple-50 text-purple-700 border-purple-200',
  AI_Call: 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200',
};

export function StatusBadge({ status }) {
  const cls = STATUS_STYLES[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cls}`}
    >
      {status === 'In-Progress' && (
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-ping" />
      )}
      {status}
    </span>
  );
}

export function SourceBadge({ source }) {
  const cls = SOURCE_STYLES[source] || 'bg-slate-50 text-slate-700 border-slate-200';
  const label = source === 'AI_Call' ? 'AI Call' : source;
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${cls}`}
    >
      {label}
    </span>
  );
}
