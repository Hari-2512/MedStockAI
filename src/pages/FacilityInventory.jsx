import React, { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  Building2,
  Edit3,
  PackagePlus,
  Trash2,
  X,
  TrendingUp,
} from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, Tooltip } from 'recharts';
import StatusBadge from '../components/StatusBadge';
import { api } from '../api';

export default function FacilityInventory({ data, onDataUpdated, notify }) {
  const { facilities, medicines, stockoutPredictions } = data;

  const [search, setSearch] = useState('');
  const [facilityFilter, setFacilityFilter] = useState('all');
  const [riskFilter, setRiskFilter] = useState('all');

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editRecord, setEditRecord] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Add inventory / medicine form state
  const [addMode, setAddMode] = useState('existing'); // 'existing' | 'new_medicine'
  const [addForm, setAddForm] = useState({
    facilityId: facilities[0]?.id || 'fac-a',
    medicineId: medicines[0]?.id || 'med-x',
    batchNumber: '',
    quantity: 25,
    expiryDate: new Date(Date.now() + 150 * 86400000).toISOString().slice(0, 10),
    dailyDemand: 2,
    newMedName: '',
    newMedGeneric: '',
    newMedCategory: 'Essential Medicine',
    newMedUnit: 'units',
    newMedSafetyDays: 5,
    newMedCost: 5.0,
  });

  // Edit stock form state
  const [editTab, setEditTab] = useState('batches'); // 'batches' | 'add_batch' | 'consume'
  const [batchEdits, setBatchEdits] = useState({});
  const [newBatchForm, setNewBatchForm] = useState({
    batchNumber: '',
    quantity: 20,
    expiryDate: new Date(Date.now() + 180 * 86400000).toISOString().slice(0, 10),
  });
  const [consumeUnits, setConsumeUnits] = useState(2);
  const [demandOverride, setDemandOverride] = useState('');
  const [committedEdit, setCommittedEdit] = useState('0');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return stockoutPredictions.filter((rec) => {
      if (facilityFilter !== 'all' && rec.facilityId !== facilityFilter) return false;
      if (riskFilter !== 'all' && rec.riskLevel !== riskFilter) return false;
      if (!q) return true;
      const inBatches = rec.batches.some((b) => b.batchNumber.toLowerCase().includes(q));
      return (
        rec.medicineName.toLowerCase().includes(q) ||
        rec.genericName.toLowerCase().includes(q) ||
        rec.facilityName.toLowerCase().includes(q) ||
        rec.category.toLowerCase().includes(q) ||
        inBatches
      );
    });
  }, [stockoutPredictions, search, facilityFilter, riskFilter]);

  function openEditModal(record) {
    setEditRecord(record);
    setEditTab('batches');
    const initialEdits = {};
    record.batches.forEach((b) => {
      initialEdits[b.id] = { quantity: b.quantity, expiryDate: b.expiryDate };
    });
    setBatchEdits(initialEdits);
    setDemandOverride(String(record.avgDailyDemand));
    setCommittedEdit(String(record.committedUnits || 0));
    setConsumeUnits(Math.max(1, Math.round(record.avgDailyDemand) || 1));
    setNewBatchForm({
      batchNumber: `${record.medicineCode.replace('MED-', '')}-${Math.floor(100 + Math.random() * 899)}`,
      quantity: 30,
      expiryDate: new Date(Date.now() + 180 * 86400000).toISOString().slice(0, 10),
    });
  }

  async function handleAddSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        facilityId: addForm.facilityId,
        batchNumber: addForm.batchNumber.trim() || `BAT-${Date.now().toString().slice(-5)}`,
        quantity: Number(addForm.quantity),
        expiryDate: addForm.expiryDate,
        dailyDemand: Number(addForm.dailyDemand),
      };
      if (addMode === 'existing') {
        payload.medicineId = addForm.medicineId;
      } else {
        payload.newMedicine = {
          name: addForm.newMedName,
          genericName: addForm.newMedGeneric || addForm.newMedName,
          category: addForm.newMedCategory,
          unit: addForm.newMedUnit,
          safetyStockDays: Number(addForm.newMedSafetyDays),
          unitCost: Number(addForm.newMedCost),
        };
      }
      const res = await api.addInventory(payload);
      onDataUpdated(res.dashboard);
      setAddModalOpen(false);
      notify('Inventory record added and supply intelligence recalculated.', 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSaveBatchEdit(batchId) {
    if (!editRecord) return;
    setSubmitting(true);
    try {
      const vals = batchEdits[batchId];
      const res = await api.updateInventory(editRecord.inventoryId, {
        batchId,
        quantity: Number(vals.quantity),
        expiryDate: vals.expiryDate,
      });
      onDataUpdated(res.dashboard);
      const updated = res.dashboard.stockoutPredictions.find(
        (p) => p.inventoryId === editRecord.inventoryId
      );
      if (updated) openEditModal(updated);
      notify('Batch stock updated.', 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRemoveBatch(batchId) {
    if (!editRecord) return;
    setSubmitting(true);
    try {
      const res = await api.updateInventory(editRecord.inventoryId, { removeBatchId: batchId });
      onDataUpdated(res.dashboard);
      const updated = res.dashboard.stockoutPredictions.find(
        (p) => p.inventoryId === editRecord.inventoryId
      );
      if (updated) openEditModal(updated);
      else setEditRecord(null);
      notify('Batch removed from active inventory.', 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAddBatchToRecord(e) {
    e.preventDefault();
    if (!editRecord) return;
    setSubmitting(true);
    try {
      const res = await api.updateInventory(editRecord.inventoryId, {
        newBatch: {
          batchNumber: newBatchForm.batchNumber,
          quantity: Number(newBatchForm.quantity),
          expiryDate: newBatchForm.expiryDate,
        },
      });
      onDataUpdated(res.dashboard);
      setEditRecord(null);
      notify('New batch added to facility stock.', 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRecordConsumption(e) {
    e.preventDefault();
    if (!editRecord) return;
    setSubmitting(true);
    try {
      const res = await api.updateInventory(editRecord.inventoryId, {
        recordConsumptionUnits: Number(consumeUnits),
      });
      onDataUpdated(res.dashboard);
      setEditRecord(null);
      notify(`Recorded ${consumeUnits} ${editRecord.unit} consumption with FIFO deduction.`, 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUpdateDemandBaseline(e) {
    e.preventDefault();
    if (!editRecord) return;
    setSubmitting(true);
    try {
      const res = await api.updateInventory(editRecord.inventoryId, {
        avgDailyDemandOverride: Number(demandOverride),
      });
      onDataUpdated(res.dashboard);
      setEditRecord(null);
      notify('Daily demand baseline updated.', 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUpdateCommitted(e) {
    e.preventDefault();
    if (!editRecord) return;
    setSubmitting(true);
    try {
      const res = await api.updateInventory(editRecord.inventoryId, {
        committedUnits: Number(committedEdit),
      });
      onDataUpdated(res.dashboard);
      setEditRecord(null);
      notify('Committed reserve updated and protected from transfers.', 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Facility Summary Cards (Click to filter) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {facilities.map((fac) => {
          const items = stockoutPredictions.filter((p) => p.facilityId === fac.id);
          const totalUnits = items.reduce((s, i) => s + i.usableStock, 0);
          const atRisk = items.filter(
            (i) => i.riskLevel === 'Critical' || i.riskLevel === 'High'
          ).length;
          const isSelected = facilityFilter === fac.id;

          return (
            <button
              key={fac.id}
              onClick={() => setFacilityFilter(isSelected ? 'all' : fac.id)}
              className={`text-left bg-white rounded-2xl border p-4 transition-all cursor-pointer ${
                isSelected
                  ? 'border-teal-500 ring-2 ring-teal-500/20 shadow-sm'
                  : 'border-slate-200 hover:border-teal-300'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-lg bg-[#0F2942]/5 text-[#0F2942]">
                    <Building2 className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-[11px] font-mono-num font-semibold text-teal-700">
                      {fac.code} · {fac.region}
                    </span>
                    <h3 className="font-display text-sm font-bold text-[#0F2942] leading-tight">
                      {fac.shortName}
                    </h3>
                  </div>
                </div>
                {atRisk > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-red-50 text-red-700 border border-red-200">
                    {atRisk} Risk
                  </span>
                )}
              </div>
              <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
                <span>
                  Stock: <strong className="text-[#0F2942] font-mono-num">{totalUnits}</strong> units
                </span>
                <span>
                  Lead time: <strong className="text-[#0F2942] font-mono-num">{fac.leadTimeDays}d</strong>
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Controls Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search medicine, generic, facility, or batch #..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500"
            />
          </div>

          <select
            value={facilityFilter}
            onChange={(e) => setFacilityFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500/30"
          >
            <option value="all">All Facilities</option>
            {facilities.map((f) => (
              <option key={f.id} value={f.id}>
                {f.shortName}
              </option>
            ))}
          </select>

          <select
            value={riskFilter}
            onChange={(e) => setRiskFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500/30"
          >
            <option value="all">All Risk Levels</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>

          <button
            onClick={() => setSearch('Medicine X')}
            className="px-3 py-2 rounded-xl text-xs font-semibold bg-teal-50 text-teal-800 border border-teal-200 hover:bg-teal-100 transition cursor-pointer"
          >
            Scenario: Medicine X
          </button>
        </div>

        <button
          onClick={() => {
            setAddForm((prev) => ({
              ...prev,
              batchNumber: `BAT-${Math.floor(1000 + Math.random() * 8999)}`,
            }));
            setAddModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F2942] hover:bg-[#173a5c] text-white text-sm font-semibold shadow-xs transition cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Add Medicine / Stock</span>
        </button>
      </div>

      {/* Inventory Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        {filtered.length === 0 ? (
          <div className="py-14 text-center text-slate-500">
            <p className="text-sm font-semibold text-slate-700">No inventory records match your filters</p>
            <button
              onClick={() => {
                setSearch('');
                setFacilityFilter('all');
                setRiskFilter('all');
              }}
              className="mt-2 text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
            >
              Clear all filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-4">Facility</th>
                  <th className="py-3.5 px-4">Medicine</th>
                  <th className="py-3.5 px-4">Usable Stock</th>
                  <th className="py-3.5 px-4">Batches & Expiry</th>
                  <th className="py-3.5 px-4">14d Consumption Trend</th>
                  <th className="py-3.5 px-4">Risk Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((rec) => (
                  <tr key={rec.inventoryId} className="hover:bg-slate-50/70 transition">
                    <td className="py-3.5 px-4 align-top">
                      <div className="font-semibold text-[#0F2942]">{rec.facilityShortName}</div>
                      <div className="text-xs text-slate-500">Lead time: {rec.leadTimeDays} days</div>
                    </td>
                    <td className="py-3.5 px-4 align-top">
                      <div className="font-semibold text-slate-900">{rec.medicineName}</div>
                      <div className="text-xs text-slate-500">
                        {rec.genericName} · <span className="text-teal-700">{rec.category}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 align-top">
                      <div className="font-mono-num text-base font-bold text-[#0F2942]">
                        {rec.usableStock}{' '}
                        <span className="text-xs font-normal text-slate-500">{rec.unit}</span>
                      </div>
                      {rec.committedUnits > 0 && (
                        <div className="text-[11px] text-teal-700 font-semibold font-mono-num">
                          {rec.committedUnits} committed reserve
                        </div>
                      )}
                      {rec.expiredStock > 0 && (
                        <span className="text-[11px] text-rose-600 font-semibold">
                          +{rec.expiredStock} expired
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 align-top">
                      <div className="space-y-1">
                        {rec.batches.map((b) => (
                          <div
                            key={b.id}
                            className={`inline-flex items-center gap-2 px-2 py-0.5 rounded-md text-xs mr-1.5 mb-1 border ${
                              b.isExpired
                                ? 'bg-rose-50 border-rose-200 text-rose-800'
                                : b.daysUntilExpiry <= 30
                                ? 'bg-amber-50 border-amber-200 text-amber-800'
                                : 'bg-slate-50 border-slate-200 text-slate-700'
                            }`}
                          >
                            <span className="font-mono-num font-semibold">{b.batchNumber}</span>
                            <span>·</span>
                            <span className="font-mono-num">{b.quantity}</span>
                            <span className="text-[11px] opacity-80">
                              ({b.isExpired ? 'Expired' : `${b.daysUntilExpiry}d`} · {b.expiryDate})
                            </span>
                          </div>
                        ))}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 align-top">
                      <div className="flex items-center gap-3">
                        <div className="w-24 h-10">
                          <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={rec.consumptionHistory}>
                              <Tooltip
                                contentStyle={{ fontSize: '11px', borderRadius: '8px', padding: '4px 8px' }}
                                formatter={(v) => [`${v} ${rec.unit}`, 'Used']}
                              />
                              <Area
                                type="monotone"
                                dataKey="unitsUsed"
                                stroke="#0D9488"
                                fill="#99F6E4"
                                strokeWidth={1.8}
                              />
                            </AreaChart>
                          </ResponsiveContainer>
                        </div>
                        <div className="text-xs">
                          <div className="font-mono-num font-semibold text-slate-800">
                            {rec.avgDailyDemand}/day
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {rec.daysUntilStockout !== null ? `${rec.daysUntilStockout}d left` : 'No burn'}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 align-top">
                      <StatusBadge status={rec.riskLevel} showDot />
                    </td>
                    <td className="py-3.5 px-4 align-top text-right">
                      <button
                        onClick={() => openEditModal(rec)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#0F2942] bg-slate-100 hover:bg-teal-50 hover:text-teal-800 border border-slate-200 transition cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Manage Stock</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal: Add Medicine / Inventory */}
      {addModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2">
                <PackagePlus className="w-5 h-5 text-teal-600" />
                <h3 className="font-display text-base font-bold text-[#0F2942]">
                  Add Medicine & Inventory Batch
                </h3>
              </div>
              <button
                onClick={() => setAddModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200/60"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => setAddMode('existing')}
                  className={`py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    addMode === 'existing' ? 'bg-white text-[#0F2942] shadow-2xs' : 'text-slate-600'
                  }`}
                >
                  Existing Medicine
                </button>
                <button
                  type="button"
                  onClick={() => setAddMode('new_medicine')}
                  className={`py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    addMode === 'new_medicine' ? 'bg-white text-[#0F2942] shadow-2xs' : 'text-slate-600'
                  }`}
                >
                  New Medicine + Stock
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Target Healthcare Facility
                </label>
                <select
                  value={addForm.facilityId}
                  onChange={(e) => setAddForm({ ...addForm, facilityId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                >
                  {facilities.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>

              {addMode === 'existing' ? (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Medicine
                  </label>
                  <select
                    value={addForm.medicineId}
                    onChange={(e) => setAddForm({ ...addForm, medicineId: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  >
                    {medicines.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.genericName})
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Medicine Name *
                    </label>
                    <input
                      required
                      type="text"
                      placeholder="e.g. Azithromycin 250mg"
                      value={addForm.newMedName}
                      onChange={(e) => setAddForm({ ...addForm, newMedName: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Category
                    </label>
                    <input
                      type="text"
                      value={addForm.newMedCategory}
                      onChange={(e) => setAddForm({ ...addForm, newMedCategory: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Unit (e.g. vials, packs)
                    </label>
                    <input
                      required
                      type="text"
                      value={addForm.newMedUnit}
                      onChange={(e) => setAddForm({ ...addForm, newMedUnit: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Safety Stock (Days)
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={addForm.newMedSafetyDays}
                      onChange={(e) => setAddForm({ ...addForm, newMedSafetyDays: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Unit Cost ($)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0.1"
                      value={addForm.newMedCost}
                      onChange={(e) => setAddForm({ ...addForm, newMedCost: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Batch Number *
                  </label>
                  <input
                    required
                    type="text"
                    value={addForm.batchNumber}
                    onChange={(e) => setAddForm({ ...addForm, batchNumber: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Quantity *
                  </label>
                  <input
                    required
                    type="number"
                    min="1"
                    value={addForm.quantity}
                    onChange={(e) => setAddForm({ ...addForm, quantity: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Expiry Date *
                  </label>
                  <input
                    required
                    type="date"
                    value={addForm.expiryDate}
                    onChange={(e) => setAddForm({ ...addForm, expiryDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Est. Daily Demand (units/day)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={addForm.dailyDemand}
                    onChange={(e) => setAddForm({ ...addForm, dailyDemand: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono-num"
                  />
                </div>
              </div>

              <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl text-sm font-semibold bg-teal-600 hover:bg-teal-700 text-white disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'Saving...' : 'Save Inventory'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Edit / Manage Stock & Consumption */}
      {editRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div>
                <h3 className="font-display text-base font-bold text-[#0F2942]">
                  {editRecord.medicineName} · {editRecord.facilityShortName}
                </h3>
                <p className="text-xs text-slate-500">
                  Usable: {editRecord.usableStock} {editRecord.unit} · Avg demand:{' '}
                  {editRecord.avgDailyDemand}/day
                </p>
              </div>
              <button
                onClick={() => setEditRecord(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200/60"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-xl">
                {[
                  { id: 'batches', label: 'Edit Batches' },
                  { id: 'add_batch', label: 'Receive Batch' },
                  { id: 'consume', label: 'Dispense / Demand' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setEditTab(t.id)}
                    className={`py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      editTab === t.id ? 'bg-white text-[#0F2942] shadow-2xs' : 'text-slate-600'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {editTab === 'batches' && (
                <div className="space-y-3">
                  {editRecord.batches.map((b) => (
                    <div
                      key={b.id}
                      className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono-num text-xs font-bold text-[#0F2942]">
                          Batch {b.batchNumber}
                        </span>
                        <span className="text-xs text-slate-500">
                          {b.isExpired ? 'Expired' : `${b.daysUntilExpiry} days left`}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Quantity ({editRecord.unit})
                          </label>
                          <input
                            type="number"
                            min="0"
                            value={batchEdits[b.id]?.quantity ?? b.quantity}
                            onChange={(e) =>
                              setBatchEdits({
                                ...batchEdits,
                                [b.id]: { ...batchEdits[b.id], quantity: e.target.value },
                              })
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-sm font-mono-num"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Expiry Date
                          </label>
                          <input
                            type="date"
                            value={batchEdits[b.id]?.expiryDate ?? b.expiryDate}
                            onChange={(e) =>
                              setBatchEdits({
                                ...batchEdits,
                                [b.id]: { ...batchEdits[b.id], expiryDate: e.target.value },
                              })
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-sm font-mono-num"
                          />
                        </div>
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <button
                          type="button"
                          onClick={() => handleRemoveBatch(b.id)}
                          disabled={submitting}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove Batch</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveBatchEdit(b.id)}
                          disabled={submitting}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#0F2942] hover:bg-[#173a5c] text-white cursor-pointer"
                        >
                          Update Batch
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {editTab === 'add_batch' && (
                <form onSubmit={handleAddBatchToRecord} className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      New Batch Number
                    </label>
                    <input
                      required
                      type="text"
                      value={newBatchForm.batchNumber}
                      onChange={(e) =>
                        setNewBatchForm({ ...newBatchForm, batchNumber: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono-num"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Quantity ({editRecord.unit})
                      </label>
                      <input
                        required
                        type="number"
                        min="1"
                        value={newBatchForm.quantity}
                        onChange={(e) =>
                          setNewBatchForm({ ...newBatchForm, quantity: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono-num"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Expiry Date
                      </label>
                      <input
                        required
                        type="date"
                        value={newBatchForm.expiryDate}
                        onChange={(e) =>
                          setNewBatchForm({ ...newBatchForm, expiryDate: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono-num"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-2.5 rounded-xl text-sm font-semibold bg-teal-600 hover:bg-teal-700 text-white cursor-pointer"
                  >
                    Add Batch to Inventory
                  </button>
                </form>
              )}

              {editTab === 'consume' && (
                <div className="space-y-5">
                  <form
                    onSubmit={handleRecordConsumption}
                    className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3"
                  >
                    <div className="flex items-center gap-2 text-xs font-bold text-[#0F2942]">
                      <TrendingUp className="w-4 h-4 text-teal-600" />
                      <span>Record Dispensed Usage (FEFO Stock Deduction)</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="1"
                        value={consumeUnits}
                        onChange={(e) => setConsumeUnits(e.target.value)}
                        className="flex-1 px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm font-mono-num"
                      />
                      <button
                        type="submit"
                        disabled={submitting}
                        className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#0F2942] hover:bg-[#173a5c] text-white cursor-pointer"
                      >
                        Dispense {editRecord.unit}
                      </button>
                    </div>
                  </form>

                  <form
                    onSubmit={handleUpdateDemandBaseline}
                    className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3"
                  >
                    <div className="text-xs font-bold text-[#0F2942]">
                      Adjust Daily Consumption Baseline ({editRecord.unit}/day)
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        value={demandOverride}
                        onChange={(e) => setDemandOverride(e.target.value)}
                        className="flex-1 px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm font-mono-num"
                      />
                      <button
                        type="submit"
                        disabled={submitting}
                        className="px-4 py-2 rounded-xl text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white cursor-pointer"
                      >
                        Update Demand Rate
                      </button>
                    </div>
                  </form>

                  <form
                    onSubmit={handleUpdateCommitted}
                    className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3"
                  >
                    <div className="text-xs font-bold text-[#0F2942]">
                      Committed / Reserved Inventory ({editRecord.unit})
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="0"
                        value={committedEdit}
                        onChange={(e) => setCommittedEdit(e.target.value)}
                        className="flex-1 px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm font-mono-num"
                      />
                      <button
                        type="submit"
                        disabled={submitting}
                        className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#0F2942] hover:bg-[#173a5c] text-white cursor-pointer"
                      >
                        Set Reserve
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
