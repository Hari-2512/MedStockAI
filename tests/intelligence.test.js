import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeedData } from '../server/data/seed.js';
import { computeFullIntelligence } from '../server/intelligence.js';

const AS_OF = '2026-12-08';

test('deterministic intelligence produces identical results for identical inputs', () => {
  const seedA = createSeedData(AS_OF);
  const seedB = createSeedData(AS_OF);
  const outA = computeFullIntelligence(seedA, AS_OF);
  const outB = computeFullIntelligence(seedB, AS_OF);

  // Exclude runtime timestamps when asserting determinism
  outA.meta.computedAt = 'fixed';
  outB.meta.computedAt = 'fixed';
  outA.meta.seededAt = 'fixed';
  outB.meta.seededAt = 'fixed';
  outA.activityLog = [];
  outB.activityLog = [];
  assert.deepEqual(outA, outB);
});

test('Medicine X scenario matches A=5 (Critical), B=100 (Low/Surplus), C=20 (High)', () => {
  const seed = createSeedData(AS_OF);
  const intel = computeFullIntelligence(seed, AS_OF);

  const medX = intel.stockoutPredictions.filter((p) => p.medicineId === 'med-x');
  const facA = medX.find((p) => p.facilityId === 'fac-a');
  const facB = medX.find((p) => p.facilityId === 'fac-b');
  const facC = medX.find((p) => p.facilityId === 'fac-c');

  assert.equal(facA.usableStock, 5);
  assert.equal(facA.riskLevel, 'Critical');
  assert.equal(facA.daysUntilStockout, 2);

  assert.equal(facB.usableStock, 100);
  assert.equal(facB.riskLevel, 'Low');
  assert.ok(facB.surplusUnits > 0);

  assert.equal(facC.usableStock, 20);
  assert.equal(facC.riskLevel, 'High');
});

test('FIFO expiry intelligence calculates projected unused units accurately', () => {
  const seed = createSeedData(AS_OF);
  const intel = computeFullIntelligence(seed, AS_OF);

  const paracetamolBatch = intel.expiryItems.find((e) => e.batchId === 'bat-a-par-1');
  assert.ok(paracetamolBatch);
  // 70 units expiring in 16 days at 2.5/day => 40 consumed, 30 unused
  assert.equal(paracetamolBatch.expectedConsumedBeforeExpiry, 40);
  assert.equal(paracetamolBatch.projectedUnusedUnits, 30);
  assert.equal(paracetamolBatch.expiryRisk, 'Critical');

  const oxytocinBatch = intel.expiryItems.find((e) => e.batchId === 'bat-b-oxy-1');
  assert.ok(oxytocinBatch);
  // 55 units expiring in 20 days at 1.5/day => 30 consumed, 25 unused
  assert.equal(oxytocinBatch.expectedConsumedBeforeExpiry, 30);
  assert.equal(oxytocinBatch.projectedUnusedUnits, 25);
});

test('smart redistribution matches Facility B surplus of Medicine X to A and C without breaching donor buffer', () => {
  const seed = createSeedData(AS_OF);
  const intel = computeFullIntelligence(seed, AS_OF);

  const medXProps = intel.redistributionProposals.filter((p) => p.medicineId === 'med-x');
  assert.ok(medXProps.length >= 2);

  const toA = medXProps.find((p) => p.destinationFacilityId === 'fac-a');
  const toC = medXProps.find((p) => p.destinationFacilityId === 'fac-c');
  assert.ok(toA && toA.sourceFacilityId === 'fac-b');
  assert.ok(toC && toC.sourceFacilityId === 'fac-b');

  const totalOutFromB = medXProps.reduce((s, p) => s + p.recommendedQty, 0);
  const facB = intel.stockoutPredictions.find(
    (p) => p.facilityId === 'fac-b' && p.medicineId === 'med-x'
  );
  assert.ok(facB.usableStock - totalOutFromB >= facB.targetHealthyUnits);
});

test('network-wide shortage (Ceftriaxone) triggers external procurement instead of redistribution', () => {
  const seed = createSeedData(AS_OF);
  const intel = computeFullIntelligence(seed, AS_OF);

  const cefProps = intel.redistributionProposals.filter((p) => p.medicineId === 'med-cef');
  assert.equal(cefProps.length, 0);

  const cefProcs = intel.procurementPlan.filter(
    (p) => p.medicineId === 'med-cef' && p.recommendedPurchaseQty > 0
  );
  assert.equal(cefProcs.length, 4);
});

test('predictive engine handles missing historical data and zero consumption safely', () => {
  const seed = createSeedData(AS_OF);
  const facAMedX = seed.inventory.find(
    (r) => r.facilityId === 'fac-a' && r.medicineId === 'med-x'
  );
  const facCMedX = seed.inventory.find(
    (r) => r.facilityId === 'fac-c' && r.medicineId === 'med-x'
  );
  facAMedX.consumptionHistory = [];
  facCMedX.consumptionHistory = [
    { date: '2026-12-06', unitsUsed: 0 },
    { date: '2026-12-07', unitsUsed: 0 },
  ];

  const intel = computeFullIntelligence(seed, AS_OF);
  const predA = intel.stockoutPredictions.find((p) => p.inventoryId === 'inv-fac-a-med-x');
  const predC = intel.stockoutPredictions.find((p) => p.inventoryId === 'inv-fac-c-med-x');

  assert.equal(predA.hasHistoricalData, false);
  assert.equal(predA.demandStatus, 'Missing History');
  assert.equal(predA.daysUntilStockout, null);
  assert.equal(predA.projectedStockoutDate, null);

  assert.equal(predC.hasHistoricalData, true);
  assert.equal(predC.demandStatus, 'Zero Consumption');
  assert.equal(predC.avgDailyDemand, 0);
  assert.equal(predC.daysUntilStockout, null);
});

test('donor committed inventory is protected from redistribution surplus', () => {
  const seed = createSeedData(AS_OF);
  const facBMedX = seed.inventory.find(
    (r) => r.facilityId === 'fac-b' && r.medicineId === 'med-x'
  );
  // Facility B has 100 units, targetHealthy = 28. Setting committed = 60 leaves only 12 transferable.
  facBMedX.committedUnits = 60;

  const intel = computeFullIntelligence(seed, AS_OF);
  const facBPred = intel.stockoutPredictions.find((p) => p.inventoryId === 'inv-fac-b-med-x');
  assert.equal(facBPred.surplusUnits, 12);

  const medXProps = intel.redistributionProposals.filter((p) => p.medicineId === 'med-x');
  const totalOut = medXProps.reduce((s, p) => s + p.recommendedQty, 0);
  assert.ok(totalOut <= 12);
  assert.ok(facBPred.usableStock - totalOut >= facBPred.targetHealthyUnits + 60);
});
