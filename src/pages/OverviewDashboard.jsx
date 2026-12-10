import React from 'react';
import {
  Building2,
  Pill,
  AlertTriangle,
  ClockAlert,
  PackageCheck,
  ArrowRight,
  ArrowLeftRight,
  ShoppingCart,
  Activity,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import KpiCard from '../components/KpiCard';
import StatusBadge from '../components/StatusBadge';

export default function OverviewDashboard({ data, onNavigate }) {
  const { summary, charts, decisionIntelligence, activityLog, stockoutPredictions } = data;
  const topActions = (decisionIntelligence?.prioritisedActions || []).slice(0, 6);
  const medicineXRows = (stockoutPredictions || []).filter((p) => p.medicineId === 'med-x');

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <KpiCard
          title="Healthcare Facilities"
          value={summary.totalFacilities}
          subtitle={`${summary.totalUsableUnits.toLocaleString()} total usable units`}
          icon={Building2}
          accent="navy"
          onClick={() => onNavigate('inventory')}
        />
        <KpiCard
          title="Medicines Tracked"
          value={summary.totalMedicinesTracked}
          subtitle={`${summary.totalInventoryRecords} facility-medicine lines`}
          icon={Pill}
          accent="teal"
          onClick={() => onNavigate('inventory')}
        />
        <KpiCard
          title="Shortage Risk Items"
          value={summary.shortageRiskCount}
          subtitle={`${summary.criticalShortageCount} Critical · ${summary.highShortageCount} High`}
          icon={AlertTriangle}
          accent="red"
          onClick={() => onNavigate('stockout')}
        />
        <KpiCard
          title="Near-Expiry Batches"
          value={summary.nearExpiryBatchCount}
          subtitle={`${summary.totalProjectedUnusedUnits} units (~$${summary.totalProjectedWasteValue.toFixed(0)}) at risk`}
          icon={ClockAlert}
          accent="amber"
          onClick={() => onNavigate('expiry')}
        />
        <KpiCard
          title="Surplus Inventory"
          value={`${summary.surplusUnits} units`}
          subtitle={`${summary.feasibleTransferProposals} feasible transfers (${summary.totalTransferableUnits} units)`}
          icon={PackageCheck}
          accent="green"
          onClick={() => onNavigate('redistribution')}
        />
      </div>

      {/* Featured Scenario Strip: Medicine X across Facilities A, B, C */}
      {medicineXRows.length > 0 && (
        <div className="bg-gradient-to-r from-[#0F2942] via-[#153656] to-[#0D5B63] rounded-2xl p-5 text-white shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-teal-400/20 border border-teal-300/30 text-teal-200 text-xs font-semibold mb-2">
                Live Scenario Spotlight · Medicine X (Amoxicillin 500mg)
              </div>
              <h2 className="font-display text-base sm:text-lg font-bold">
                Last-Mile Imbalance Detected: Redistribute Before Stockout
              </h2>
              <p className="text-xs sm:text-sm text-slate-200 mt-1 max-w-3xl">
                {medicineXRows
                  .map(
                    (r) =>
                      `${r.facilityCode}: ${r.usableStock} ${r.unit} (${r.riskLevel}${
                        r.daysUntilStockout !== null ? `, ${r.daysUntilStockout}d` : ''
                      })`
                  )
                  .join('  ·  ')}
              </p>
            </div>
            <button
              onClick={() => onNavigate('redistribution')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-400 hover:bg-teal-300 text-[#0F2942] font-semibold text-xs sm:text-sm transition shrink-0 cursor-pointer"
            >
              <ArrowLeftRight className="w-4 h-4" />
              <span>Review Transfer Proposals</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Medicine Distribution across Facilities */}
        <div className="xl:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display text-base font-bold text-[#0F2942]">
                Inventory Distribution by Medicine & Facility
              </h3>
              <p className="text-xs text-slate-500">
                Current usable units across network facilities
              </p>
            </div>
            <button
              onClick={() => onNavigate('inventory')}
              className="text-xs font-semibold text-teal-700 hover:text-teal-800 inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Inspect Ledger</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={charts.medicineDistribution}
                margin={{ top: 10, right: 10, left: -10, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="medicineName"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  interval={0}
                  tickFormatter={(v) => (v.length > 14 ? `${v.slice(0, 13)}…` : v)}
                />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="FAC-A" name="Facility A" fill="#0F2942" radius={[3, 3, 0, 0]} />
                <Bar dataKey="FAC-B" name="Facility B" fill="#0D9488" radius={[3, 3, 0, 0]} />
                <Bar dataKey="FAC-C" name="Facility C" fill="#10B981" radius={[3, 3, 0, 0]} />
                <Bar dataKey="FAC-D" name="Facility D" fill="#64748B" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Risk Breakdown Pie + Facility Load */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs flex flex-col">
          <div className="mb-3">
            <h3 className="font-display text-base font-bold text-[#0F2942]">
              Stockout Risk Profile
            </h3>
            <p className="text-xs text-slate-500">
              Classification across {summary.totalInventoryRecords} tracked items
            </p>
          </div>
          <div className="h-52 w-full flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={charts.riskBreakdown.filter((r) => r.count > 0)}
                  dataKey="count"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={76}
                  paddingAngle={3}
                >
                  {charts.riskBreakdown
                    .filter((r) => r.count > 0)
                    .map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
            {charts.riskBreakdown.map((item) => (
              <div
                key={item.name}
                className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-50 text-xs"
              >
                <span className="flex items-center gap-1.5 font-medium text-slate-700">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  {item.name}
                </span>
                <span className="font-mono-num font-bold text-[#0F2942]">{item.count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Facility Surplus vs Shortage + Alerts & Activity */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Facility Surplus vs Shortage */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
          <div className="mb-4">
            <h3 className="font-display text-base font-bold text-[#0F2942]">
              Facility Surplus vs Deficit Units
            </h3>
            <p className="text-xs text-slate-500">
              Units above target buffer vs units needed
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={charts.facilityDistribution}
                layout="vertical"
                margin={{ top: 5, right: 15, left: 10, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={110}
                  tick={{ fontSize: 11, fill: '#334155' }}
                  tickFormatter={(v) => v.replace('Facility ', 'Fac ')}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="surplusUnits" name="Surplus Units" fill="#0D9488" radius={[0, 4, 4, 0]} />
                <Bar dataKey="shortageUnits" name="Deficit Units" fill="#EF4444" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Recent Alerts & Prioritised Recommendations */}
        <div className="xl:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display text-base font-bold text-[#0F2942]">
                Prioritised Alerts & Recommendations
              </h3>
              <p className="text-xs text-slate-500">
                Actionable outputs derived from live inventory & consumption telemetry
              </p>
            </div>
            <button
              onClick={() => onNavigate('decision-ai')}
              className="text-xs font-semibold text-teal-700 hover:text-teal-800 inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Full AI Brief</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {topActions.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-10 text-center text-slate-500">
              <PackageCheck className="w-10 h-10 text-emerald-500 mb-2" />
              <p className="text-sm font-semibold text-slate-700">All network supply thresholds are healthy</p>
              <p className="text-xs">No critical stockouts, expiry risks, or pending transfers.</p>
            </div>
          ) : (
            <div className="space-y-2.5 flex-1">
              {topActions.map((act) => (
                <div
                  key={act.id}
                  onClick={() => onNavigate(act.targetTab)}
                  className="group p-3.5 rounded-xl border border-slate-200/90 hover:border-teal-300 hover:bg-teal-50/30 transition cursor-pointer flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <StatusBadge status={act.priority} />
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        {act.category}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-[#0F2942] group-hover:text-teal-800">
                      {act.title}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{act.detail}</p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-teal-600 shrink-0 mt-1" />
                </div>
              ))}
            </div>
          )}

          {/* Quick Action Footer + Activity Snippet */}
          <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Activity className="w-3.5 h-3.5 text-teal-600" />
              <span className="truncate max-w-md">
                Latest: {activityLog?.[0]?.message || 'System active'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => onNavigate('procurement')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition cursor-pointer"
              >
                <ShoppingCart className="w-3.5 h-3.5" />
                <span>{summary.procurementOrdersNeeded} Procurement Orders</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
