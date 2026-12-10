import React from 'react';

const ACCENTS = {
  navy: 'bg-[#0F2942]/5 text-[#0F2942] border-[#0F2942]/15',
  teal: 'bg-teal-50 text-teal-700 border-teal-200',
  green: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  red: 'bg-red-50 text-red-700 border-red-200',
  amber: 'bg-amber-50 text-amber-700 border-amber-200',
};

export default function KpiCard({
  title,
  value,
  subtitle,
  icon: Icon,
  accent = 'navy',
  onClick,
}) {
  const iconStyle = ACCENTS[accent] || ACCENTS.navy;
  return (
    <div
      onClick={onClick}
      className={`bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs transition-all ${
        onClick ? 'cursor-pointer hover:border-teal-300 hover:shadow-md' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {title}
          </p>
          <p className="mt-2 text-2xl sm:text-3xl font-display font-bold text-[#0F2942] tabular-nums">
            {value}
          </p>
        </div>
        {Icon && (
          <div className={`p-2.5 rounded-xl border ${iconStyle}`}>
            <Icon className="w-5 h-5" />
          </div>
        )}
      </div>
      {subtitle && <p className="mt-2.5 text-xs text-slate-500 leading-snug">{subtitle}</p>}
    </div>
  );
}
