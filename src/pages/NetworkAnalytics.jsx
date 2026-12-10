import React from 'react';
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
import FacilityNetworkMap from '../components/FacilityNetworkMap';
import StatusBadge from '../components/StatusBadge';

export default function NetworkAnalytics({ data, onNavigate }) {
  const {
    facilityComparison = [],
    redistributionProposals = [],
    stockoutPredictions = [],
    medicines = [],
    transportMatrix = {},
  } = data;

  const comparisonChartData = facilityComparison.map((fc) => ({
    name: fc.code,
    usable: fc.totalUsableStock,
    surplus: fc.surplusUnits,
    shortage: fc.shortageUnits,
    committed: fc.committedUnits,
  }));

  const lookupCell = (facilityId, medicineId) =>
    stockoutPredictions.find(
      (p) => p.facilityId === facilityId && p.medicineId === medicineId
    );

  return (
    <div className="space-y-6">
      {/* Interactive Healthcare Facility Network Visualisation */}
      <FacilityNetworkMap
        facilityComparison={facilityComparison}
        redistributionProposals={redistributionProposals}
        stockoutPredictions={stockoutPredictions}
        medicines={medicines}
        transportMatrix={transportMatrix}
        onNavigate={onNavigate}
      />

      {/* Facility-Level Comparison Chart + Table */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
          <div className="mb-4">
            <h3 className="font-display text-base font-bold text-[#0F2942]">
              Facility Stock & Buffer Comparison
            </h3>
            <p className="text-xs text-slate-500">
              Total usable units vs surplus, deficit & committed reserve
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={comparisonChartData} margin={{ top: 10, right: 10, left: -10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip
                  contentStyle={{ borderRadius: '10px', border: '1px solid #E2E8F0', fontSize: '12px' }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="usable" name="Usable" fill="#0F2942" radius={[3, 3, 0, 0]} />
                <Bar dataKey="surplus" name="Surplus" fill="#0D9488" radius={[3, 3, 0, 0]} />
                <Bar dataKey="shortage" name="Deficit" fill="#DC2626" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="xl:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h3 className="font-display text-base font-bold text-[#0F2942]">
              Facility-Level Supply Performance Matrix
            </h3>
            <p className="text-xs text-slate-500">
              Side-by-side comparison of consumption burn rate, coverage, expiry exposure, and transfer flow
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Facility</th>
                  <th className="py-3 px-4">Usable (Committed)</th>
                  <th className="py-3 px-4">Burn / Avg Cover</th>
                  <th className="py-3 px-4">Lead Time</th>
                  <th className="py-3 px-4">Risks (Crit/High)</th>
                  <th className="py-3 px-4">Expiry Risk</th>
                  <th className="py-3 px-4">Net Flow</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {facilityComparison.map((fc) => (
                  <tr key={fc.facilityId} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-[#0F2942]">{fc.shortName}</div>
                      <div className="text-[11px] text-slate-500">
                        {fc.type} · {fc.bedCount} beds
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono-num">
                      <span className="font-bold text-[#0F2942]">{fc.totalUsableStock}</span>{' '}
                      {fc.committedUnits > 0 && (
                        <span className="text-slate-500">({fc.committedUnits} res.)</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-mono-num">
                      <div>{fc.avgDailyBurn} u/day</div>
                      <div className="text-slate-500">
                        {fc.avgCoverageDays !== null ? `${fc.avgCoverageDays}d avg` : 'N/A'}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono-num font-semibold">
                      {fc.leadTimeDays} days
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="font-mono-num font-bold text-red-600">{fc.criticalCount}</span>{' '}
                      /{' '}
                      <span className="font-mono-num font-bold text-orange-600">{fc.highCount}</span>
                    </td>
                    <td className="py-3.5 px-4 font-mono-num">
                      {fc.nearExpiryUnusedUnits > 0 ? (
                        <span className="text-amber-700 font-semibold">
                          {fc.nearExpiryUnusedUnits}u (${fc.nearExpiryRiskValue.toFixed(0)})
                        </span>
                      ) : (
                        <span className="text-emerald-700">None</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-mono-num">
                      {fc.inboundTransferUnits > 0 && (
                        <span className="text-teal-700 font-semibold mr-2">
                          +{fc.inboundTransferUnits} in
                        </span>
                      )}
                      {fc.outboundTransferUnits > 0 && (
                        <span className="text-slate-700 font-semibold">
                          -{fc.outboundTransferUnits} out
                        </span>
                      )}
                      {fc.inboundTransferUnits === 0 && fc.outboundTransferUnits === 0 && (
                        <span className="text-slate-400">Balanced</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Medicine-by-Facility Coverage Matrix */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h3 className="font-display text-base font-bold text-[#0F2942]">
            Cross-Facility Medicine Coverage Heatmap
          </h3>
          <p className="text-xs text-slate-500">
            Usable units, days of cover, and risk status for every medicine across all facilities
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Medicine</th>
                {facilityComparison.map((fc) => (
                  <th key={fc.facilityId} className="py-3 px-4">
                    {fc.code} ({fc.region})
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {medicines.map((med) => (
                <tr key={med.id} className="hover:bg-slate-50/50">
                  <td className="py-3.5 px-4">
                    <div className="font-bold text-[#0F2942]">{med.name}</div>
                    <div className="text-[11px] text-slate-500">{med.category}</div>
                  </td>
                  {facilityComparison.map((fc) => {
                    const cell = lookupCell(fc.facilityId, med.id);
                    if (!cell) {
                      return (
                        <td key={fc.facilityId} className="py-3.5 px-4 text-slate-400">
                          Not stocked
                        </td>
                      );
                    }
                    return (
                      <td key={fc.facilityId} className="py-3.5 px-4">
                        <div className="flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-50 border border-slate-200/70">
                          <div>
                            <div className="font-mono-num font-bold text-[#0F2942]">
                              {cell.usableStock} {cell.unit}
                            </div>
                            <div className="text-[11px] text-slate-500 font-mono-num">
                              {cell.daysUntilStockout !== null
                                ? `${cell.daysUntilStockout}d cover`
                                : cell.demandStatus}
                            </div>
                          </div>
                          <StatusBadge status={cell.riskLevel} />
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
