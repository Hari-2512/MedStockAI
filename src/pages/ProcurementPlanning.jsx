import React, { useMemo, useState } from 'react';
import { ShoppingCart, DollarSign, ArrowLeftRight, CheckCircle, Search } from 'lucide-react';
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
import KpiCard from '../components/KpiCard';
import StatusBadge from '../components/StatusBadge';

export default function ProcurementPlanning({ data }) {
  const { procurementPlan, summary } = data;
  const [statusFilter, setStatusFilter] = useState('actionable');
  const [search, setSearch] = useState('');

  const coveredCount = procurementPlan.filter(
    (p) => p.procurementStatus === 'Covered by Transfer'
  ).length;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return procurementPlan.filter((item) => {
      if (statusFilter === 'actionable' && item.recommendedPurchaseQty === 0 && item.procurementStatus !== 'Covered by Transfer') {
        return false;
      }
      if (statusFilter === 'purchase_only' && item.recommendedPurchaseQty === 0) {
        return false;
      }
      if (!q) return true;
      return (
        item.medicineName.toLowerCase().includes(q) ||
        item.facilityShortName.toLowerCase().includes(q) ||
        item.reasoning.toLowerCase().includes(q)
      );
    });
  }, [procurementPlan, statusFilter, search]);

  const chartData = procurementPlan
    .filter((p) => p.recommendedPurchaseQty > 0 || p.incomingTransferUnits > 0)
    .slice(0, 10)
    .map((p) => ({
      name: `${p.facilityShortName.split(' ')[1]} · ${p.medicineName.split(' ')[0]}`,
      current: p.currentUsableStock,
      incoming: p.incomingTransferUnits,
      purchase: p.recommendedPurchaseQty,
    }));

  return (
    <div className="space-y-6">
      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          title="External Orders Needed"
          value={summary.procurementOrdersNeeded}
          subtitle="Lines requiring supplier purchase orders"
          icon={ShoppingCart}
          accent="red"
        />
        <KpiCard
          title="Recommended Purchase Qty"
          value={`${summary.totalProcurementUnits.toLocaleString()} units`}
          subtitle="Net of usable stock & incoming transfers"
          icon={CheckCircle}
          accent="navy"
        />
        <KpiCard
          title="Estimated Order Spend"
          value={`$${summary.totalProcurementCost.toLocaleString(undefined, {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}`}
          subtitle="Simulated unit cost projection"
          icon={DollarSign}
          accent="amber"
        />
        <KpiCard
          title="Offset by Redistribution"
          value={coveredCount}
          subtitle="Deficits solved without external PO"
          icon={ArrowLeftRight}
          accent="teal"
        />
      </div>

      {/* Chart */}
      {chartData.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
          <div className="mb-4">
            <h3 className="font-display text-base font-bold text-[#0F2942]">
              Stock Position Breakdown: On-Hand vs Incoming Transfers vs Purchase Needed
            </h3>
            <p className="text-xs text-slate-500">
              Shows how intra-network redistribution reduces external procurement quantities
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip
                  contentStyle={{ borderRadius: '10px', border: '1px solid #E2E8F0', fontSize: '12px' }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="current" name="Usable On-Hand" stackId="a" fill="#0F2942" />
                <Bar dataKey="incoming" name="Incoming Transfer" stackId="a" fill="#0D9488" />
                <Bar
                  dataKey="purchase"
                  name="Recommended Purchase"
                  stackId="a"
                  fill="#F59E0B"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search medicine, facility, or reasoning..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
        </div>
        <div className="flex items-center gap-2">
          {[
            { id: 'actionable', label: 'Orders & Transfers' },
            { id: 'purchase_only', label: 'Purchase Orders Only' },
            { id: 'all', label: 'All Inventory Lines' },
          ].map((f) => (
            <button
              key={f.id}
              onClick={() => setStatusFilter(f.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                statusFilter === f.id
                  ? 'bg-[#0F2942] text-white border-[#0F2942]'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Procurement Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        {filtered.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">
            No procurement lines match your current filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-4">Facility & Medicine</th>
                  <th className="py-3.5 px-4">Lead Demand + Safety</th>
                  <th className="py-3.5 px-4">Usable + Incoming</th>
                  <th className="py-3.5 px-4">Recommended Purchase</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Calculation Reasoning</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((item) => (
                  <tr key={`${item.facilityId}-${item.medicineId}`} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4 align-top">
                      <div className="font-semibold text-[#0F2942]">{item.medicineName}</div>
                      <div className="text-xs text-slate-500">{item.facilityShortName}</div>
                    </td>
                    <td className="py-3.5 px-4 align-top text-xs text-slate-600 font-mono-num">
                      <div>
                        LT ({item.leadTimeDays}d): <strong>{item.expectedLeadTimeDemand}</strong>
                      </div>
                      <div>
                        Safety ({item.safetyStockDays}d): <strong>{item.safetyStockUnits}</strong>
                      </div>
                      <div className="text-slate-400">Target: {item.targetOrderUpToUnits}</div>
                    </td>
                    <td className="py-3.5 px-4 align-top text-xs font-mono-num">
                      <div>On-hand: {item.currentUsableStock}</div>
                      <div className="text-teal-700 font-semibold">
                        +Transfer: {item.incomingTransferUnits}
                      </div>
                      <div className="text-slate-700 font-bold">
                        Net: {item.netStockPosition} {item.unit}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 align-top">
                      <div className="font-mono-num text-base font-bold text-[#0F2942]">
                        {item.recommendedPurchaseQty} {item.unit}
                      </div>
                      {item.recommendedPurchaseQty > 0 && (
                        <div className="text-xs text-slate-500 font-mono-num">
                          Est. ${item.estimatedOrderCost.toFixed(2)}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 align-top">
                      <StatusBadge status={item.procurementStatus} showDot />
                    </td>
                    <td className="py-3.5 px-4 align-top text-xs text-slate-600 max-w-md leading-relaxed">
                      {item.reasoning}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
