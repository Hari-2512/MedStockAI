import React, { useMemo, useState } from 'react';
import { Search, Info, Calendar, ShieldAlert } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  AreaChart,
  Area,
  Cell,
} from 'recharts';
import StatusBadge from '../components/StatusBadge';

const RISK_COLORS = {
  Critical: '#DC2626',
  High: '#EA580C',
  Medium: '#D97706',
  Low: '#0D9488',
};

export default function StockoutIntelligence({ data }) {
  const { stockoutPredictions, facilities } = data;
  const [search, setSearch] = useState('');
  const [riskFilter, setRiskFilter] = useState('all');
  const [facilityFilter, setFacilityFilter] = useState('all');
  const [selectedId, setSelectedId] = useState(
    stockoutPredictions[0]?.inventoryId || null
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return stockoutPredictions.filter((p) => {
      if (riskFilter !== 'all' && p.riskLevel !== riskFilter) return false;
      if (facilityFilter !== 'all' && p.facilityId !== facilityFilter) return false;
      if (!q) return true;
      return (
        p.medicineName.toLowerCase().includes(q) ||
        p.facilityName.toLowerCase().includes(q) ||
        p.explanation.toLowerCase().includes(q)
      );
    });
  }, [stockoutPredictions, search, riskFilter, facilityFilter]);

  const selected =
    filtered.find((p) => p.inventoryId === selectedId) || filtered[0] || null;

  const chartData = filtered.slice(0, 12).map((p) => ({
    label: `${p.facilityCode} · ${p.medicineCode.replace('MED-', '')}`,
    daysLeft: p.daysUntilStockout ?? 60,
    leadPlusSafety: p.leadTimeDays + p.safetyStockDays,
    riskLevel: p.riskLevel,
  }));

  const riskCounts = ['Critical', 'High', 'Medium', 'Low'].map((r) => ({
    risk: r,
    count: stockoutPredictions.filter((p) => p.riskLevel === r).length,
  }));

  return (
    <div className="space-y-6">
      {/* Risk Filter Pills */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {riskCounts.map((item) => {
          const active = riskFilter === item.risk;
          return (
            <button
              key={item.risk}
              onClick={() => setRiskFilter(active ? 'all' : item.risk)}
              className={`bg-white rounded-2xl border p-4 text-left transition cursor-pointer ${
                active
                  ? 'border-teal-500 ring-2 ring-teal-500/20'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <StatusBadge status={item.risk} showDot />
                <span className="font-mono-num text-2xl font-bold text-[#0F2942]">
                  {item.count}
                </span>
              </div>
              <p className="mt-2 text-xs text-slate-500">
                {item.risk === 'Critical' && 'Depletes <= lead time'}
                {item.risk === 'High' && 'Inside safety buffer'}
                {item.risk === 'Medium' && 'Within reorder horizon'}
                {item.risk === 'Low' && 'Healthy buffer / surplus'}
              </p>
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter predictions by medicine, facility, or reasoning..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30"
          />
        </div>
        <select
          value={facilityFilter}
          onChange={(e) => setFacilityFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
        >
          <option value="all">All Facilities</option>
          {facilities.map((f) => (
            <option key={f.id} value={f.id}>
              {f.shortName}
            </option>
          ))}
        </select>
        {riskFilter !== 'all' && (
          <button
            onClick={() => setRiskFilter('all')}
            className="px-3 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
          >
            Reset Risk Filter
          </button>
        )}
      </div>

      {/* Visual Analytics + Selected Item Drilldown */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
          <div className="mb-4">
            <h3 className="font-display text-base font-bold text-[#0F2942]">
              Estimated Days Until Stockout (Top At-Risk Lines)
            </h3>
            <p className="text-xs text-slate-500">
              Colored by deterministic risk classification; dashed line marks 7-day warning benchmark
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 15, left: -10, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 10, fill: '#475569' }}
                  angle={-20}
                  textAnchor="end"
                  interval={0}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#475569' }}
                  label={{ value: 'Days', angle: -90, position: 'insideLeft', fontSize: 11 }}
                />
                <Tooltip
                  contentStyle={{ borderRadius: '10px', border: '1px solid #E2E8F0', fontSize: '12px' }}
                  formatter={(v) => [`${v} days`, 'Projected Cover']}
                />
                <ReferenceLine y={7} stroke="#DC2626" strokeDasharray="4 4" />
                <Bar dataKey="daysLeft" radius={[4, 4, 0, 0]}>
                  {chartData.map((entry, idx) => (
                    <Cell key={idx} fill={RISK_COLORS[entry.riskLevel] || '#0D9488'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Selected Prediction Consumption Drilldown */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs flex flex-col">
          {selected ? (
            <>
              <div className="flex items-start justify-between gap-2 mb-3">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-teal-700">
                    Consumption Telemetry
                  </span>
                  <h3 className="font-display text-base font-bold text-[#0F2942]">
                    {selected.medicineName}
                  </h3>
                  <p className="text-xs text-slate-500">{selected.facilityShortName}</p>
                </div>
                <StatusBadge status={selected.riskLevel} showDot />
              </div>

              <div className="h-40 w-full my-2">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={selected.consumptionHistory}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 10, fill: '#64748B' }}
                      tickFormatter={(d) => d.slice(5)}
                    />
                    <YAxis tick={{ fontSize: 10, fill: '#64748B' }} width={28} />
                    <Tooltip
                      contentStyle={{ borderRadius: '10px', fontSize: '12px' }}
                      formatter={(v) => [`${v} ${selected.unit}`, 'Daily Usage']}
                    />
                    <Area
                      type="monotone"
                      dataKey="unitsUsed"
                      stroke="#0F2942"
                      fill="#CCFBF1"
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs my-2">
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-slate-500 block">Avg Daily Demand</span>
                  <span className="font-mono-num font-bold text-[#0F2942] text-sm">
                    {selected.avgDailyDemand} {selected.unit}/d
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-slate-500 block">Safety Stock</span>
                  <span className="font-mono-num font-bold text-[#0F2942] text-sm">
                    {selected.safetyStockUnits} {selected.unit} ({selected.safetyStockDays}d)
                  </span>
                </div>
              </div>

              <div className="mt-auto p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-xs text-slate-700 leading-relaxed flex gap-2">
                <Info className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                <span>{selected.explanation}</span>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-xs text-slate-500">
              Select a prediction row to inspect consumption history.
            </div>
          )}
        </div>
      </div>

      {/* Predictions Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        {filtered.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">
            No stockout predictions match the selected filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-4">Facility & Medicine</th>
                  <th className="py-3.5 px-4">Usable Stock</th>
                  <th className="py-3.5 px-4">Avg Daily Demand</th>
                  <th className="py-3.5 px-4">Lead Time / Safety</th>
                  <th className="py-3.5 px-4">Days Left & Stockout Date</th>
                  <th className="py-3.5 px-4">Risk</th>
                  <th className="py-3.5 px-4">Deterministic Explanation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((p) => {
                  const isSelected = selected?.inventoryId === p.inventoryId;
                  return (
                    <tr
                      key={p.inventoryId}
                      onClick={() => setSelectedId(p.inventoryId)}
                      className={`cursor-pointer transition ${
                        isSelected ? 'bg-teal-50/50' : 'hover:bg-slate-50/80'
                      }`}
                    >
                      <td className="py-3.5 px-4 align-top">
                        <div className="font-semibold text-[#0F2942]">{p.medicineName}</div>
                        <div className="text-xs text-slate-500">{p.facilityShortName}</div>
                      </td>
                      <td className="py-3.5 px-4 align-top font-mono-num font-bold text-[#0F2942]">
                        {p.usableStock} {p.unit}
                      </td>
                      <td className="py-3.5 px-4 align-top">
                        <div className="font-mono-num font-semibold text-slate-800">
                          {p.avgDailyDemand}/day
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {p.demandStatus === 'Active'
                            ? `7d trend: ${p.demandTrendPct >= 0 ? `+${p.demandTrendPct}%` : `${p.demandTrendPct}%`}`
                            : p.demandStatus}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 align-top text-xs text-slate-600">
                        <div>Lead: {p.leadTimeDays}d ({p.leadTimeDemandUnits} {p.unit})</div>
                        <div>Safety: {p.safetyStockDays}d ({p.safetyStockUnits} {p.unit})</div>
                      </td>
                      <td className="py-3.5 px-4 align-top">
                        <div className="font-mono-num font-bold text-slate-900">
                          {p.daysUntilStockout !== null ? `${p.daysUntilStockout} days` : 'N/A'}
                        </div>
                        {p.projectedStockoutDate && (
                          <div className="inline-flex items-center gap-1 text-[11px] text-slate-500 font-mono-num">
                            <Calendar className="w-3 h-3" />
                            {p.projectedStockoutDate}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 align-top">
                        <StatusBadge status={p.riskLevel} showDot />
                      </td>
                      <td className="py-3.5 px-4 align-top text-xs text-slate-600 max-w-md leading-relaxed">
                        {p.explanation}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
