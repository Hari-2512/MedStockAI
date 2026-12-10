import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { DEFAULT_STORE_PATH, readStore, resetStore, writeStore } from './store.js';
import { computeFullIntelligence, diffDays } from './intelligence.js';
import { addDaysISO, todayISO } from './data/seed.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.resolve(__dirname, '..', 'dist');

export function createApp({ storePath = DEFAULT_STORE_PATH, asOfDateProvider = todayISO } = {}) {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  const getAsOf = () => asOfDateProvider();
  const inFlightTransfers = new Set();

  function isValidISODate(val) {
    if (typeof val !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(val)) return false;
    const dt = new Date(`${val}T00:00:00Z`);
    return !Number.isNaN(dt.getTime()) && dt.toISOString().slice(0, 10) === val;
  }

  function addLog(store, type, message) {
    store.activityLog = store.activityLog || [];
    store.activityLog.unshift({
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      type,
      message,
    });
    store.activityLog = store.activityLog.slice(0, 50);
  }

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'MedStockAI',
      prototype: true,
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/dashboard', (_req, res) => {
    try {
      const store = readStore(storePath);
      const intelligence = computeFullIntelligence(store, getAsOf());
      res.json(intelligence);
    } catch (err) {
      res.status(500).json({ error: 'Failed to compute supply intelligence', details: err.message });
    }
  });

  app.post('/api/medicines', (req, res) => {
    try {
      const { name, genericName, category, unit, safetyStockDays, unitCost, storageCondition } = req.body || {};
      if (!name || !unit) {
        return res.status(400).json({ error: 'Medicine name and unit are required.' });
      }
      const store = readStore(storePath);
      const id = `med-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')}-${Date.now().toString().slice(-3)}`;
      const code = `MED-${name.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toUpperCase()}`;
      const medicine = {
        id,
        code,
        name: String(name).trim(),
        genericName: String(genericName || name).trim(),
        category: String(category || 'Essential Medicine').trim(),
        unit: String(unit).trim(),
        safetyStockDays: Math.max(1, Number(safetyStockDays || 5)),
        unitCost: Math.max(0.1, Number(unitCost || 5.0)),
        storageCondition: String(storageCondition || 'Ambient (15–25°C)').trim(),
      };
      store.medicines.push(medicine);
      addLog(store, 'catalog', `Added new medicine "${medicine.name}" (${medicine.code}) to catalog.`);
      writeStore(store, storePath);
      res.status(201).json({ medicine, dashboard: computeFullIntelligence(store, getAsOf()) });
    } catch (err) {
      res.status(500).json({ error: 'Failed to add medicine', details: err.message });
    }
  });

  app.post('/api/inventory', (req, res) => {
    try {
      const {
        facilityId,
        medicineId,
        newMedicine,
        batchNumber,
        quantity,
        expiryDate,
        dailyDemand,
      } = req.body || {};

      if (!facilityId) {
        return res.status(400).json({ error: 'facilityId is required.' });
      }
      const qty = Number(quantity);
      if (!Number.isFinite(qty) || qty <= 0) {
        return res.status(400).json({ error: 'quantity must be a positive number.' });
      }
      if (!batchNumber || !String(batchNumber).trim() || !isValidISODate(String(expiryDate).slice(0, 10))) {
        return res.status(400).json({ error: 'Valid batchNumber and expiryDate (YYYY-MM-DD) are required.' });
      }

      const store = readStore(storePath);
      const facility = store.facilities.find((f) => f.id === facilityId);
      if (!facility) {
        return res.status(404).json({ error: 'Facility not found.' });
      }

      let targetMedId = medicineId;
      if (!targetMedId && newMedicine?.name) {
        const createdMed = {
          id: `med-${newMedicine.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 12)}-${Date.now().toString().slice(-3)}`,
          code: `MED-${newMedicine.name.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toUpperCase()}`,
          name: String(newMedicine.name).trim(),
          genericName: String(newMedicine.genericName || newMedicine.name).trim(),
          category: String(newMedicine.category || 'Essential Medicine').trim(),
          unit: String(newMedicine.unit || 'units').trim(),
          safetyStockDays: Math.max(1, Number(newMedicine.safetyStockDays || 5)),
          unitCost: Math.max(0.1, Number(newMedicine.unitCost || 4.0)),
          storageCondition: String(newMedicine.storageCondition || 'Ambient (15–25°C)').trim(),
        };
        store.medicines.push(createdMed);
        targetMedId = createdMed.id;
      }

      const medicine = store.medicines.find((m) => m.id === targetMedId);
      if (!medicine) {
        return res.status(404).json({ error: 'Medicine not found.' });
      }

      const asOf = getAsOf();
      const newBatch = {
        id: `bat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        batchNumber: String(batchNumber).trim(),
        quantity: Math.round(qty),
        expiryDate: String(expiryDate).slice(0, 10),
        receivedDate: asOf,
      };

      let record = store.inventory.find(
        (r) => r.facilityId === facilityId && r.medicineId === targetMedId
      );

      if (record) {
        record.batches.push(newBatch);
        if (dailyDemand !== undefined && Number.isFinite(Number(dailyDemand)) && Number(dailyDemand) >= 0) {
          const d = Number(dailyDemand);
          record.consumptionHistory = Array.from({ length: 14 }, (_, idx) => ({
            date: addDaysISO(asOf, -(14 - idx)),
            unitsUsed: Number(d.toFixed(2)),
          }));
        }
      } else {
        const d = Number.isFinite(Number(dailyDemand)) && Number(dailyDemand) >= 0 ? Number(dailyDemand) : 2;
        record = {
          id: `inv-${facilityId}-${targetMedId}`,
          facilityId,
          medicineId: targetMedId,
          batches: [newBatch],
          consumptionHistory: Array.from({ length: 14 }, (_, idx) => ({
            date: addDaysISO(asOf, -(14 - idx)),
            unitsUsed: Number(d.toFixed(2)),
          })),
        };
        store.inventory.push(record);
      }

      addLog(
        store,
        'inventory',
        `Added ${newBatch.quantity} ${medicine.unit} of ${medicine.name} (Batch ${newBatch.batchNumber}) to ${facility.shortName}.`
      );
      writeStore(store, storePath);
      res.status(201).json({ record, dashboard: computeFullIntelligence(store, asOf) });
    } catch (err) {
      res.status(500).json({ error: 'Failed to add inventory', details: err.message });
    }
  });

  app.patch('/api/inventory/:inventoryId', (req, res) => {
    try {
      const { inventoryId } = req.params;
      const {
        batchId,
        quantity,
        expiryDate,
        newBatch,
        removeBatchId,
        avgDailyDemandOverride,
        recordConsumptionUnits,
        committedUnits,
      } = req.body || {};

      const store = readStore(storePath);
      const record = store.inventory.find((r) => r.id === inventoryId);
      if (!record) {
        return res.status(404).json({ error: 'Inventory record not found.' });
      }

      const facility = store.facilities.find((f) => f.id === record.facilityId);
      const medicine = store.medicines.find((m) => m.id === record.medicineId);
      const asOf = getAsOf();

      if (removeBatchId) {
        const before = record.batches.length;
        record.batches = record.batches.filter((b) => b.id !== removeBatchId);
        if (record.batches.length < before) {
          addLog(
            store,
            'expiry',
            `Removed/quarantined batch at ${facility?.shortName || record.facilityId} for ${medicine?.name || record.medicineId}.`
          );
        }
      }

      if (batchId) {
        const batch = record.batches.find((b) => b.id === batchId);
        if (!batch) {
          return res.status(404).json({ error: 'Batch not found.' });
        }
        if (quantity !== undefined) {
          const q = Number(quantity);
          if (!Number.isFinite(q) || q < 0) {
            return res.status(400).json({ error: 'Batch quantity must be >= 0.' });
          }
          batch.quantity = Math.round(q);
        }
        if (expiryDate) {
          batch.expiryDate = String(expiryDate).slice(0, 10);
        }
        addLog(
          store,
          'inventory',
          `Updated ${medicine?.name} Batch ${batch.batchNumber} at ${facility?.shortName} to ${batch.quantity} ${medicine?.unit || 'units'}.`
        );
      }

      if (newBatch && Number(newBatch.quantity) > 0 && newBatch.batchNumber && newBatch.expiryDate) {
        const created = {
          id: `bat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          batchNumber: String(newBatch.batchNumber).trim(),
          quantity: Math.round(Number(newBatch.quantity)),
          expiryDate: String(newBatch.expiryDate).slice(0, 10),
          receivedDate: asOf,
        };
        record.batches.push(created);
        addLog(
          store,
          'inventory',
          `Received ${created.quantity} ${medicine?.unit || 'units'} of ${medicine?.name} (Batch ${created.batchNumber}) at ${facility?.shortName}.`
        );
      }

      if (avgDailyDemandOverride !== undefined && Number.isFinite(Number(avgDailyDemandOverride)) && Number(avgDailyDemandOverride) >= 0) {
        const d = Number(avgDailyDemandOverride);
        record.consumptionHistory = Array.from({ length: 14 }, (_, idx) => ({
          date: addDaysISO(asOf, -(14 - idx)),
          unitsUsed: Number(d.toFixed(2)),
        }));
        addLog(
          store,
          'demand',
          `Updated 14-day consumption baseline for ${medicine?.name} at ${facility?.shortName} to ${d.toFixed(2)} ${medicine?.unit || 'units'}/day.`
        );
      }

      if (committedUnits !== undefined && Number.isFinite(Number(committedUnits)) && Number(committedUnits) >= 0) {
        record.committedUnits = Math.round(Number(committedUnits));
        addLog(
          store,
          'inventory',
          `Updated committed reserve for ${medicine?.name} at ${facility?.shortName} to ${record.committedUnits} ${medicine?.unit || 'units'}.`
        );
      }

      if (recordConsumptionUnits !== undefined && Number(recordConsumptionUnits) > 0) {
        const requestedUsed = Math.round(Number(recordConsumptionUnits));
        // Deduct FEFO (First Expiry, First Out) from usable batches without ever going negative
        let remainingToDeduct = requestedUsed;
        const sorted = [...record.batches].sort((a, b) => {
          const expDiff = a.expiryDate.localeCompare(b.expiryDate);
          return expDiff !== 0 ? expDiff : (a.receivedDate || '').localeCompare(b.receivedDate || '');
        });
        let actualDeducted = 0;
        for (const b of sorted) {
          if (remainingToDeduct <= 0) break;
          if (diffDays(asOf, b.expiryDate) <= 0 || b.quantity <= 0) continue;
          const take = Math.min(b.quantity, remainingToDeduct);
          b.quantity -= take;
          remainingToDeduct -= take;
          actualDeducted += take;
        }
        record.consumptionHistory.push({ date: asOf, unitsUsed: actualDeducted || requestedUsed });
        if (record.consumptionHistory.length > 30) {
          record.consumptionHistory = record.consumptionHistory.slice(-30);
        }
        addLog(
          store,
          'consumption',
          `Dispensed ${actualDeducted} ${medicine?.unit || 'units'} of ${medicine?.name} at ${facility?.shortName} (FEFO deduction applied).`
        );
      }

      // Clean up zero-quantity batches only if there's more than 1 batch or keep at least one if all 0
      if (record.batches.length > 1) {
        record.batches = record.batches.filter((b) => b.quantity > 0 || b === record.batches[0]);
      }

      writeStore(store, storePath);
      res.json({ record, dashboard: computeFullIntelligence(store, asOf) });
    } catch (err) {
      res.status(500).json({ error: 'Failed to update inventory', details: err.message });
    }
  });

  app.post('/api/transfers/approve', (req, res) => {
    const {
      sourceFacilityId,
      destinationFacilityId,
      medicineId,
      quantity,
      proposalKey,
      idempotencyKey,
      reasoning,
    } = req.body || {};
    const effectiveKey =
      proposalKey || `${sourceFacilityId || ''}::${destinationFacilityId || ''}::${medicineId || ''}`;

    if (inFlightTransfers.has(effectiveKey)) {
      return res.status(409).json({
        error: 'Transfer approval is already in progress for this route and medicine.',
      });
    }
    inFlightTransfers.add(effectiveKey);

    try {
      const qty = Math.round(Number(quantity));
      if (!sourceFacilityId || !destinationFacilityId || !medicineId || !Number.isFinite(qty) || qty <= 0) {
        return res.status(400).json({ error: 'Valid sourceFacilityId, destinationFacilityId, medicineId, and positive quantity are required.' });
      }
      if (sourceFacilityId === destinationFacilityId) {
        return res.status(400).json({ error: 'Source and destination facilities must be different.' });
      }

      const store = readStore(storePath);

      if (
        idempotencyKey &&
        (store.transfers || []).some(
          (t) => t.status === 'approved' && t.idempotencyKey === idempotencyKey
        )
      ) {
        return res.status(409).json({
          error: 'Duplicate transfer approval blocked: this proposal has already been approved.',
        });
      }

      const sourceFac = store.facilities.find((f) => f.id === sourceFacilityId);
      const destFac = store.facilities.find((f) => f.id === destinationFacilityId);
      const medicine = store.medicines.find((m) => m.id === medicineId);
      if (!sourceFac || !destFac || !medicine) {
        return res.status(404).json({ error: 'Facility or medicine not found.' });
      }

      const sourceInv = store.inventory.find(
        (r) => r.facilityId === sourceFacilityId && r.medicineId === medicineId
      );
      if (!sourceInv) {
        return res.status(404).json({ error: 'Source facility does not hold this medicine.' });
      }

      const asOf = getAsOf();
      const transportHours = store.transportMatrix?.[sourceFacilityId]?.[destinationFacilityId] ?? 8;
      const transportDays = Math.max(1, Math.ceil(transportHours / 24));

      // Verify destination still requires stock & donor safety stock + committed inventory remain protected
      const currentIntel = computeFullIntelligence(store, asOf);
      const recipientPred = currentIntel.stockoutPredictions.find(
        (p) => p.facilityId === destinationFacilityId && p.medicineId === medicineId
      );
      if (recipientPred && recipientPred.shortageUnits <= 0) {
        return res.status(409).json({
          error: `Duplicate or unneeded transfer blocked: ${destFac.shortName} already meets its ${recipientPred.targetHealthyUnits}-${medicine.unit} target stock level.`,
        });
      }

      const donorPred = currentIntel.stockoutPredictions.find(
        (p) => p.facilityId === sourceFacilityId && p.medicineId === medicineId
      );
      if (donorPred) {
        const protectedTotal = donorPred.targetHealthyUnits + donorPred.committedUnits;
        const postTransferStock = donorPred.usableStock - qty;
        if (postTransferStock < protectedTotal) {
          return res.status(409).json({
            error: `Transfer of ${qty} ${medicine.unit} would breach donor safety stock & committed reserve (${protectedTotal} ${medicine.unit} protected; max transferable is ${Math.max(0, donorPred.usableStock - protectedTotal)}).`,
          });
        }
      }

      // Eligible batches: FEFO order (earliest expiry > transportDays + 14 buffer first)
      const eligibleBatches = [...sourceInv.batches]
        .filter((b) => b.quantity > 0 && diffDays(asOf, b.expiryDate) > transportDays + 14)
        .sort((a, b) => {
          const expDiff = a.expiryDate.localeCompare(b.expiryDate);
          return expDiff !== 0 ? expDiff : (a.receivedDate || '').localeCompare(b.receivedDate || '');
        });

      const totalEligible = eligibleBatches.reduce((s, b) => s + b.quantity, 0);
      if (totalEligible < qty) {
        return res.status(409).json({
          error: `Insufficient eligible donor stock (${totalEligible} ${medicine.unit} available with safe shelf life; ${qty} requested).`,
        });
      }

      // Deduct atomically from donor batches and create matching batches for recipient
      let remaining = qty;
      const movedBatches = [];
      for (const batch of eligibleBatches) {
        if (remaining <= 0) break;
        const take = Math.min(batch.quantity, remaining);
        batch.quantity -= take;
        remaining -= take;
        movedBatches.push({
          batchNumber: batch.batchNumber,
          quantity: take,
          expiryDate: batch.expiryDate,
        });
      }
      sourceInv.batches = sourceInv.batches.filter((b) => b.quantity > 0);

      let destInv = store.inventory.find(
        (r) => r.facilityId === destinationFacilityId && r.medicineId === medicineId
      );
      if (!destInv) {
        destInv = {
          id: `inv-${destinationFacilityId}-${medicineId}`,
          facilityId: destinationFacilityId,
          medicineId,
          batches: [],
          consumptionHistory: (sourceInv.consumptionHistory || []).map((h) => ({ ...h })),
        };
        store.inventory.push(destInv);
      }

      for (const mb of movedBatches) {
        destInv.batches.push({
          id: `bat-tr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          batchNumber: `${mb.batchNumber}-TR`,
          quantity: mb.quantity,
          expiryDate: mb.expiryDate,
          receivedDate: asOf,
          transferredFrom: sourceFacilityId,
        });
      }

      const transferRecord = {
        id: `tr-${Date.now()}`,
        proposalKey: effectiveKey,
        idempotencyKey: idempotencyKey || `${effectiveKey}::${qty}::${recipientPred?.usableStock ?? 'new'}`,
        status: 'approved',
        medicineId,
        medicineName: medicine.name,
        unit: medicine.unit,
        sourceFacilityId,
        sourceFacilityName: sourceFac.shortName,
        destinationFacilityId,
        destinationFacilityName: destFac.shortName,
        quantity: qty,
        transportHours,
        batchesMoved: movedBatches,
        reasoning: reasoning || 'Administrator approved smart redistribution proposal.',
        decidedAt: new Date().toISOString(),
      };

      store.transfers = store.transfers || [];
      store.transfers.unshift(transferRecord);
      store.rejectedProposalKeys = (store.rejectedProposalKeys || []).filter(
        (k) => k !== transferRecord.proposalKey
      );

      addLog(
        store,
        'transfer_approved',
        `Approved transfer of ${qty} ${medicine.unit} of ${medicine.name} from ${sourceFac.shortName} to ${destFac.shortName}. Inventory updated.`
      );

      writeStore(store, storePath);
      res.json({ transfer: transferRecord, dashboard: computeFullIntelligence(store, asOf) });
    } catch (err) {
      res.status(500).json({ error: 'Failed to approve transfer', details: err.message });
    } finally {
      inFlightTransfers.delete(effectiveKey);
    }
  });

  app.post('/api/transfers/reject', (req, res) => {
    try {
      const {
        sourceFacilityId,
        destinationFacilityId,
        medicineId,
        quantity,
        proposalKey,
        reasoning,
        rejectionReason,
      } = req.body || {};

      if (!sourceFacilityId || !destinationFacilityId || !medicineId) {
        return res.status(400).json({ error: 'sourceFacilityId, destinationFacilityId, and medicineId are required.' });
      }

      const store = readStore(storePath);
      const sourceFac = store.facilities.find((f) => f.id === sourceFacilityId);
      const destFac = store.facilities.find((f) => f.id === destinationFacilityId);
      const medicine = store.medicines.find((m) => m.id === medicineId);
      const key = proposalKey || `${sourceFacilityId}::${destinationFacilityId}::${medicineId}`;

      store.rejectedProposalKeys = store.rejectedProposalKeys || [];
      if (!store.rejectedProposalKeys.includes(key)) {
        store.rejectedProposalKeys.push(key);
      }

      const transferRecord = {
        id: `tr-${Date.now()}`,
        proposalKey: key,
        status: 'rejected',
        medicineId,
        medicineName: medicine?.name || medicineId,
        unit: medicine?.unit || 'units',
        sourceFacilityId,
        sourceFacilityName: sourceFac?.shortName || sourceFacilityId,
        destinationFacilityId,
        destinationFacilityName: destFac?.shortName || destinationFacilityId,
        quantity: Number(quantity || 0),
        reasoning: reasoning || '',
        rejectionReason: rejectionReason || 'Rejected by supply administrator.',
        decidedAt: new Date().toISOString(),
      };

      store.transfers = store.transfers || [];
      store.transfers.unshift(transferRecord);

      addLog(
        store,
        'transfer_rejected',
        `Rejected transfer proposal of ${transferRecord.quantity} ${transferRecord.unit} of ${transferRecord.medicineName} (${transferRecord.sourceFacilityName} → ${transferRecord.destinationFacilityName}).`
      );

      writeStore(store, storePath);
      res.json({ transfer: transferRecord, dashboard: computeFullIntelligence(store, getAsOf()) });
    } catch (err) {
      res.status(500).json({ error: 'Failed to reject transfer', details: err.message });
    }
  });

  app.post('/api/simulate', (req, res) => {
    try {
      const { overrides = [] } = req.body || {};
      const asOf = getAsOf();
      const baseStore = readStore(storePath);
      const baseline = computeFullIntelligence(baseStore, asOf);
      const simStore = structuredClone(baseStore);

      for (const ov of Array.isArray(overrides) ? overrides : []) {
        if (!ov || !ov.facilityId || !ov.medicineId) continue;

        if (ov.leadTimeDays !== undefined && Number.isFinite(Number(ov.leadTimeDays))) {
          const fac = simStore.facilities.find((f) => f.id === ov.facilityId);
          if (fac) fac.leadTimeDays = Math.max(1, Math.round(Number(ov.leadTimeDays)));
        }

        const rec = simStore.inventory.find(
          (r) => r.facilityId === ov.facilityId && r.medicineId === ov.medicineId
        );
        if (!rec) continue;

        if (ov.committedUnits !== undefined && Number.isFinite(Number(ov.committedUnits))) {
          rec.committedUnits = Math.max(0, Math.round(Number(ov.committedUnits)));
        }

        if (ov.dailyDemand !== undefined && Number.isFinite(Number(ov.dailyDemand))) {
          const d = Math.max(0, Number(ov.dailyDemand));
          rec.consumptionHistory = Array.from({ length: 14 }, (_, idx) => ({
            date: addDaysISO(asOf, -(14 - idx)),
            unitsUsed: Number(d.toFixed(2)),
          }));
        }

        if (ov.stockQuantity !== undefined && Number.isFinite(Number(ov.stockQuantity))) {
          const targetQty = Math.max(0, Math.round(Number(ov.stockQuantity)));
          const activeBatches = rec.batches
            .filter((b) => diffDays(asOf, b.expiryDate) > 0)
            .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
          const currentUsable = activeBatches.reduce((s, b) => s + b.quantity, 0);

          if (targetQty > currentUsable) {
            const delta = targetQty - currentUsable;
            if (activeBatches.length > 0) {
              activeBatches[activeBatches.length - 1].quantity += delta;
            } else {
              rec.batches.push({
                id: `sim-bat-${Date.now()}`,
                batchNumber: `SIM-${ov.medicineId.replace('med-', '').toUpperCase()}`,
                quantity: delta,
                expiryDate: addDaysISO(asOf, 180),
                receivedDate: asOf,
              });
            }
          } else if (targetQty < currentUsable) {
            let toRemove = currentUsable - targetQty;
            for (const b of activeBatches) {
              if (toRemove <= 0) break;
              const take = Math.min(b.quantity, toRemove);
              b.quantity -= take;
              toRemove -= take;
            }
          }
        }
      }

      const simulated = computeFullIntelligence(simStore, asOf);
      res.json({
        baselineSummary: baseline.summary,
        simulated,
      });
    } catch (err) {
      res.status(500).json({ error: 'Simulation failed', details: err.message });
    }
  });

  app.get('/api/export/csv', (_req, res) => {
    try {
      const store = readStore(storePath);
      const intel = computeFullIntelligence(store, getAsOf());
      const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;

      const lines = [
        ['MedStockAI Supply Intelligence Report', `As Of: ${intel.summary.asOfDate}`, 'Simulated Prototype - Not Clinically Validated'].map(esc).join(','),
        '',
        'SECTION 1: PREDICTIVE STOCKOUT INTELLIGENCE',
        ['Facility', 'Medicine', 'Usable Stock', 'Committed Units', 'Avg Daily Demand', 'Lead Time (d)', 'Safety Stock', 'Days Remaining', 'Predicted Stockout Date', 'Risk Level', 'Explanation'].map(esc).join(','),
        ...intel.stockoutPredictions.map((p) =>
          [
            p.facilityShortName,
            p.medicineName,
            p.usableStock,
            p.committedUnits,
            p.avgDailyDemand,
            p.leadTimeDays,
            p.safetyStockUnits,
            p.daysUntilStockout ?? 'N/A',
            p.projectedStockoutDate ?? 'N/A',
            p.riskLevel,
            p.explanation,
          ].map(esc).join(',')
        ),
        '',
        'SECTION 2: FEFO EXPIRY INTELLIGENCE',
        ['FEFO Order', 'Batch #', 'Facility', 'Medicine', 'Qty', 'Expiry Date', 'Days Left', 'Est. Used', 'Est. Unused', 'Waste Value ($)', 'Risk', 'Recommended Action'].map(esc).join(','),
        ...intel.expiryItems.map((e) =>
          [
            e.fefoOrder ?? 'Expired',
            e.batchNumber,
            e.facilityShortName,
            e.medicineName,
            e.quantity,
            e.expiryDate,
            e.daysUntilExpiry,
            e.expectedConsumedBeforeExpiry,
            e.projectedUnusedUnits,
            e.estimatedWasteValue.toFixed(2),
            e.expiryRisk,
            e.recommendedAction,
          ].map(esc).join(',')
        ),
        '',
        'SECTION 3: SMART REDISTRIBUTION PROPOSALS',
        ['Source Facility', 'Destination Facility', 'Medicine', 'Recommended Qty', 'Transit (h)', 'Waste Avoided', 'Reasoning'].map(esc).join(','),
        ...intel.redistributionProposals.map((r) =>
          [
            r.sourceFacilityName,
            r.destinationFacilityName,
            r.medicineName,
            r.recommendedQty,
            r.transportHours,
            r.wasteAvoidedUnits,
            r.reasoning,
          ].map(esc).join(',')
        ),
        '',
        'SECTION 4: INTELLIGENT PROCUREMENT PLAN',
        ['Facility', 'Medicine', 'Usable Stock', 'Incoming Transfers', 'Lead-Time Demand', 'Safety Stock', 'Recommended Purchase', 'Est. Cost ($)', 'Status', 'Reasoning'].map(esc).join(','),
        ...intel.procurementPlan.map((p) =>
          [
            p.facilityShortName,
            p.medicineName,
            p.currentUsableStock,
            p.incomingTransferUnits,
            p.expectedLeadTimeDemand,
            p.safetyStockUnits,
            p.recommendedPurchaseQty,
            p.estimatedOrderCost.toFixed(2),
            p.procurementStatus,
            p.reasoning,
          ].map(esc).join(',')
        ),
      ];

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="medstockai-report-${intel.summary.asOfDate}.csv"`
      );
      res.send(lines.join('\r\n'));
    } catch (err) {
      res.status(500).json({ error: 'Failed to export CSV report', details: err.message });
    }
  });

  app.post('/api/reset', (_req, res) => {
    try {
      const store = resetStore(storePath, getAsOf());
      res.json({ reset: true, dashboard: computeFullIntelligence(store, getAsOf()) });
    } catch (err) {
      res.status(500).json({ error: 'Failed to reset demo data', details: err.message });
    }
  });

  // Serve built React frontend in production / single-container mode
  if (fs.existsSync(DIST_DIR)) {
    app.use(express.static(DIST_DIR));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  }

  return app;
}
