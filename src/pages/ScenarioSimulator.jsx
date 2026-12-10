import React, { useEffect, useState } from 'react';
import {
  Sliders,
  RotateCcw,
  ArrowRight,
  CheckCircle2,
  FlaskConical,
  TrendingUp,
} from 'lucide-react';
import StatusBadge from '../components/StatusBadge';
import { api } from '../api';

export default function ScenarioSimulator({ data, onDataUpdated, notify }) {
  const { stockoutPredictions = [], summary } = data;

  const [selectedInvId, setSelectedInvId] = useState(
    stockoutPredictions.find((p) => p.facilityId === 'fac-a' && p.medicineId === 'med-x')
      ?.inventoryId || stockoutPredictions[0]?.inventoryId || ''
  );

  const activeBaseline =
    stockoutPredictions.find((p) => p.inventoryId === selectedInvId) ||
    stockoutPredictions[0];

  const [stockQuantity, setStockQuantity] = useState(activeBaseline?.usableStock ?? 5);
  const [dailyDemand, setDailyDemand] = useState(activeBaseline?.avgDailyDemand ?? 2.5);
  const [leadTimeDays, setLeadTimeDays] = useState(activeBaseline?.leadTimeDays ?? 4);
  const [committedUnits, setCommittedUnits] = useState(activeBaseline?.committedUnits ?? 0);

  const [simResult, setSimResult] = useState(null);
  const [running, setRunning] = useState(false);
  const [applying, setApplying] = useState(false);

  // Sync sliders when changing target facility/medicine
  useEffect(() => {
    if (activeBaseline) {
      setStockQuantity(activeBaseline.usableStock);
      setDailyDemand(activeBaseline.avgDailyDemand);
      setLeadTimeDays(activeBaseline.leadTimeDays);
      setCommittedUnits(activeBaseline.committedUnits || 0);
      setSimResult(null);
    }
  }, [selectedInvId]);

  async function runSimulation(overridesArg) {
    if (!activeBaseline) return;
    setRunning(true);
    try {
      const payload = overridesArg || [
        {
          facilityId: activeBaseline.facilityId,
          medicineId: activeBaseline.medicineId,
          stockQuantity: Number(stockQuantity),
          dailyDemand: Number(dailyDemand),
          leadTimeDays: Number(leadTimeDays),
          committedUnits: Number(committedUnits),
        },
      ];
      const res = await api.simulateScenario(payload);
      setSimResult(res);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setRunning(false);
    }
  }

  function applyPreset(preset) {
    } else if (preset === 'med_x_transfer') {
      const targetA = stockoutPredictions.find(
        (p) => p.facilityId === 'fac-a' && p.medicineId === 'med-x'
      );
      if (targetA) {
        setSelectedInvId(targetA.inventoryId);
        setStockQuantity(40);
        setDailyDemand(targetA.avgDailyDemand);
        setLeadTimeDays(targetA.leadTimeDays);
        setCommittedUnits(0);
      }
      // Simulate post-transfer Medicine X state (A: 5+35=40, B: 100-35=65, C: 20) without mutating live data
      runSimulation([
        { facilityId: 'fac-a', medicineId: 'med-x', stockQuantity: 40 },
        { facilityId: 'fac-b', medicineId: 'med-x', stockQuantity: 65 },
        { facilityId: 'fac-c', medicineId: 'med-x', stockQuantity: 20 },
      ]);
    } else if (preset === 'surge_a') {
      const target = stockoutPredictions.find(
        (p) => p.facilityId === 'fac-a' && p.medicineId === 'med-x'
      );
      if (target) {
        setSelectedInvId(target.inventoryId);
        setStockQuantity(5);
        setDailyDemand(5);
        setLeadTimeDays(4);
        setCommittedUnits(0);
        runSimulation([
          {
            facilityId: target.facilityId,
            medicineId: target.medicineId,
            stockQuantity: 5,
            dailyDemand: 5,
            leadTimeDays: 4,
            committedUnits: 0,
          },
        ]);
      }
    } else if (preset === 'zero_burn') {
      setDailyDemand(0);
      runSimulation([
        {
          facilityId: activeBaseline.facilityId,
          medicineId: activeBaseline.medicineId,
          stockQuantity: Number(stockQuantity),
          dailyDemand: 0,
          leadTimeDays: Number(leadTimeDays),
          committedUnits: Number(committedUnits),
        },
      ]);
    } else if (preset === 'donor_committed') {
      const target = stockoutPredictions.find(
        (p) => p.facilityId === 'fac-b' && p.medicineId === 'med-x'
      );
      if (target) {
        setSelectedInvId(target.inventoryId);
        setStockQuantity(100);
        setDailyDemand(2);
        setLeadTimeDays(2);
        setCommittedUnits(45);
        runSimulation([
          {
            facilityId: target.facilityId,
            medicineId: target.medicineId,
            stockQuantity: 100,
            dailyDemand: 2,
            leadTimeDays: 2,
            committedUnits: 45,
          },
        ]);
      }
    }
  }

  async function handleApplyToLive() {
    if (!activeBaseline) return;
    setApplying(true);
    try {
      const primaryBatch = activeBaseline.batches[0];
      const payload = {
        avgDailyDemandOverride: Number(dailyDemand),
        committedUnits: Number(committedUnits),
      };
      if (primaryBatch) {
        const otherBatchesQty = activeBaseline.batches
          .slice(1)
          .reduce((s, b) => s + (b.isExpired ? 0 : b.quantity), 0);
        payload.batchId = primaryBatch.id;
        payload.quantity = Math.max(0, Number(stockQuantity) - otherBatchesQty);
      }
      const res = await api.updateInventory(activeBaseline.inventoryId, payload);
      onDataUpdated(res.dashboard);
      setSimResult(null);
      notify('Simulated stock & demand parameters committed to live inventory.', 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setApplying(false);
    }
  }

  const simulated = simResult?.simulated;
  const simTargetPred = simulated?.stockoutPredictions.find(
    (p) => p.inventoryId === activeBaseline?.inventoryId
  );
  const simTargetProc = simulated?.procurementPlan.find(
    (p) =>
      p.facilityId === activeBaseline?.facilityId &&
      p.medicineId === activeBaseline?.medicineId
  );

  const delta = (after, before) => {
    const d = after - before;
    if (d === 0) return '0';
    return d > 0 ? `+${d}` : `${d}`;
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-200 text-teal-800 text-xs font-semibold mb-1.5">
            <FlaskConical className="w-3.5 h-3.5" />
            <span>Non-Destructive What-If Engine</span>
          </div>
          <h2 className="font-display text-lg font-bold text-[#0F2942]">
            Supply Shock & Consumption Scenario Simulator
          </h2>
          <p className="text-xs text-slate-500">
            Adjust stock, daily demand, lead time, or committed reserve to stress-test deterministic stockouts, FEFO redistribution, and procurement impact.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => applyPreset('med_x_transfer')}
            className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-teal-600 text-white hover:bg-teal-700 cursor-pointer"
          >
            Medicine X Scenario (Simulate B→A Transfer)
          </button>
          <button
            onClick={() => applyPreset('surge_a')}
            className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-red-50 text-red-700 border border-red-200 hover:bg-red-100 cursor-pointer"
          >
            Preset: Fac A Demand Surge (5/d)
          </button>
          <button
            onClick={() => applyPreset('donor_committed')}
            className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 cursor-pointer"
          >
            Preset: Fac B High Committed Reserve
          </button>
          <button
            onClick={() => applyPreset('zero_burn')}
            className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200 hover:bg-slate-200 cursor-pointer"
          >
            Preset: Zero Consumption
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Controls Panel */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-5">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              Target Facility & Medicine
            </label>
            <select
              value={selectedInvId}
              onChange={(e) => setSelectedInvId(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-[#0F2942] bg-white"
            >
              {stockoutPredictions.map((p) => (
                <option key={p.inventoryId} value={p.inventoryId}>
                  {p.facilityShortName} — {p.medicineName} ({p.usableStock} {p.unit})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-xs font-semibold mb-1">
                <span className="text-slate-700">Simulated Usable Stock</span>
                <span className="font-mono-num text-[#0F2942]">
                  {stockQuantity} {activeBaseline?.unit}
                </span>
              </div>
              <input
                type="range"
                min="0"
                max={Math.max(250, (activeBaseline?.usableStock || 50) * 2)}
                value={stockQuantity}
                onChange={(e) => setStockQuantity(Number(e.target.value))}
                className="w-full accent-teal-600"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold mb-1">
                <span className="text-slate-700">Simulated Daily Consumption</span>
                <span className="font-mono-num text-[#0F2942]">
                  {dailyDemand} {activeBaseline?.unit}/day
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="15"
                step="0.5"
                value={dailyDemand}
                onChange={(e) => setDailyDemand(Number(e.target.value))}
                className="w-full accent-teal-600"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold mb-1">
                <span className="text-slate-700">Replenishment Lead Time</span>
                <span className="font-mono-num text-[#0F2942]">{leadTimeDays} days</span>
              </div>
              <input
                type="range"
                min="1"
                max="14"
                value={leadTimeDays}
                onChange={(e) => setLeadTimeDays(Number(e.target.value))}
                className="w-full accent-teal-600"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold mb-1">
                <span className="text-slate-700">Committed Reserve (Protected)</span>
                <span className="font-mono-num text-[#0F2942]">
                  {committedUnits} {activeBaseline?.unit}
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={committedUnits}
                onChange={(e) => setCommittedUnits(Number(e.target.value))}
                className="w-full accent-teal-600"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 flex flex-col gap-2">
            <button
              onClick={() => runSimulation()}
              disabled={running}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#0F2942] hover:bg-[#173a5c] text-white text-sm font-semibold transition cursor-pointer disabled:opacity-50"
            >
              <Sliders className="w-4 h-4 text-teal-300" />
              <span>{running ? 'Calculating...' : 'Run Deterministic Simulation'}</span>
            </button>

            <div className="flex gap-2">
              <button
                onClick={() => {
                  if (!activeBaseline) return;
                  setStockQuantity(activeBaseline.usableStock);
                  setDailyDemand(activeBaseline.avgDailyDemand);
                  setLeadTimeDays(activeBaseline.leadTimeDays);
                  setCommittedUnits(activeBaseline.committedUnits || 0);
                  setSimResult(null);
                }}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Sliders</span>
              </button>
              <button
                onClick={handleApplyToLive}
                disabled={applying}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-teal-50 border border-teal-200 text-xs font-semibold text-teal-800 hover:bg-teal-100 cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{applying ? 'Applying...' : 'Commit Live'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Simulation Output Panel */}
        <div className="xl:col-span-2 space-y-5">
          {!simulated ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center flex flex-col items-center justify-center h-full min-h-[320px]">
              <TrendingUp className="w-10 h-10 text-teal-600 mb-3" />
              <h3 className="font-display text-base font-bold text-[#0F2942]">
                Adjust Sliders & Run Simulation
              </h3>
              <p className="text-xs text-slate-500 max-w-md mt-1">
                See exact before-vs-after recalculations for stockout dates, risk classification, donor buffer protection, transfer feasibility, and net purchase orders.
              </p>
            </div>
          ) : (
            <>
              {/* Network Impact Delta Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-white rounded-2xl border border-slate-200 p-4">
                  <div className="text-[11px] font-semibold uppercase text-slate-500">
                    Critical Risks
                  </div>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="font-mono-num text-2xl font-bold text-[#0F2942]">
                      {simulated.summary.criticalShortageCount}
                    </span>
                    <span className="text-xs font-mono-num text-slate-500">
                      ({delta(simulated.summary.criticalShortageCount, summary.criticalShortageCount)})
                    </span>
                  </div>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-4">
                  <div className="text-[11px] font-semibold uppercase text-slate-500">
                    Transfer Units
                  </div>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="font-mono-num text-2xl font-bold text-teal-700">
                      {simulated.summary.totalTransferableUnits}
                    </span>
                    <span className="text-xs font-mono-num text-slate-500">
                      ({delta(simulated.summary.totalTransferableUnits, summary.totalTransferableUnits)})
                    </span>
                  </div>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-4">
                  <div className="text-[11px] font-semibold uppercase text-slate-500">
                    Procurement Qty
                  </div>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="font-mono-num text-2xl font-bold text-[#0F2942]">
                      {simulated.summary.totalProcurementUnits}
                    </span>
                    <span className="text-xs font-mono-num text-slate-500">
                      ({delta(simulated.summary.totalProcurementUnits, summary.totalProcurementUnits)})
                    </span>
                  </div>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-4">
                  <div className="text-[11px] font-semibold uppercase text-slate-500">
                    Procurement Spend
                  </div>
                  <div className="mt-1 font-mono-num text-xl font-bold text-[#0F2942]">
                    ${simulated.summary.totalProcurementCost.toFixed(0)}
                  </div>
                </div>
              </div>

              {/* Target Item Comparison */}
              {activeBaseline && simTargetPred && (
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-4">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <h3 className="font-display text-base font-bold text-[#0F2942]">
                        Recalculated Forecast: {simTargetPred.medicineName} at{' '}
                        {simTargetPred.facilityShortName}
                      </h3>
                      <p className="text-xs text-slate-500">
                        Side-by-side baseline vs simulated output
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={activeBaseline.riskLevel} />
                      <ArrowRight className="w-4 h-4 text-slate-400" />
                      <StatusBadge status={simTargetPred.riskLevel} showDot />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-slate-500">Days Until Stockout</div>
                      <div className="font-mono-num font-bold text-sm text-[#0F2942] mt-0.5">
                        {activeBaseline.daysUntilStockout ?? 'N/A'}d →{' '}
                        <span className="text-teal-700">
                          {simTargetPred.daysUntilStockout ?? 'N/A'}d
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Stockout Date: {simTargetPred.projectedStockoutDate ?? 'None (Zero/No Burn)'}
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-slate-500">Surplus / Deficit</div>
                      <div className="font-mono-num font-bold text-sm text-[#0F2942] mt-0.5">
                        {simTargetPred.surplusUnits > 0
                          ? `+${simTargetPred.surplusUnits} surplus`
                          : `${simTargetPred.shortageUnits} deficit`}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Buffer Target: {simTargetPred.targetHealthyUnits} + {simTargetPred.committedUnits} comm.
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-slate-500">Net Procurement Action</div>
                      <div className="font-mono-num font-bold text-sm text-[#0F2942] mt-0.5">
                        {simTargetProc?.recommendedPurchaseQty ?? 0} {simTargetPred.unit}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Status: {simTargetProc?.procurementStatus}
                      </div>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-teal-50/60 border border-teal-200 text-xs text-slate-700 leading-relaxed">
                    <strong className="text-[#0F2942]">Simulated Explanation:</strong>{' '}
                    {simTargetPred.explanation}
                  </div>
                </div>
              )}

              {/* Multi-Facility Baseline vs Simulated Table for Selected Medicine */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs overflow-hidden">
                <h4 className="font-display text-sm font-bold text-[#0F2942] mb-3">
                  Multi-Facility Comparison: {activeBaseline?.medicineName} (Live vs. Simulated)
                </h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                        <th className="py-2 px-3">Facility</th>
                        <th className="py-2 px-3">Live Stock (Risk)</th>
                        <th className="py-2 px-3">Simulated Stock (Risk)</th>
                        <th className="py-2 px-3">Simulated Cover</th>
                        <th className="py-2 px-3">Simulated Procurement</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {simulated.stockoutPredictions
                        .filter((p) => p.medicineId === activeBaseline?.medicineId)
                        .map((simRow) => {
                          const liveRow = stockoutPredictions.find(
                            (l) => l.inventoryId === simRow.inventoryId
                          );
                          const procRow = simulated.procurementPlan.find(
                            (pr) =>
                              pr.facilityId === simRow.facilityId &&
                              pr.medicineId === simRow.medicineId
                          );
                          return (
                            <tr key={simRow.inventoryId}>
                              <td className="py-2.5 px-3 font-semibold text-[#0F2942]">
                                {simRow.facilityShortName}
                              </td>
                              <td className="py-2.5 px-3 font-mono-num">
                                {liveRow?.usableStock ?? 0} {simRow.unit} ({liveRow?.riskLevel})
                              </td>
                              <td className="py-2.5 px-3 font-mono-num font-bold text-teal-800">
                                {simRow.usableStock} {simRow.unit} ({simRow.riskLevel})
                              </td>
                              <td className="py-2.5 px-3 font-mono-num">
                                {simRow.daysUntilStockout !== null
                                  ? `${simRow.daysUntilStockout}d`
                                  : simRow.demandStatus}
                              </td>
                              <td className="py-2.5 px-3 font-mono-num">
                                {procRow?.recommendedPurchaseQty ?? 0} {simRow.unit} (
                                {procRow?.procurementStatus})
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Recalculated Redistribution Proposals for Selected Medicine */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
                <h4 className="font-display text-sm font-bold text-[#0F2942] mb-3">
                  Simulated Redistribution Flows for {activeBaseline?.medicineName}
                </h4>
                {simulated.redistributionProposals.filter(
                  (p) => p.medicineId === activeBaseline?.medicineId
                ).length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No feasible redistribution proposals under these simulated parameters.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {simulated.redistributionProposals
                      .filter((p) => p.medicineId === activeBaseline?.medicineId)
                      .map((p) => (
                        <div
                          key={p.id}
                          className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <span className="font-semibold text-[#0F2942]">
                            {p.sourceFacilityName} → {p.destinationFacilityName}
                          </span>
                          <span className="font-mono-num font-bold text-teal-700">
                            Transfer {p.recommendedQty} {p.unit} ({p.transportHours}h transit)
                          </span>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
