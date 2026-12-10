import React, { useState } from 'react';
import {
  ArrowLeftRight,
  CheckCircle2,
  XCircle,
  Truck,
  ShieldCheck,
  Sparkles,
  History,
} from 'lucide-react';
import StatusBadge from '../components/StatusBadge';
import KpiCard from '../components/KpiCard';
import { api } from '../api';

export default function SmartRedistribution({ data, onDataUpdated, notify }) {
  const { redistributionProposals, transfers, summary } = data;
  const [busyId, setBusyId] = useState(null);

  const wasteSavedTotal = redistributionProposals.reduce(
    (s, p) => s + p.wasteAvoidedUnits,
    0
  );

  async function handleApprove(prop) {
    if (busyId) return;
    setBusyId(prop.id);
    try {
      const res = await api.approveTransfer({
        sourceFacilityId: prop.sourceFacilityId,
        destinationFacilityId: prop.destinationFacilityId,
        medicineId: prop.medicineId,
        quantity: prop.recommendedQty,
        proposalKey: prop.proposalKey,
        idempotencyKey: `${prop.proposalKey}::${prop.recommendedQty}::${prop.recipientCurrentStock}`,
        reasoning: prop.reasoning,
      });
      onDataUpdated(res.dashboard);
      notify(
        `Approved transfer of ${prop.recommendedQty} ${prop.unit} of ${prop.medicineName} (${prop.sourceFacilityName} → ${prop.destinationFacilityName}). Inventory updated.`,
        'success'
      );
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function handleReject(prop) {
    if (busyId) return;
    setBusyId(prop.id);
    try {
      const res = await api.rejectTransfer({
        sourceFacilityId: prop.sourceFacilityId,
        destinationFacilityId: prop.destinationFacilityId,
        medicineId: prop.medicineId,
        quantity: prop.recommendedQty,
        proposalKey: prop.proposalKey,
        reasoning: prop.reasoning,
        rejectionReason: 'Dismissed by supply administrator.',
      });
      onDataUpdated(res.dashboard);
      notify(`Rejected proposal for ${prop.medicineName}.`, 'info');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          title="Feasible Proposals"
          value={redistributionProposals.length}
          subtitle="Safe donor-to-deficit matches"
          icon={ArrowLeftRight}
          accent="teal"
        />
        <KpiCard
          title="Transferable Units"
          value={summary.totalTransferableUnits}
          subtitle="Respects donor safety stock & expiry"
          icon={ShieldCheck}
          accent="navy"
        />
        <KpiCard
          title="Expiry Waste Avoidable"
          value={`${wasteSavedTotal} units`}
          subtitle="Near-expiry surplus matched to demand"
          icon={Sparkles}
          accent="green"
        />
        <KpiCard
          title="Approved Transfers"
          value={summary.approvedTransfersCount}
          subtitle="Completed & reflected in inventory"
          icon={CheckCircle2}
          accent="green"
        />
      </div>

      {/* Proposals List */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-base font-bold text-[#0F2942]">
              Recommended Transfer Proposals
            </h2>
            <p className="text-xs text-slate-500">
              Approving a proposal atomically transfers eligible batches and updates all stockout & procurement calculations
            </p>
          </div>
        </div>

        {redistributionProposals.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
            <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
            <h3 className="font-display text-sm font-bold text-slate-800">
              No pending redistribution proposals
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Either all feasible intra-network transfers have been processed, or remaining deficits require external procurement.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {redistributionProposals.map((prop) => {
              const isBusy = busyId === prop.id;
              return (
                <div
                  key={prop.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs hover:border-teal-300 transition"
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    {/* Header & Badges */}
                    <div className="space-y-2 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={prop.recipientRiskLevel} showDot />
                        <span className="font-display text-base font-bold text-[#0F2942]">
                          {prop.medicineName}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-mono-num font-bold bg-[#0F2942] text-white">
                          Transfer {prop.recommendedQty} {prop.unit}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
                          <Truck className="w-3.5 h-3.5 text-teal-600" />
                          {prop.transportHours}h transit ({prop.transportDays}d)
                        </span>
                        {prop.wasteAvoidedUnits > 0 && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <Sparkles className="w-3 h-3" />
                            Saves {prop.wasteAvoidedUnits} near-expiry {prop.unit}
                          </span>
                        )}
                      </div>

                      {/* Source -> Destination Visual */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
                        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                            Source (Donor Surplus)
                          </div>
                          <div className="font-semibold text-sm text-[#0F2942] mt-0.5">
                            {prop.sourceFacilityName}
                          </div>
                          <div className="text-xs text-slate-600 mt-1 font-mono-num">
                            Current: <strong>{prop.donorCurrentStock}</strong> → After:{' '}
                            <strong className="text-teal-700">
                              {prop.donorCurrentStock - prop.recommendedQty} {prop.unit}
                            </strong>{' '}
                            ({prop.postTransferDonorDays ?? 'N/A'}d)
                          </div>
                        </div>

                        <div className="p-3 rounded-xl bg-teal-50/60 border border-teal-200/80 flex flex-col justify-center">
                          <div className="text-[11px] font-semibold uppercase tracking-wider text-teal-700">
                            Transfer Allocation
                          </div>
                          <div className="font-mono-num text-sm font-bold text-[#0F2942] mt-0.5">
                            {prop.recommendedQty} {prop.unit} of {prop.shortageQuantity} needed
                          </div>
                          <div className="text-xs text-slate-600 mt-1">
                            Donor safety buffer preserved ({prop.donorProtectedStock} {prop.unit})
                          </div>
                        </div>

                        <div className="p-3 rounded-xl bg-red-50/40 border border-red-200/70">
                          <div className="text-[11px] font-semibold uppercase tracking-wider text-red-700">
                            Destination (Shortage)
                          </div>
                          <div className="font-semibold text-sm text-[#0F2942] mt-0.5">
                            {prop.destinationFacilityName}
                          </div>
                          <div className="text-xs text-slate-600 mt-1 font-mono-num">
                            Current: <strong>{prop.recipientCurrentStock}</strong> (
                            {prop.recipientDaysRemaining ?? 'N/A'}d) → After:{' '}
                            <strong className="text-emerald-700">
                              {prop.recipientCurrentStock + prop.recommendedQty} {prop.unit}
                            </strong>{' '}
                            ({prop.postTransferRecipientDays ?? 'N/A'}d)
                          </div>
                        </div>
                      </div>

                      {/* Reasoning */}
                      <p className="text-xs text-slate-600 leading-relaxed pt-1">
                        <strong className="text-[#0F2942]">AI Transfer Reasoning:</strong>{' '}
                        {prop.reasoning}
                      </p>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex sm:flex-row lg:flex-col gap-2 shrink-0">
                      <button
                        onClick={() => handleApprove(prop)}
                        disabled={isBusy}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shadow-xs transition disabled:opacity-50 cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>{isBusy ? 'Processing...' : 'Approve Transfer'}</span>
                      </button>
                      <button
                        onClick={() => handleReject(prop)}
                        disabled={isBusy}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold transition disabled:opacity-50 cursor-pointer"
                      >
                        <XCircle className="w-4 h-4 text-slate-500" />
                        <span>Reject</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Transfer Decision History */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
          <History className="w-4 h-4 text-teal-600" />
          <h3 className="font-display text-sm font-bold text-[#0F2942]">
            Transfer Audit Log ({transfers.length})
          </h3>
        </div>
        {transfers.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500">
            No transfer approvals or rejections recorded yet in this session. Approve or reject a proposal above to test live inventory updates.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Medicine</th>
                  <th className="py-3 px-4">Route</th>
                  <th className="py-3 px-4">Quantity</th>
                  <th className="py-3 px-4">Batches / Note</th>
                  <th className="py-3 px-4">Decided At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {transfers.map((tr) => (
                  <tr key={tr.id}>
                    <td className="py-3 px-4">
                      <StatusBadge status={tr.status} />
                    </td>
                    <td className="py-3 px-4 font-semibold text-[#0F2942]">{tr.medicineName}</td>
                    <td className="py-3 px-4 text-slate-700">
                      {tr.sourceFacilityName} → {tr.destinationFacilityName}
                    </td>
                    <td className="py-3 px-4 font-mono-num font-bold">
                      {tr.quantity} {tr.unit}
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {tr.batchesMoved
                        ? tr.batchesMoved
                            .map((b) => `${b.batchNumber} (${b.quantity}, exp ${b.expiryDate})`)
                            .join(', ')
                        : tr.rejectionReason}
                    </td>
                    <td className="py-3 px-4 font-mono-num text-slate-500">
                      {new Date(tr.decidedAt).toLocaleString()}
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
