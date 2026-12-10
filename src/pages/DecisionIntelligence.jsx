import React from 'react';
import {
  BrainCircuit,
  AlertTriangle,
  ArrowLeftRight,
  ShoppingCart,
  ClockAlert,
  ArrowRight,
  Calculator,
  Sparkles,
  Download,
  Printer,
} from 'lucide-react';
import StatusBadge from '../components/StatusBadge';
import { api } from '../api';

export default function DecisionIntelligence({ data, onNavigate, onPrintPdf }) {
  const { decisionIntelligence } = data;
  const {
    headline,
    deterministicSummary,
    generatedSummary,
    shortageDrivers,
    medicineStrategyBriefs,
    expirySummary,
    prioritisedActions,
  } = decisionIntelligence;

  return (
    <div className="space-y-6">
      {/* Executive AI Brief with Explicit Deterministic vs Generated Separation */}
      <div className="bg-gradient-to-br from-[#0F2942] via-[#133352] to-[#0D5B63] rounded-2xl p-6 text-white shadow-sm space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-400/20 border border-teal-300/30 text-teal-200 text-xs font-semibold">
              <BrainCircuit className="w-4 h-4" />
              <span>AI Decision Intelligence · Transparent Synthesis</span>
            </div>
            <h2 className="font-display text-lg sm:text-xl font-bold leading-snug">
              {headline}
            </h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={api.exportCsvUrl}
              download
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold border border-white/15 transition"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </a>
            <button
              onClick={onPrintPdf}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-teal-400 hover:bg-teal-300 text-[#0F2942] text-xs font-semibold transition cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Save PDF Report</span>
            </button>
          </div>
        </div>

        {/* Two-column clarity: Deterministic Calculation vs Generated Explanation */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl bg-white/10 border border-white/15 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-teal-300 uppercase tracking-wider">
              <Calculator className="w-4 h-4" />
              <span>Deterministic Calculation Outputs</span>
            </div>
            {deterministicSummary && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs pt-1">
                <div>
                  <span className="text-slate-300 block text-[11px]">Critical / High</span>
                  <span className="font-mono-num font-bold text-sm">
                    {deterministicSummary.criticalStockouts} / {deterministicSummary.highStockouts}
                  </span>
                </div>
                <div>
                  <span className="text-slate-300 block text-[11px]">Transferable Qty</span>
                  <span className="font-mono-num font-bold text-sm text-teal-300">
                    {deterministicSummary.totalTransferableUnits} units
                  </span>
                </div>
                <div>
                  <span className="text-slate-300 block text-[11px]">External Purchase</span>
                  <span className="font-mono-num font-bold text-sm">
                    {deterministicSummary.totalProcurementUnits}u ($
                    {deterministicSummary.totalProcurementCost.toFixed(0)})
                  </span>
                </div>
                <div>
                  <span className="text-slate-300 block text-[11px]">FEFO Expiry Risk</span>
                  <span className="font-mono-num font-bold text-sm text-amber-300">
                    {deterministicSummary.totalProjectedUnusedUnits}u ($
                    {deterministicSummary.totalProjectedWasteValue.toFixed(0)})
                  </span>
                </div>
                <div className="col-span-2">
                  <span className="text-slate-300 block text-[11px]">Model Basis</span>
                  <span className="text-[11px] font-medium text-slate-100">
                    {deterministicSummary.algorithm}
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="p-4 rounded-xl bg-white/10 border border-white/15 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-300 uppercase tracking-wider">
              <Sparkles className="w-4 h-4" />
              <span>Generated Narrative Explanation</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-100 leading-relaxed">
              {generatedSummary?.narrative || headline}
            </p>
            <p className="text-[11px] text-slate-300">
              Source: {generatedSummary?.basis || 'Computed directly from deterministic metrics'}
            </p>
          </div>
        </div>
      </div>

      {/* Redistribution vs Procurement Strategy Matrix */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
        <div className="mb-4">
          <h3 className="font-display text-base font-bold text-[#0F2942]">
            Why Redistribution vs. External Procurement (Per-Medicine Strategy)
          </h3>
          <p className="text-xs text-slate-500">
            Separates deterministic network totals from generated operational rationale
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {medicineStrategyBriefs.map((brief) => (
            <div
              key={brief.medicineId}
              className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h4 className="font-display text-sm font-bold text-[#0F2942]">
                  {brief.medicineName}
                </h4>
                <StatusBadge status={brief.strategyType} />
              </div>

              <div className="flex flex-wrap items-center gap-3 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200/80 text-[11px] font-mono-num text-slate-700">
                <span className="font-bold text-[#0F2942]">CALC:</span>
                <span>
                  Stock: <strong>{brief.totalNetworkStock}</strong> {brief.unit}
                </span>
                <span>
                  Burn: <strong>{brief.totalNetworkDemand}</strong>/d
                </span>
                {brief.proposedTransferUnits > 0 && (
                  <span className="text-teal-700 font-semibold">
                    Transfer: {brief.proposedTransferUnits}
                  </span>
                )}
                {brief.recommendedPurchaseUnits > 0 && (
                  <span className="text-amber-700 font-semibold">
                    Procure: {brief.recommendedPurchaseUnits}
                  </span>
                )}
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">
                <span className="font-semibold text-teal-800">Explanation: </span>
                {brief.summary}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Shortage Root Causes + Expiry Summary */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4.5 h-4.5 text-red-600" />
              <h3 className="font-display text-base font-bold text-[#0F2942]">
                Affected Facilities & Shortage Drivers ({shortageDrivers.length})
              </h3>
            </div>
            <button
              onClick={() => onNavigate('stockout')}
              className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
            >
              View Predictions
            </button>
          </div>

          {shortageDrivers.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              No Critical or High shortages currently predicted.
            </p>
          ) : (
            <div className="space-y-3">
              {shortageDrivers.map((d) => (
                <div
                  key={`${d.facilityId}-${d.medicineId}`}
                  className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#0F2942]">
                      {d.medicineName} · {d.facilityShortName}
                    </span>
                    <StatusBadge status={d.riskLevel} showDot />
                  </div>
                  <div className="text-[11px] font-mono-num text-slate-500">
                    Stock: {d.usableStock} {d.unit} · Demand: {d.avgDailyDemand}/d · Cover:{' '}
                    {d.daysUntilStockout ?? 'N/A'}d vs {d.leadTimeDays}d lead time
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{d.explanation}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <ClockAlert className="w-4.5 h-4.5 text-amber-600" />
              <h3 className="font-display text-base font-bold text-[#0F2942]">
                FEFO Expiry & Waste Mitigation Brief
              </h3>
            </div>
            <button
              onClick={() => onNavigate('expiry')}
              className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
            >
              Inspect Batches
            </button>
          </div>

          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 mb-4">
            <strong>{expirySummary.nearExpiryCount}</strong> batch(es) require attention, with{' '}
            <strong>{expirySummary.totalProjectedUnusedUnits}</strong> units ($
            {expirySummary.totalProjectedWasteValue.toFixed(2)}) projected to expire unused under FEFO consumption.
          </div>

          <div className="space-y-2.5">
            {expirySummary.topItems.map((exp) => (
              <div
                key={exp.batchId}
                className="p-3 rounded-xl border border-slate-200 flex items-start justify-between gap-3"
              >
                <div>
                  <div className="text-xs font-bold text-[#0F2942]">
                    {exp.medicineName} ({exp.batchNumber}) · {exp.facilityShortName}
                  </div>
                  <div className="text-xs text-slate-600 mt-0.5">
                    Expires in {exp.daysUntilExpiry}d ({exp.expiryDate}) ·{' '}
                    <strong className="text-amber-700">
                      {exp.projectedUnusedUnits} {exp.unit} unused
                    </strong>
                  </div>
                  <div className="text-[11px] text-teal-700 font-semibold mt-1">
                    Action: {exp.recommendedAction}
                  </div>
                </div>
                <StatusBadge status={exp.expiryRisk} />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Ranked Critical Decisions Queue */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
        <div className="mb-4">
          <h3 className="font-display text-base font-bold text-[#0F2942]">
            Ranked Critical Decisions ({prioritisedActions.length})
          </h3>
          <p className="text-xs text-slate-500">
            Deterministically scored and ranked (#1..#{prioritisedActions.length}) by urgency, lead-time deficit, and waste avoidance
          </p>
        </div>

        <div className="space-y-3">
          {prioritisedActions.map((act) => (
            <div
              key={act.id}
              onClick={() => onNavigate(act.targetTab)}
              className="p-4 rounded-xl border border-slate-200 hover:border-teal-400 hover:bg-teal-50/30 transition cursor-pointer flex items-start justify-between gap-4"
            >
              <div className="space-y-1.5 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2 py-0.5 rounded-md bg-[#0F2942] text-white font-mono-num text-[11px] font-bold">
                    #{act.rank}
                  </span>
                  <StatusBadge status={act.priority} />
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600">
                    {act.category === 'Redistribution' && (
                      <ArrowLeftRight className="w-3.5 h-3.5 text-teal-600" />
                    )}
                    {act.category === 'Procurement' && (
                      <ShoppingCart className="w-3.5 h-3.5 text-amber-600" />
                    )}
                    {act.category === 'Expiry Mitigation' && (
                      <ClockAlert className="w-3.5 h-3.5 text-rose-600" />
                    )}
                    {act.category}
                  </span>
                  {act.affectedFacility && (
                    <span className="text-[11px] font-medium text-slate-500">
                      · {act.affectedFacility}
                    </span>
                  )}
                </div>
                <p className="text-sm font-bold text-[#0F2942]">{act.title}</p>
                <p className="text-xs text-slate-600 leading-relaxed">{act.detail}</p>
              </div>
              <button className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 text-[#0F2942] shrink-0">
                <span>Execute</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
