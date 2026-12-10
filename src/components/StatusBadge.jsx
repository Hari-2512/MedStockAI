import React from 'react';

const STYLES = {
  Critical: 'bg-red-50 text-red-700 border-red-200 ring-1 ring-inset ring-red-600/10',
  Expired: 'bg-rose-100 text-rose-800 border-rose-300 ring-1 ring-inset ring-rose-700/15',
  Immediate: 'bg-red-50 text-red-700 border-red-200 ring-1 ring-inset ring-red-600/10',
  P1: 'bg-red-600 text-white border-red-600',
  High: 'bg-orange-50 text-orange-700 border-orange-200 ring-1 ring-inset ring-orange-600/10',
  Urgent: 'bg-orange-50 text-orange-700 border-orange-200 ring-1 ring-inset ring-orange-600/10',
  P2: 'bg-amber-500 text-white border-amber-500',
  Medium: 'bg-amber-50 text-amber-700 border-amber-200 ring-1 ring-inset ring-amber-600/10',
  Planned: 'bg-sky-50 text-sky-700 border-sky-200 ring-1 ring-inset ring-sky-600/10',
  P3: 'bg-teal-600 text-white border-teal-600',
  Low: 'bg-emerald-50 text-emerald-700 border-emerald-200 ring-1 ring-inset ring-emerald-600/10',
  Sufficient: 'bg-emerald-50 text-emerald-700 border-emerald-200 ring-1 ring-inset ring-emerald-600/10',
  Healthy: 'bg-emerald-50 text-emerald-700 border-emerald-200 ring-1 ring-inset ring-emerald-600/10',
  'Covered by Transfer': 'bg-teal-50 text-teal-700 border-teal-200 ring-1 ring-inset ring-teal-600/10',
  'Redistribution Solves Deficit': 'bg-teal-50 text-teal-700 border-teal-200',
  'Hybrid: Redistribute + Procure': 'bg-amber-50 text-amber-800 border-amber-200',
  'External Procurement Required': 'bg-red-50 text-red-700 border-red-200',
  approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  rejected: 'bg-slate-100 text-slate-600 border-slate-200',
  recommended: 'bg-teal-50 text-teal-700 border-teal-200',
};

const DOTS = {
  Critical: 'bg-red-500',
  Expired: 'bg-rose-600',
  Immediate: 'bg-red-500',
  High: 'bg-orange-500',
  Urgent: 'bg-orange-500',
  Medium: 'bg-amber-500',
  Planned: 'bg-sky-500',
  Low: 'bg-emerald-500',
  Sufficient: 'bg-emerald-500',
  'Covered by Transfer': 'bg-teal-500',
  approved: 'bg-emerald-500',
};

export default function StatusBadge({ status, showDot = false, className = '' }) {
  const style = STYLES[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  const dot = DOTS[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${style} ${className}`}
    >
      {showDot && dot && <span className={`w-1.5 h-1.5 rounded-full ${dot}`} />}
      {status}
    </span>
  );
}
