import { addDaysISO, todayISO } from './data/seed.js';

export function diffDays(fromISO, toISO) {
  const [y1, m1, d1] = fromISO.split('-').map(Number);
  const [y2, m2, d2] = toISO.split('-').map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((t2 - t1) / 86400000);
}

function round1(val) {
  return Math.round(val * 10) / 10;
}

function round2(val) {
  return Math.round(val * 100) / 100;
}

const RISK_ORDER = { Critical: 0, High: 1, Medium: 2, Low: 3 };

export function computeFullIntelligence(store, asOfDate = todayISO()) {
  const facilityMap = new Map(store.facilities.map((f) => [f.id, f]));
  const medicineMap = new Map(store.medicines.map((m) => [m.id, m]));
  const rejectedSet = new Set(store.rejectedProposalKeys || []);

  // 1. Stockout Predictions & Per-Record Inventory Analysis
  const stockoutPredictions = [];
  const expiryItems = [];

  for (const record of store.inventory) {
    const facility = facilityMap.get(record.facilityId);
    const medicine = medicineMap.get(record.medicineId);
    if (!facility || !medicine) continue;

    const sortedBatches = [...(record.batches || [])]
      .filter((b) => b.quantity > 0)
      .sort((a, b) => {
        const expDiff = a.expiryDate.localeCompare(b.expiryDate);
        if (expDiff !== 0) return expDiff;
        return (a.receivedDate || '').localeCompare(b.receivedDate || '');
      });

    let usableStock = 0;
    let expiredStock = 0;
    const enrichedBatches = [];

    for (const batch of sortedBatches) {
      const daysUntilExpiry = diffDays(asOfDate, batch.expiryDate);
      if (daysUntilExpiry <= 0) {
        expiredStock += batch.quantity;
      } else {
        usableStock += batch.quantity;
      }
      enrichedBatches.push({
        ...batch,
        daysUntilExpiry,
        isExpired: daysUntilExpiry <= 0,
      });
    }

    const committedUnits = Math.max(0, Math.round(Number(record.committedUnits || 0)));
    const uncommittedUsableStock = Math.max(0, usableStock - committedUnits);

    const rawHistory = Array.isArray(record.consumptionHistory)
      ? record.consumptionHistory.filter(
          (h) => h && Number.isFinite(Number(h.unitsUsed)) && Number(h.unitsUsed) >= 0
        )
      : [];
    const hasHistoricalData = rawHistory.length > 0;
    const totalUsed = rawHistory.reduce((sum, h) => sum + Number(h.unitsUsed), 0);
    const avgDailyDemand = hasHistoricalData ? round2(totalUsed / rawHistory.length) : 0;

    const recent7 = rawHistory.slice(-7);
    const recent7Avg =
      recent7.length > 0
        ? round2(recent7.reduce((s, h) => s + Number(h.unitsUsed), 0) / recent7.length)
        : 0;
    const demandTrendPct =
      avgDailyDemand > 0 ? Math.round(((recent7Avg - avgDailyDemand) / avgDailyDemand) * 100) : 0;

    const demandStatus = !hasHistoricalData
      ? 'Missing History'
      : avgDailyDemand === 0
      ? 'Zero Consumption'
      : 'Active';

    const leadTimeDays = Math.max(1, Number(facility.leadTimeDays || 4));
    const safetyStockDays = Math.max(1, Number(medicine.safetyStockDays || 5));
    const safetyStockUnits = Math.ceil(avgDailyDemand * safetyStockDays);
    const leadTimeDemandUnits = Math.ceil(avgDailyDemand * leadTimeDays);
    const targetHealthyDays = leadTimeDays + safetyStockDays + 7;
    const targetHealthyUnits = Math.ceil(avgDailyDemand * targetHealthyDays);

    const daysUntilStockout =
      avgDailyDemand > 0 ? round1(usableStock / avgDailyDemand) : null;
    const projectedStockoutDate =
      daysUntilStockout !== null ? addDaysISO(asOfDate, Math.floor(daysUntilStockout)) : null;

    let riskLevel = 'Low';
    if (!hasHistoricalData) {
      riskLevel = usableStock === 0 ? 'Critical' : 'Medium';
    } else if (avgDailyDemand > 0) {
      if (usableStock === 0 || daysUntilStockout <= leadTimeDays) {
        riskLevel = 'Critical';
      } else if (daysUntilStockout <= leadTimeDays + safetyStockDays) {
        riskLevel = 'High';
      } else if (daysUntilStockout < leadTimeDays + safetyStockDays + 7) {
        riskLevel = 'Medium';
      }
    } else if (usableStock === 0) {
      riskLevel = 'High';
    }

    const surplusUnits = Math.max(0, usableStock - targetHealthyUnits - committedUnits);
    const shortageUnits = Math.max(0, targetHealthyUnits - usableStock);

    let explanation = '';
    if (!hasHistoricalData) {
      explanation = `Missing historical consumption data for ${medicine.name} at ${facility.shortName} (${usableStock} usable ${medicine.unit} on hand). Stockout date cannot be projected until daily usage is logged.`;
    } else if (avgDailyDemand === 0) {
      explanation = `${facility.shortName} holds ${usableStock} usable ${medicine.unit} of ${medicine.name} with zero recorded consumption over the last ${rawHistory.length} days.`;
    } else if (riskLevel === 'Critical') {
      explanation = `${facility.shortName} holds ${usableStock} usable ${medicine.unit} against ${avgDailyDemand} ${medicine.unit}/day demand (${rawHistory.length}-day avg). Stock will deplete in ${daysUntilStockout} days (${projectedStockoutDate}), which is at or below the ${leadTimeDays}-day replenishment lead time.`;
    } else if (riskLevel === 'High') {
      explanation = `${facility.shortName} has ${usableStock} usable ${medicine.unit} (${daysUntilStockout} days of cover at ${avgDailyDemand}/day). This falls inside the ${leadTimeDays + safetyStockDays}-day combined lead-time (${leadTimeDays}d) and safety-stock (${safetyStockDays}d = ${safetyStockUnits} ${medicine.unit}) threshold.`;
    } else if (riskLevel === 'Medium') {
      explanation = `${facility.shortName} carries ${usableStock} usable ${medicine.unit} (${daysUntilStockout} days cover at ${avgDailyDemand}/day), approaching the ${targetHealthyDays}-day reorder horizon (${targetHealthyUnits} ${medicine.unit}).`;
    } else {
      explanation = `${facility.shortName} holds ${usableStock} usable ${medicine.unit} (${daysUntilStockout} days cover at ${avgDailyDemand}/day), exceeding its ${targetHealthyUnits}-${medicine.unit} target${committedUnits > 0 ? ` and ${committedUnits}-${medicine.unit} committed reserve` : ''} by ${surplusUnits} ${medicine.unit}.`;
    }

    stockoutPredictions.push({
      inventoryId: record.id,
      facilityId: facility.id,
      facilityCode: facility.code,
      facilityName: facility.name,
      facilityShortName: facility.shortName,
      medicineId: medicine.id,
      medicineCode: medicine.code,
      medicineName: medicine.name,
      genericName: medicine.genericName,
      category: medicine.category,
      unit: medicine.unit,
      unitCost: medicine.unitCost,
      usableStock,
      committedUnits,
      uncommittedUsableStock,
      expiredStock,
      totalStock: usableStock + expiredStock,
      batchCount: enrichedBatches.length,
      batches: enrichedBatches,
      hasHistoricalData,
      demandStatus,
      avgDailyDemand,
      recent7Avg,
      demandTrendPct,
      leadTimeDays,
      safetyStockDays,
      safetyStockUnits,
      leadTimeDemandUnits,
      targetHealthyDays,
      targetHealthyUnits,
      daysUntilStockout,
      projectedStockoutDate,
      riskLevel,
      surplusUnits,
      shortageUnits,
      underlyingValues: {
        usableStock,
        committedUnits,
        avgDailyDemand,
        historyDays: rawHistory.length,
        leadTimeDays,
        safetyStockDays,
        safetyStockUnits,
        leadTimeDemandUnits,
        targetHealthyUnits,
        daysUntilStockout,
        projectedStockoutDate,
      },
      explanation,
      consumptionHistory: rawHistory,
    });

    // 2. Batch-Wise Expiry Intelligence (FEFO — First Expiry, First Out simulation)
    let cumulativePriorUnits = 0;
    let fefoOrder = 0;
    for (const batch of enrichedBatches) {
      const daysUntilExpiry = batch.daysUntilExpiry;
      let expectedConsumedBeforeExpiry = 0;
      let projectedUnusedUnits = batch.quantity;
      let expiryRisk = 'Low';
      let recommendedAction = 'Normal FEFO Rotation';

      if (daysUntilExpiry <= 0) {
        expectedConsumedBeforeExpiry = 0;
        projectedUnusedUnits = batch.quantity;
        expiryRisk = 'Expired';
        recommendedAction = 'Quarantine & Dispose Expired Batch';
      } else {
        fefoOrder += 1;
        if (avgDailyDemand > 0) {
          const totalConsumableCapacity = Math.floor(daysUntilExpiry * avgDailyDemand);
          const remainingCapacityForBatch = Math.max(
            0,
            totalConsumableCapacity - cumulativePriorUnits
          );
          expectedConsumedBeforeExpiry = Math.min(batch.quantity, remainingCapacityForBatch);
          projectedUnusedUnits = Math.max(0, batch.quantity - expectedConsumedBeforeExpiry);
        } else {
          expectedConsumedBeforeExpiry = 0;
          projectedUnusedUnits = batch.quantity;
        }
        cumulativePriorUnits += batch.quantity;

        if (daysUntilExpiry <= 30 && (projectedUnusedUnits > 0 || daysUntilExpiry <= 14)) {
          expiryRisk = 'Critical';
          recommendedAction =
            projectedUnusedUnits > 0
              ? 'Redistribute Unused Excess Before Expiry (FEFO)'
              : 'Fast-Track FEFO Dispensing Immediately';
        } else if (daysUntilExpiry <= 45 || (daysUntilExpiry <= 60 && projectedUnusedUnits > 0)) {
          expiryRisk = 'High';
          recommendedAction =
            projectedUnusedUnits > 0
              ? 'Prioritize Transfer to High-Demand Facility (FEFO)'
              : 'Monitor FEFO Rotation Closely';
        } else if (daysUntilExpiry <= 90) {
          expiryRisk = 'Medium';
          recommendedAction = 'Schedule 90-Day FEFO Stock Audit';
        }
      }

      const estimatedWasteValue = round2(projectedUnusedUnits * (medicine.unitCost || 0));

      expiryItems.push({
        batchId: batch.id,
        batchNumber: batch.batchNumber,
        fefoOrder: daysUntilExpiry > 0 ? fefoOrder : null,
        inventoryId: record.id,
        facilityId: facility.id,
        facilityShortName: facility.shortName,
        medicineId: medicine.id,
        medicineName: medicine.name,
        unit: medicine.unit,
        quantity: batch.quantity,
        expiryDate: batch.expiryDate,
        receivedDate: batch.receivedDate,
        daysUntilExpiry,
        avgDailyDemand,
        expectedConsumedBeforeExpiry,
        projectedUnusedUnits,
        estimatedWasteValue,
        expiryRisk,
        recommendedAction,
      });
    }
  }

  stockoutPredictions.sort((a, b) => {
    const rDiff = RISK_ORDER[a.riskLevel] - RISK_ORDER[b.riskLevel];
    if (rDiff !== 0) return rDiff;
    const da = a.daysUntilStockout ?? 9999;
    const db = b.daysUntilStockout ?? 9999;
    return da - db;
  });

  const expiryRiskOrder = { Expired: 0, Critical: 1, High: 2, Medium: 3, Low: 4 };
  expiryItems.sort((a, b) => {
    const rDiff = expiryRiskOrder[a.expiryRisk] - expiryRiskOrder[b.expiryRisk];
    if (rDiff !== 0) return rDiff;
    return a.daysUntilExpiry - b.daysUntilExpiry;
  });

  // Lookup map of projected unused units by (facilityId, medicineId)
  const unusedByFacilityMed = new Map();
  for (const exp of expiryItems) {
    if (exp.daysUntilExpiry > 0 && exp.daysUntilExpiry <= 60 && exp.projectedUnusedUnits > 0) {
      const k = `${exp.facilityId}::${exp.medicineId}`;
      unusedByFacilityMed.set(k, (unusedByFacilityMed.get(k) || 0) + exp.projectedUnusedUnits);
    }
  }

  // 3. Smart Resource Redistribution Proposals
  const redistributionProposals = [];
  const incomingByFacMed = new Map();

  for (const med of store.medicines) {
    const medRecords = stockoutPredictions.filter((p) => p.medicineId === med.id);

    const recipients = medRecords
      .filter((r) => r.riskLevel === 'Critical' || r.riskLevel === 'High' || r.shortageUnits > 0)
      .filter((r) => r.riskLevel !== 'Low')
      .sort((a, b) => {
        const rd = RISK_ORDER[a.riskLevel] - RISK_ORDER[b.riskLevel];
        if (rd !== 0) return rd;
        return (a.daysUntilStockout ?? 999) - (b.daysUntilStockout ?? 999);
      });

    const donors = medRecords
      .filter((d) => d.surplusUnits > 0 && d.riskLevel === 'Low')
      .map((d) => ({
        ...d,
        remainingSurplus: d.surplusUnits,
        nearExpiryExcess: unusedByFacilityMed.get(`${d.facilityId}::${med.id}`) || 0,
      }));

    const remainingNeed = new Map(recipients.map((r) => [r.facilityId, r.shortageUnits]));

    for (const recipient of recipients) {
      let need = remainingNeed.get(recipient.facilityId) || 0;
      if (need <= 0) continue;

      // Sort donors by: (1) has near-expiry excess or not, (2) shortest transport time, (3) largest surplus
      const rankedDonors = donors
        .filter((d) => d.facilityId !== recipient.facilityId && d.remainingSurplus > 0)
        .map((d) => {
          const transportHours =
            store.transportMatrix?.[d.facilityId]?.[recipient.facilityId] ?? 8;
          const transportDays = Math.max(1, Math.ceil(transportHours / 24));
          // Only batches expiring after transport + 14 days buffer are transferable
          const eligibleQty = d.batches
            .filter((b) => !b.isExpired && b.daysUntilExpiry > transportDays + 14)
            .reduce((sum, b) => sum + b.quantity, 0);
          // Protect both donor target buffer and committed inventory
          const maxSafeTransfer = Math.max(0, Math.min(d.remainingSurplus, eligibleQty));
          return {
            donor: d,
            transportHours,
            transportDays,
            maxSafeTransfer,
          };
        })
        .filter((x) => x.maxSafeTransfer >= 1)
        .sort((a, b) => {
          if (a.donor.nearExpiryExcess > 0 && b.donor.nearExpiryExcess === 0) return -1;
          if (b.donor.nearExpiryExcess > 0 && a.donor.nearExpiryExcess === 0) return 1;
          if (a.transportHours !== b.transportHours) return a.transportHours - b.transportHours;
          return b.maxSafeTransfer - a.maxSafeTransfer;
        });

      for (const candidate of rankedDonors) {
        if (need <= 0) break;
        const { donor, transportHours, transportDays, maxSafeTransfer } = candidate;
        const proposalKey = `${donor.facilityId}::${recipient.facilityId}::${med.id}`;
        if (rejectedSet.has(proposalKey)) continue;

        const qty = Math.min(need, maxSafeTransfer, donor.remainingSurplus);
        if (qty < 1) continue;

        donor.remainingSurplus -= qty;
        need -= qty;
        remainingNeed.set(recipient.facilityId, need);

        const recAfterStock = recipient.usableStock + qty;
        const donorAfterStock = donor.usableStock - qty;
        const recAfterDays =
          recipient.avgDailyDemand > 0 ? round1(recAfterStock / recipient.avgDailyDemand) : null;
        const donorAfterDays =
          donor.avgDailyDemand > 0 ? round1(donorAfterStock / donor.avgDailyDemand) : null;

        const wasteAvoidedUnits = Math.min(qty, donor.nearExpiryExcess);
        if (donor.nearExpiryExcess > 0) {
          donor.nearExpiryExcess = Math.max(0, donor.nearExpiryExcess - wasteAvoidedUnits);
        }

        const reasoningParts = [
          `${recipient.facilityShortName} is at ${recipient.riskLevel} risk with ${recipient.usableStock} ${med.unit} (${recipient.daysUntilStockout ?? 'N/A'} days remaining at ${recipient.avgDailyDemand}/day) and needs ${recipient.shortageUnits} ${med.unit} to reach its ${recipient.targetHealthyDays}-day target (${recipient.targetHealthyUnits} ${med.unit}).`,
          `${donor.facilityShortName} holds ${donor.usableStock} ${med.unit} (${donor.daysUntilStockout ?? 'N/A'} days cover), leaving ${donor.surplusUnits} ${med.unit} above its ${donor.targetHealthyUnits}-${med.unit} protected buffer${donor.committedUnits > 0 ? ` and ${donor.committedUnits}-${med.unit} committed reserve` : ''}.`,
          `Transferring ${qty} ${med.unit} (~${transportHours}h / ${transportDays}d transit) lifts ${recipient.facilityShortName} to ${recAfterDays ?? 'N/A'} days of supply while ${donor.facilityShortName} retains ${donorAfterStock} ${med.unit} (${donorAfterDays ?? 'N/A'} days).`,
        ];
        if (wasteAvoidedUnits > 0) {
          reasoningParts.push(
            `Bonus: Saves ~${wasteAvoidedUnits} ${med.unit} from expiring unused at ${donor.facilityShortName}.`
          );
        }

        redistributionProposals.push({
          id: `prop-${donor.facilityId}-${recipient.facilityId}-${med.id}`,
          proposalKey,
          status: 'recommended',
          medicineId: med.id,
          medicineCode: med.code,
          medicineName: med.name,
          unit: med.unit,
          unitCost: med.unitCost,
          sourceFacilityId: donor.facilityId,
          sourceFacilityName: donor.facilityShortName,
          destinationFacilityId: recipient.facilityId,
          destinationFacilityName: recipient.facilityShortName,
          recipientRiskLevel: recipient.riskLevel,
          recipientCurrentStock: recipient.usableStock,
          recipientDaysRemaining: recipient.daysUntilStockout,
          shortageQuantity: recipient.shortageUnits,
          donorCurrentStock: donor.usableStock,
          donorCommittedUnits: donor.committedUnits,
          donorProtectedStock: donor.targetHealthyUnits + donor.committedUnits,
          availableTransferableQty: maxSafeTransfer,
          recommendedQty: qty,
          transportHours,
          transportDays,
          wasteAvoidedUnits,
          postTransferRecipientDays: recAfterDays,
          postTransferDonorDays: donorAfterDays,
          priorityScore:
            (recipient.riskLevel === 'Critical' ? 100 : 60) +
            Math.min(30, wasteAvoidedUnits) +
            Math.max(0, 15 - transportHours),
          reasoning: reasoningParts.join(' '),
        });

        const inKey = `${recipient.facilityId}::${med.id}`;
        incomingByFacMed.set(inKey, (incomingByFacMed.get(inKey) || 0) + qty);
      }
    }
  }

  redistributionProposals.sort((a, b) => b.priorityScore - a.priorityScore);

  // 4. Intelligent Procurement Planning
  const procurementPlan = stockoutPredictions.map((pred) => {
    const incomingTransferUnits =
      incomingByFacMed.get(`${pred.facilityId}::${pred.medicineId}`) || 0;
    const reorderPointUnits = pred.leadTimeDemandUnits + pred.safetyStockUnits;
    const targetCycleDays = 14;
    const targetOrderUpToUnits =
      pred.leadTimeDemandUnits +
      pred.safetyStockUnits +
      Math.ceil(pred.avgDailyDemand * targetCycleDays);

    const netStockPosition = pred.usableStock + incomingTransferUnits;
    const needsReorderWithoutTransfer = pred.usableStock <= reorderPointUnits;
    const needsExternalPurchase = netStockPosition <= reorderPointUnits || (pred.shortageUnits > incomingTransferUnits && pred.riskLevel !== 'Low');

    const grossPurchaseWithoutTransfers = needsReorderWithoutTransfer
      ? Math.max(0, targetOrderUpToUnits - pred.usableStock)
      : 0;

    const recommendedPurchaseQty = needsExternalPurchase
      ? Math.max(0, targetOrderUpToUnits - netStockPosition)
      : 0;

    const estimatedOrderCost = round2(recommendedPurchaseQty * (pred.unitCost || 0));

    let procurementStatus = 'Sufficient';
    if (recommendedPurchaseQty > 0) {
      if (pred.riskLevel === 'Critical') procurementStatus = 'Immediate';
      else if (pred.riskLevel === 'High') procurementStatus = 'Urgent';
      else procurementStatus = 'Planned';
    } else if (incomingTransferUnits > 0 && needsReorderWithoutTransfer) {
      procurementStatus = 'Covered by Transfer';
    }

    let reasoning = '';
    if (recommendedPurchaseQty > 0) {
      reasoning = `Expected demand during ${pred.leadTimeDays}-day lead time is ${pred.leadTimeDemandUnits} ${pred.unit}, plus ${pred.safetyStockUnits} ${pred.unit} safety stock (${pred.safetyStockDays}d) and ${Math.ceil(pred.avgDailyDemand * targetCycleDays)} ${pred.unit} for a 14-day cycle = ${targetOrderUpToUnits} ${pred.unit} target. With ${pred.usableStock} ${pred.unit} on hand and ${incomingTransferUnits} ${pred.unit} incoming via redistribution, an external purchase of ${recommendedPurchaseQty} ${pred.unit} is required.`;
    } else if (procurementStatus === 'Covered by Transfer') {
      reasoning = `Current stock (${pred.usableStock} ${pred.unit}) is below the ${reorderPointUnits}-${pred.unit} reorder point, but ${incomingTransferUnits} ${pred.unit} in recommended intra-network transfers bring net inventory to ${netStockPosition} ${pred.unit}, eliminating immediate external purchase.`;
    } else {
      reasoning = `Usable inventory (${pred.usableStock} ${pred.unit}) exceeds the ${reorderPointUnits}-${pred.unit} reorder point (${pred.leadTimeDemandUnits} lead-time + ${pred.safetyStockUnits} safety stock). No procurement needed right now.`;
    }

    return {
      facilityId: pred.facilityId,
      facilityShortName: pred.facilityShortName,
      medicineId: pred.medicineId,
      medicineName: pred.medicineName,
      unit: pred.unit,
      unitCost: pred.unitCost,
      riskLevel: pred.riskLevel,
      avgDailyDemand: pred.avgDailyDemand,
      leadTimeDays: pred.leadTimeDays,
      safetyStockDays: pred.safetyStockDays,
      expectedLeadTimeDemand: pred.leadTimeDemandUnits,
      safetyStockUnits: pred.safetyStockUnits,
      reorderPointUnits,
      targetOrderUpToUnits,
      currentUsableStock: pred.usableStock,
      incomingTransferUnits,
      netStockPosition,
      grossPurchaseWithoutTransfers,
      recommendedPurchaseQty,
      estimatedOrderCost,
      procurementStatus,
      reasoning,
    };
  });

  const procOrder = { Immediate: 0, Urgent: 1, Planned: 2, 'Covered by Transfer': 3, Sufficient: 4 };
  procurementPlan.sort(
    (a, b) =>
      procOrder[a.procurementStatus] - procOrder[b.procurementStatus] ||
      b.recommendedPurchaseQty - a.recommendedPurchaseQty
  );

  // 5. AI Decision Intelligence (Synthesized from actual calculations)
  const criticalPredictions = stockoutPredictions.filter((p) => p.riskLevel === 'Critical');
  const highPredictions = stockoutPredictions.filter((p) => p.riskLevel === 'High');
  const totalAtRisk = criticalPredictions.length + highPredictions.length;

  const nearExpiryBatches = expiryItems.filter(
    (e) => e.expiryRisk === 'Expired' || e.expiryRisk === 'Critical' || e.expiryRisk === 'High'
  );
  const totalProjectedUnusedUnits = expiryItems.reduce(
    (sum, e) => sum + (e.daysUntilExpiry <= 60 ? e.projectedUnusedUnits : 0),
    0
  );
  const totalProjectedWasteValue = round2(
    expiryItems.reduce(
      (sum, e) => sum + (e.daysUntilExpiry <= 60 ? e.estimatedWasteValue : 0),
      0
    )
  );

  const totalSurplusUnits = stockoutPredictions.reduce((sum, p) => sum + p.surplusUnits, 0);
  const totalTransferableUnits = redistributionProposals.reduce(
    (sum, p) => sum + p.recommendedQty,
    0
  );
  const activeProcurements = procurementPlan.filter((p) => p.recommendedPurchaseQty > 0);
  const totalProcurementUnits = activeProcurements.reduce(
    (sum, p) => sum + p.recommendedPurchaseQty,
    0
  );
  const totalProcurementCost = round2(
    activeProcurements.reduce((sum, p) => sum + p.estimatedOrderCost, 0)
  );

  const shortageDrivers = [...criticalPredictions, ...highPredictions].map((p) => ({
    facilityId: p.facilityId,
    facilityShortName: p.facilityShortName,
    medicineId: p.medicineId,
    medicineName: p.medicineName,
    riskLevel: p.riskLevel,
    usableStock: p.usableStock,
    unit: p.unit,
    avgDailyDemand: p.avgDailyDemand,
    daysUntilStockout: p.daysUntilStockout,
    leadTimeDays: p.leadTimeDays,
    explanation: p.explanation,
  }));

  // Per-medicine Redistribution vs Procurement Analysis
  const medicineStrategyBriefs = store.medicines.map((med) => {
    const medPreds = stockoutPredictions.filter((p) => p.medicineId === med.id);
    const medProps = redistributionProposals.filter((p) => p.medicineId === med.id);
    const medProcs = procurementPlan.filter(
      (p) => p.medicineId === med.id && p.recommendedPurchaseQty > 0
    );
    const atRisk = medPreds.filter((p) => p.riskLevel === 'Critical' || p.riskLevel === 'High');
    const donors = medPreds.filter((p) => p.surplusUnits > 0);
    const totalNetworkStock = medPreds.reduce((s, p) => s + p.usableStock, 0);
    const totalNetworkDemand = round2(medPreds.reduce((s, p) => s + p.avgDailyDemand, 0));
    const networkDays = totalNetworkDemand > 0 ? round1(totalNetworkStock / totalNetworkDemand) : null;

    let strategyType = 'Balanced';
    let summary = '';

    if (atRisk.length === 0 && medProcs.length === 0) {
      strategyType = 'Healthy';
      summary = `${med.name} is well-stocked across all tracked facilities (${totalNetworkStock} ${med.unit} total, ~${networkDays ?? 'N/A'} days of network cover). Continue routine FIFO monitoring.`;
    } else if (medProps.length > 0 && medProcs.length === 0) {
      strategyType = 'Redistribution Solves Deficit';
      const transferUnits = medProps.reduce((s, p) => s + p.recommendedQty, 0);
      summary = `${atRisk.map((r) => r.facilityShortName).join(' & ')} face ${atRisk.map((r) => r.riskLevel).join('/')} shortage, but ${donors.map((d) => `${d.facilityShortName} (${d.usableStock} ${med.unit})`).join(', ')} hold sufficient surplus. Intra-network redistribution of ${transferUnits} ${med.unit} resolves shortages within hours—faster and cheaper than external procurement.`;
    } else if (medProps.length > 0 && medProcs.length > 0) {
      strategyType = 'Hybrid: Redistribute + Procure';
      const transferUnits = medProps.reduce((s, p) => s + p.recommendedQty, 0);
      const buyUnits = medProcs.reduce((s, p) => s + p.recommendedPurchaseQty, 0);
      summary = `Redistribute ${transferUnits} ${med.unit} immediately for short-term stabilization, and place external purchase orders totaling ${buyUnits} ${med.unit} because donor surplus alone cannot restore target safety buffers across all affected sites.`;
    } else {
      strategyType = 'External Procurement Required';
      const buyUnits = medProcs.reduce((s, p) => s + p.recommendedPurchaseQty, 0);
      summary = `Network-wide deficit detected: total stock is ${totalNetworkStock} ${med.unit} against ${totalNetworkDemand} ${med.unit}/day aggregate demand (${networkDays ?? 'N/A'} days network cover). Zero donor facilities hold transferable surplus above safety stock, so external procurement of ${buyUnits} ${med.unit} is necessary.`;
    }

    return {
      medicineId: med.id,
      medicineName: med.name,
      unit: med.unit,
      strategyType,
      atRiskCount: atRisk.length,
      proposedTransferUnits: medProps.reduce((s, p) => s + p.recommendedQty, 0),
      recommendedPurchaseUnits: medProcs.reduce((s, p) => s + p.recommendedPurchaseQty, 0),
      totalNetworkStock,
      totalNetworkDemand,
      networkDays,
      summary,
    };
  });

  const prioritisedActions = [];
  for (const prop of redistributionProposals) {
    prioritisedActions.push({
      id: `act-${prop.id}`,
      priority: prop.recipientRiskLevel === 'Critical' ? 'P1' : 'P2',
      impactScore: prop.priorityScore,
      category: 'Redistribution',
      affectedFacility: `${prop.sourceFacilityName} → ${prop.destinationFacilityName}`,
      title: `Transfer ${prop.recommendedQty} ${prop.unit} of ${prop.medicineName}: ${prop.sourceFacilityName} → ${prop.destinationFacilityName}`,
      deterministicMetrics: {
        recommendedQty: prop.recommendedQty,
        transportHours: prop.transportHours,
        recipientDaysBefore: prop.recipientDaysRemaining,
        recipientDaysAfter: prop.postTransferRecipientDays,
        donorProtectedBuffer: prop.donorProtectedStock,
        wasteAvoidedUnits: prop.wasteAvoidedUnits,
      },
      detail: prop.reasoning,
      targetTab: 'redistribution',
      refId: prop.id,
    });
  }
  for (const proc of activeProcurements) {
    if (proc.procurementStatus === 'Immediate' || proc.procurementStatus === 'Urgent') {
      prioritisedActions.push({
        id: `act-proc-${proc.facilityId}-${proc.medicineId}`,
        priority: proc.procurementStatus === 'Immediate' ? 'P1' : 'P2',
        impactScore: (proc.procurementStatus === 'Immediate' ? 95 : 65) + Math.min(20, Math.round(proc.estimatedOrderCost / 50)),
        category: 'Procurement',
        affectedFacility: proc.facilityShortName,
        title: `Procure ${proc.recommendedPurchaseQty} ${proc.unit} of ${proc.medicineName} for ${proc.facilityShortName} ($${proc.estimatedOrderCost.toFixed(2)})`,
        deterministicMetrics: {
          recommendedPurchaseQty: proc.recommendedPurchaseQty,
          expectedLeadTimeDemand: proc.expectedLeadTimeDemand,
          safetyStockUnits: proc.safetyStockUnits,
          incomingTransferUnits: proc.incomingTransferUnits,
          estimatedOrderCost: proc.estimatedOrderCost,
        },
        detail: proc.reasoning,
        targetTab: 'procurement',
        refId: `${proc.facilityId}::${proc.medicineId}`,
      });
    }
  }
  for (const exp of expiryItems) {
    if (exp.expiryRisk === 'Expired' || (exp.projectedUnusedUnits > 0 && exp.daysUntilExpiry <= 45)) {
      prioritisedActions.push({
        id: `act-exp-${exp.batchId}`,
        priority: exp.daysUntilExpiry <= 20 ? 'P1' : 'P2',
        impactScore: (exp.daysUntilExpiry <= 0 ? 110 : exp.daysUntilExpiry <= 20 ? 88 : 55) + Math.min(25, exp.projectedUnusedUnits),
        category: 'Expiry Mitigation',
        affectedFacility: exp.facilityShortName,
        title: `${exp.recommendedAction}: ${exp.projectedUnusedUnits} ${exp.unit} of ${exp.medicineName} (Batch ${exp.batchNumber}) at ${exp.facilityShortName}`,
        deterministicMetrics: {
          daysUntilExpiry: exp.daysUntilExpiry,
          batchQuantity: exp.quantity,
          expectedConsumedBeforeExpiry: exp.expectedConsumedBeforeExpiry,
          projectedUnusedUnits: exp.projectedUnusedUnits,
          estimatedWasteValue: exp.estimatedWasteValue,
        },
        detail:
          exp.daysUntilExpiry <= 0
            ? `Batch ${exp.batchNumber} expired ${Math.abs(exp.daysUntilExpiry)} day(s) ago and is excluded from usable stock. Quarantine all ${exp.quantity} ${exp.unit}.`
            : `Batch expires on ${exp.expiryDate} (${exp.daysUntilExpiry} days). At ${exp.avgDailyDemand} ${exp.unit}/day, ~${exp.expectedConsumedBeforeExpiry} ${exp.unit} will be used locally via FEFO, leaving ${exp.projectedUnusedUnits} ${exp.unit} ($${exp.estimatedWasteValue.toFixed(2)}) at risk of waste.`,
        targetTab: 'expiry',
        refId: exp.batchId,
      });
    }
  }

  const pOrder = { P1: 0, P2: 1, P3: 2 };
  prioritisedActions.sort(
    (a, b) => pOrder[a.priority] - pOrder[b.priority] || b.impactScore - a.impactScore
  );
  prioritisedActions.forEach((act, idx) => {
    act.rank = idx + 1;
  });

  // Dashboard Overview Summary & Charts Data
  const summary = {
    asOfDate,
    totalFacilities: store.facilities.length,
    totalMedicinesTracked: store.medicines.length,
    totalInventoryRecords: stockoutPredictions.length,
    totalUsableUnits: stockoutPredictions.reduce((s, p) => s + p.usableStock, 0),
    totalCommittedUnits: stockoutPredictions.reduce((s, p) => s + p.committedUnits, 0),
    shortageRiskCount: totalAtRisk,
    criticalShortageCount: criticalPredictions.length,
    highShortageCount: highPredictions.length,
    nearExpiryBatchCount: nearExpiryBatches.length,
    totalProjectedUnusedUnits,
    totalProjectedWasteValue,
    surplusUnits: totalSurplusUnits,
    feasibleTransferProposals: redistributionProposals.length,
    totalTransferableUnits,
    approvedTransfersCount: (store.transfers || []).filter((t) => t.status === 'approved').length,
    procurementOrdersNeeded: activeProcurements.length,
    totalProcurementUnits,
    totalProcurementCost,
  };

  // Facility-level Comparison & Analytics
  const facilityComparison = store.facilities.map((fac, idx) => {
    const items = stockoutPredictions.filter((p) => p.facilityId === fac.id);
    const facExpiry = expiryItems.filter(
      (e) => e.facilityId === fac.id && e.daysUntilExpiry <= 60 && e.projectedUnusedUnits > 0
    );
    const facProcs = activeProcurements.filter((p) => p.facilityId === fac.id);
    const activeCoverDays = items
      .filter((i) => i.daysUntilStockout !== null)
      .map((i) => i.daysUntilStockout);
    const avgCoverageDays =
      activeCoverDays.length > 0
        ? round1(activeCoverDays.reduce((s, d) => s + d, 0) / activeCoverDays.length)
        : null;
    const defaultPos = [
      { x: 20, y: 24 },
      { x: 50, y: 50 },
      { x: 82, y: 26 },
      { x: 24, y: 78 },
    ][idx % 4];

    return {
      facilityId: fac.id,
      code: fac.code,
      name: fac.name,
      shortName: fac.shortName,
      type: fac.type,
      region: fac.region,
      bedCount: fac.bedCount,
      leadTimeDays: fac.leadTimeDays,
      networkPos: fac.networkPos || defaultPos,
      trackedMedicinesCount: items.length,
      totalUsableStock: items.reduce((s, i) => s + i.usableStock, 0),
      committedUnits: items.reduce((s, i) => s + i.committedUnits, 0),
      avgDailyBurn: round2(items.reduce((s, i) => s + i.avgDailyDemand, 0)),
      avgCoverageDays,
      criticalCount: items.filter((i) => i.riskLevel === 'Critical').length,
      highCount: items.filter((i) => i.riskLevel === 'High').length,
      mediumCount: items.filter((i) => i.riskLevel === 'Medium').length,
      lowCount: items.filter((i) => i.riskLevel === 'Low').length,
      surplusUnits: items.reduce((s, i) => s + i.surplusUnits, 0),
      shortageUnits: items.reduce((s, i) => s + i.shortageUnits, 0),
      nearExpiryUnusedUnits: facExpiry.reduce((s, e) => s + e.projectedUnusedUnits, 0),
      nearExpiryRiskValue: round2(facExpiry.reduce((s, e) => s + e.estimatedWasteValue, 0)),
      procurementSpend: round2(facProcs.reduce((s, p) => s + p.estimatedOrderCost, 0)),
      inboundTransferUnits: redistributionProposals
        .filter((r) => r.destinationFacilityId === fac.id)
        .reduce((s, r) => s + r.recommendedQty, 0),
      outboundTransferUnits: redistributionProposals
        .filter((r) => r.sourceFacilityId === fac.id)
        .reduce((s, r) => s + r.recommendedQty, 0),
    };
  });

  // Centralised Alerts & Notifications Feed
  const centralisedAlerts = [
    ...criticalPredictions.map((p) => ({
      id: `alert-stock-${p.inventoryId}`,
      severity: 'critical',
      category: 'Stockout Critical',
      facilityId: p.facilityId,
      facilityName: p.facilityShortName,
      medicineName: p.medicineName,
      title: `${p.medicineName} critical at ${p.facilityShortName}`,
      detail: `${p.usableStock} ${p.unit} remaining (${p.daysUntilStockout ?? 'N/A'}d cover vs ${p.leadTimeDays}d lead time).`,
      targetTab: 'stockout',
    })),
    ...expiryItems
      .filter((e) => e.expiryRisk === 'Expired' || (e.expiryRisk === 'Critical' && e.projectedUnusedUnits > 0))
      .map((e) => ({
        id: `alert-exp-${e.batchId}`,
        severity: e.expiryRisk === 'Expired' ? 'critical' : 'warning',
        category: e.expiryRisk === 'Expired' ? 'Expired Batch' : 'Expiry Risk',
        facilityId: e.facilityId,
        facilityName: e.facilityShortName,
        medicineName: e.medicineName,
        title: `Batch ${e.batchNumber} (${e.medicineName}) at ${e.facilityShortName}`,
        detail:
          e.daysUntilExpiry <= 0
            ? `Expired ${Math.abs(e.daysUntilExpiry)}d ago (${e.quantity} ${e.unit}). Quarantine immediately.`
            : `Expires in ${e.daysUntilExpiry}d with ${e.projectedUnusedUnits} ${e.unit} ($${e.estimatedWasteValue.toFixed(2)}) projected unused.`,
        targetTab: 'expiry',
      })),
    ...highPredictions.map((p) => ({
      id: `alert-high-${p.inventoryId}`,
      severity: 'warning',
      category: 'Safety Buffer Breach',
      facilityId: p.facilityId,
      facilityName: p.facilityShortName,
      medicineName: p.medicineName,
      title: `${p.medicineName} low at ${p.facilityShortName}`,
      detail: `${p.daysUntilStockout ?? 'N/A'}d cover falls within ${p.leadTimeDays + p.safetyStockDays}d lead+safety buffer.`,
      targetTab: 'stockout',
    })),
    ...redistributionProposals.slice(0, 4).map((r) => ({
      id: `alert-prop-${r.id}`,
      severity: 'info',
      category: 'Transfer Ready',
      facilityId: r.destinationFacilityId,
      facilityName: r.destinationFacilityName,
      medicineName: r.medicineName,
      title: `Transfer ${r.recommendedQty} ${r.unit} ${r.medicineName}: ${r.sourceFacilityName} → ${r.destinationFacilityName}`,
      detail: `${r.transportHours}h transit · lifts recipient to ${r.postTransferRecipientDays ?? 'N/A'}d cover.`,
      targetTab: 'redistribution',
    })),
  ];

  // Inventory Distribution by Facility for Charts
  const facilityDistribution = facilityComparison.map((fc) => ({
    facilityId: fc.facilityId,
    name: fc.shortName,
    totalUnits: fc.totalUsableStock,
    surplusUnits: fc.surplusUnits,
    shortageUnits: fc.shortageUnits,
    criticalCount: fc.criticalCount,
    highCount: fc.highCount,
  }));

  // Inventory Distribution by Medicine across Facilities
  const medicineDistribution = store.medicines.map((med) => {
    const row = {
      medicineId: med.id,
      medicineName: med.name,
      unit: med.unit,
      totalUnits: 0,
    };
    for (const fac of store.facilities) {
      const rec = stockoutPredictions.find(
        (p) => p.medicineId === med.id && p.facilityId === fac.id
      );
      row[fac.code] = rec ? rec.usableStock : 0;
      row.totalUnits += rec ? rec.usableStock : 0;
    }
    return row;
  });

  return {
    meta: {
      ...store.meta,
      computedAt: new Date().toISOString(),
      asOfDate,
    },
    summary,
    facilities: store.facilities,
    medicines: store.medicines,
    transportMatrix: store.transportMatrix,
    facilityComparison,
    centralisedAlerts,
    stockoutPredictions,
    expiryItems,
    redistributionProposals,
    transfers: store.transfers || [],
    procurementPlan,
    decisionIntelligence: {
      headline: `${criticalPredictions.length} Critical and ${highPredictions.length} High stockout risks detected across ${store.facilities.length} facilities; ${redistributionProposals.length} smart redistribution proposal(s) (${totalTransferableUnits} units) and ${activeProcurements.length} external procurement recommendation(s) generated.`,
      deterministicSummary: {
        algorithm: 'Deterministic FEFO + Moving Average + Lead-Time Buffer Model',
        criticalStockouts: criticalPredictions.length,
        highStockouts: highPredictions.length,
        totalSurplusUnits,
        totalTransferableUnits,
        totalProcurementUnits,
        totalProcurementCost,
        totalProjectedUnusedUnits,
        totalProjectedWasteValue,
      },
      generatedSummary: {
        basis: 'Synthesized strictly from above deterministic outputs',
        narrative: `Network analysis identifies ${criticalPredictions.length} immediate lead-time breaches and ${highPredictions.length} safety-buffer breaches. Intra-network FEFO redistribution can resolve ${totalTransferableUnits} units across ${redistributionProposals.length} safe transfer routes (protecting donor safety stock and ${summary.totalCommittedUnits} committed units), while ${activeProcurements.length} external purchase order(s) (${totalProcurementUnits} units, $${totalProcurementCost.toFixed(2)}) are required where donor surplus does not exist.`,
      },
      shortageDrivers,
      medicineStrategyBriefs,
      expirySummary: {
        nearExpiryCount: nearExpiryBatches.length,
        totalProjectedUnusedUnits,
        totalProjectedWasteValue,
        topItems: expiryItems.filter((e) => e.projectedUnusedUnits > 0).slice(0, 5),
      },
      prioritisedActions,
    },
    charts: {
      facilityDistribution,
      medicineDistribution,
      riskBreakdown: [
        {
          name: 'Critical',
          count: stockoutPredictions.filter((p) => p.riskLevel === 'Critical').length,
          color: '#DC2626',
        },
        {
          name: 'High',
          count: stockoutPredictions.filter((p) => p.riskLevel === 'High').length,
          color: '#EA580C',
        },
        {
          name: 'Medium',
          count: stockoutPredictions.filter((p) => p.riskLevel === 'Medium').length,
          color: '#D97706',
        },
        {
          name: 'Low',
          count: stockoutPredictions.filter((p) => p.riskLevel === 'Low').length,
          color: '#0D9488',
        },
      ],
    },
    activityLog: (store.activityLog || []).slice(0, 25),
  };
}
