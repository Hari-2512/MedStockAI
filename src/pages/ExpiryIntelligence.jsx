import React, { useMemo, useState } from 'react';
import { ClockAlert, Search, Trash2, ArrowLeftRight, AlertCircle } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import StatusBadge from '../components/StatusBadge';
import KpiCard from '../components/KpiCard';
import { api } from '../api';

export default function ExpiryIntelligence({ data, onDataUpdated, onNavigate, notify }) {
  const { expiryItems, summary } = data;
  const [riskFilter, setRiskFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [busyBatch, setBusyBatch] = useState(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expiryItems.filter((item) => {
      if (riskFilter !== 'all' && item.expiryRisk !== riskFilter) return false;
      if (!q) return true;
      return (
        item.batchNumber.toLowerCase().includes(q) ||
        item.medicineName.toLowerCase().includes(q) ||
        item.facilityShortName.toLowerCase().includes(q) ||
        item.recommendedAction.toLowerCase().includes(q)
      );
    });
  }, [expiryItems, riskFilter, search]);

  const atRiskChartData = expiryItems
    .filter((e) => e.daysUntilExpiry <= 90)
    .slice(0, 10)
    .map((e) => ({
      name: `${e.batchNumber}`,
      consumed: e.expectedConsumedBeforeExpiry,
      unused: e.projectedUnusedUnits,
      daysLeft: e.daysUntilExpiry,
    }));

  const expiredCount = expiryItems.filter((e) => e.expiryRisk === 'Expired').length;

  async function handleQuarantineBatch(item) {
    setBusyBatch(item.batchId);
    try {
      const res = await api.updateInventory(item.inventoryId, {
        removeBatchId: item.batchId,
      });
      onDataUpdated(res.dashboard);
      notify(`Quarantined/removed batch ${item.batchNumber}.`, 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusyBatch(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          title="Near-Expiry Batches"
          value={summary.nearExpiryBatchCount}
          subtitle="Expiring within 60 days or unused risk"
          icon={ClockAlert}
          accent="amber"
        />
        <KpiCard
          title="Projected Unused Units"
          value={summary.totalProjectedUnusedUnits}
          subtitle="Estimated remainder before expiry (FIFO)"
          icon={AlertCircle}
          accent="red"
        />
        <KpiCard
          title="Estimated Value at Risk"
          value={`$${summary.totalProjectedWasteValue.toFixed(2)}`}
          subtitle="Preventable waste via redistribution"
          icon={ArrowLeftRight}
          accent="teal"
          onClick={() => onNavigate('redistribution')}
        />
        <KpiCard
          title="Expired Batches"
          value={expiredCount}
          subtitle={expiredCount > 0 ? 'Require immediate quarantine' : 'Zero expired batches on shelf'}
          icon={Trash2}
          accent={expiredCount > 0 ? 'red' : 'green'}
        />
      </div>

      {/* Chart + Controls */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
          <div className="mb-4">
            <h3 className="font-display text-base font-bold text-[#0F2942]">
              FIFO Consumption vs Projected Unused Units (Batches &le; 90 Days)
            </h3>
            <p className="text-xs text-slate-500">
              Calculates how much of each batch will be consumed at local burn rate before expiry
            </p>
          </div>
          {atRiskChartData.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-sm text-slate-500">
              No batches expiring within 90 days.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={atRiskChartData} margin={{ top: 10, right: 10, left: -10, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                  <Tooltip
                    contentStyle={{ borderRadius: '10px', border: '1px solid #E2E8F0', fontSize: '12px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar
                    dataKey="consumed"
                    name="Expected Consumed"
                    stackId="a"
                    fill="#0D9488"
                    radius={[0, 0, 0, 0]}
                  />
                  <Bar
                    dataKey="unused"
                    name="Projected Unused (Waste Risk)"
                    stackId="a"
                    fill="#F59E0B"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs flex flex-col justify-between space-y-4">
          <div>
            <h3 className="font-display text-base font-bold text-[#0F2942] mb-1">
              Filter Batches
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Isolate high-waste batches and execute prioritised inventory actions
            </p>

            <div className="space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search batch #, medicine, facility..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                {['all', 'Expired', 'Critical', 'High', 'Medium', 'Low'].map((risk) => (
                  <button
                    key={risk}
                    onClick={() => setRiskFilter(risk)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                      riskFilter === risk
                        ? 'bg-[#0F2942] text-white border-[#0F2942]'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {risk === 'all' ? 'All Batches' : risk}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-teal-50 border border-teal-200 text-xs text-teal-900">
            <strong>FEFO (First Expiry, First Out):</strong> Projected unused units ={' '}
            <code className="font-mono-num">
              max(0, batchQty - (daysUntilExpiry * avgDailyDemand - priorFEFO))
            </code>
          </div>
        </div>
      </div>

      {/* Batch Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3.5 px-4">Batch & Medicine</th>
                <th className="py-3.5 px-4">Facility</th>
                <th className="py-3.5 px-4">Qty</th>
                <th className="py-3.5 px-4">Expiry Date</th>
                <th className="py-3.5 px-4">Est. Used / Unused</th>
                <th className="py-3.5 px-4">Risk</th>
                <th className="py-3.5 px-4">Prioritised Inventory Action</th>
                <th className="py-3.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.map((item) => (
                <tr key={item.batchId} className="hover:bg-slate-50/70">
                  <td className="py-3.5 px-4 align-top">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num font-bold text-[#0F2942]">{item.batchNumber}</span>
                      {item.fefoOrder && (
                        <span className="px-1.5 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200 text-[10px] font-mono-num font-bold">
                          FEFO #{item.fefoOrder}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-600">{item.medicineName}</div>
                  </td>
                  <td className="py-3.5 px-4 align-top text-xs font-medium text-slate-700">
                    {item.facilityShortName}
                  </td>
                  <td className="py-3.5 px-4 align-top font-mono-num font-semibold text-slate-900">
                    {item.quantity} {item.unit}
                  </td>
                  <td className="py-3.5 px-4 align-top">
                    <div className="font-mono-num text-xs font-semibold text-slate-800">
                      {item.expiryDate}
                    </div>
                    <div
                      className={`text-[11px] font-semibold ${
                        item.daysUntilExpiry <= 0
                          ? 'text-rose-600'
                          : item.daysUntilExpiry <= 30
                          ? 'text-amber-600'
                          : 'text-slate-500'
                      }`}
                    >
                      {item.daysUntilExpiry <= 0
                        ? `Expired ${Math.abs(item.daysUntilExpiry)}d ago`
                        : `${item.daysUntilExpiry} days left`}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 align-top text-xs">
                    <div className="text-emerald-700 font-mono-num">
                      Used: {item.expectedConsumedBeforeExpiry} {item.unit}
                    </div>
                    <div
                      className={`font-mono-num font-bold ${
                        item.projectedUnusedUnits > 0 ? 'text-amber-700' : 'text-slate-400'
                      }`}
                    >
                      Unused: {item.projectedUnusedUnits} {item.unit}
                      {item.projectedUnusedUnits > 0 && ` ($${item.estimatedWasteValue.toFixed(2)})`}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 align-top">
                    <StatusBadge status={item.expiryRisk} showDot />
                  </td>
                  <td className="py-3.5 px-4 align-top text-xs font-medium text-slate-700 max-w-xs">
                    {item.recommendedAction}
                  </td>
                  <td className="py-3.5 px-4 align-top text-right">
                    {item.expiryRisk === 'Expired' ? (
                      <button
                        onClick={() => handleQuarantineBatch(item)}
                        disabled={busyBatch === item.batchId}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Quarantine</span>
                      </button>
                    ) : item.projectedUnusedUnits > 0 ? (
                      <button
                        onClick={() => onNavigate('redistribution')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 cursor-pointer"
                      >
                        <ArrowLeftRight className="w-3.5 h-3.5" />
                        <span>Redistribute</span>
                      </button>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
