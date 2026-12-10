import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../server/app.js';
import { resetStore } from '../server/store.js';

const AS_OF = '2026-12-08';

async function withTestServer(fn) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'medstockai-test-'));
  const storePath = path.join(tmpDir, 'store.json');
  resetStore(storePath, AS_OF);

  const app = createApp({
    storePath,
    asOfDateProvider: () => AS_OF,
  });

  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    await fn(baseUrl);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

test('GET /api/health and /api/dashboard return simulated prototype data', async () => {
  await withTestServer(async (baseUrl) => {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.status, 'ok');
    assert.equal(health.prototype, true);

    const dashRes = await fetch(`${baseUrl}/api/dashboard`);
    assert.equal(dashRes.status, 200);
    const dash = await dashRes.json();
    assert.equal(dash.summary.totalFacilities, 4);
    assert.equal(dash.summary.totalMedicinesTracked, 6);
  });
});

test('POST /api/transfers/approve atomically updates donor & recipient stock and recalculates risk', async () => {
  await withTestServer(async (baseUrl) => {
    const initial = await (await fetch(`${baseUrl}/api/dashboard`)).json();
    const prop = initial.redistributionProposals.find(
      (p) =>
        p.medicineId === 'med-x' &&
        p.sourceFacilityId === 'fac-b' &&
        p.destinationFacilityId === 'fac-a'
    );
    assert.ok(prop);

    const approveRes = await fetch(`${baseUrl}/api/transfers/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sourceFacilityId: prop.sourceFacilityId,
        destinationFacilityId: prop.destinationFacilityId,
        medicineId: prop.medicineId,
        quantity: prop.recommendedQty,
        proposalKey: prop.proposalKey,
        reasoning: prop.reasoning,
      }),
    });
    assert.equal(approveRes.status, 200);
    const body = await approveRes.json();

    const facA = body.dashboard.stockoutPredictions.find(
      (p) => p.facilityId === 'fac-a' && p.medicineId === 'med-x'
    );
    const facB = body.dashboard.stockoutPredictions.find(
      (p) => p.facilityId === 'fac-b' && p.medicineId === 'med-x'
    );

    assert.equal(facA.usableStock, 5 + prop.recommendedQty);
    assert.equal(facB.usableStock, 100 - prop.recommendedQty);
    assert.equal(facA.riskLevel, 'Low');
    assert.equal(body.dashboard.transfers.length, 1);
    assert.equal(body.dashboard.transfers[0].status, 'approved');
  });
});

test('POST /api/inventory, PATCH /api/inventory/:id, and POST /api/reset work end-to-end', async () => {
  await withTestServer(async (baseUrl) => {
    const addRes = await fetch(`${baseUrl}/api/inventory`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        facilityId: 'fac-a',
        medicineId: 'med-x',
        batchNumber: 'MX-TEST-01',
        quantity: 45,
        expiryDate: '2027-06-01',
      }),
    });
    assert.equal(addRes.status, 201);
    const added = await addRes.json();
    const facA = added.dashboard.stockoutPredictions.find(
      (p) => p.facilityId === 'fac-a' && p.medicineId === 'med-x'
    );
    assert.equal(facA.usableStock, 50);

    // Record 10 units dispensed
    const patchRes = await fetch(`${baseUrl}/api/inventory/inv-fac-a-med-x`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ recordConsumptionUnits: 10 }),
    });
    assert.equal(patchRes.status, 200);
    const patched = await patchRes.json();
    const facAAfterDispense = patched.dashboard.stockoutPredictions.find(
      (p) => p.facilityId === 'fac-a' && p.medicineId === 'med-x'
    );
    assert.equal(facAAfterDispense.usableStock, 40);

    // Reset demo data
    const resetRes = await fetch(`${baseUrl}/api/reset`, { method: 'POST' });
    assert.equal(resetRes.status, 200);
    const resetBody = await resetRes.json();
    const facAReset = resetBody.dashboard.stockoutPredictions.find(
      (p) => p.facilityId === 'fac-a' && p.medicineId === 'med-x'
    );
    assert.equal(facAReset.usableStock, 5);
  });
});

test('POST /api/transfers/approve rejects transfers breaching donor safety/committed buffer & dispensing never goes negative', async () => {
  await withTestServer(async (baseUrl) => {
    // Attempt to transfer 95 units out of Facility B (100 units, 28 safety + 6 committed = 34 protected)
    const badTransferRes = await fetch(`${baseUrl}/api/transfers/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sourceFacilityId: 'fac-b',
        destinationFacilityId: 'fac-a',
        medicineId: 'med-x',
        quantity: 95,
      }),
    });
    assert.equal(badTransferRes.status, 409);

    // Dispense 999 units at Facility A (only 5 usable) -> must clamp at 0, never negative
    const overDispenseRes = await fetch(`${baseUrl}/api/inventory/inv-fac-a-med-x`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ recordConsumptionUnits: 999 }),
    });
    assert.equal(overDispenseRes.status, 200);
    const overDispensed = await overDispenseRes.json();
    const facA = overDispensed.dashboard.stockoutPredictions.find(
      (p) => p.inventoryId === 'inv-fac-a-med-x'
    );
    assert.equal(facA.usableStock, 0);
  });
});

test('POST /api/simulate and GET /api/export/csv work without mutating live data', async () => {
  await withTestServer(async (baseUrl) => {
    const simRes = await fetch(`${baseUrl}/api/simulate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        overrides: [
          {
            facilityId: 'fac-a',
            medicineId: 'med-x',
            stockQuantity: 120,
            dailyDemand: 2.5,
          },
        ],
      }),
    });
    assert.equal(simRes.status, 200);
    const simBody = await simRes.json();
    const simFacA = simBody.simulated.stockoutPredictions.find(
      (p) => p.inventoryId === 'inv-fac-a-med-x'
    );
    assert.equal(simFacA.usableStock, 120);
    assert.equal(simFacA.riskLevel, 'Low');

    // Live store must remain untouched (5 units)
    const liveDash = await (await fetch(`${baseUrl}/api/dashboard`)).json();
    const liveFacA = liveDash.stockoutPredictions.find(
      (p) => p.inventoryId === 'inv-fac-a-med-x'
    );
    assert.equal(liveFacA.usableStock, 5);

    const csvRes = await fetch(`${baseUrl}/api/export/csv`);
    assert.equal(csvRes.status, 200);
    assert.match(csvRes.headers.get('content-type'), /text\/csv/);
    const csvText = await csvRes.text();
    assert.match(csvText, /SECTION 1: PREDICTIVE STOCKOUT INTELLIGENCE/);
    assert.match(csvText, /SECTION 2: FEFO EXPIRY INTELLIGENCE/);
  });
});

test('Complete end-to-end Medicine X workflow: scenario -> approve -> duplicate block -> reject -> alerts & decisions update -> reset', async () => {
  await withTestServer(async (baseUrl) => {
    // 1-3. Verify initial Medicine X scenario (Fac A=5 Critical, Fac B=100 Low, Fac C=20 High)
    const initial = await (await fetch(`${baseUrl}/api/dashboard`)).json();
    const getMedX = (dash, facId) =>
      dash.stockoutPredictions.find((p) => p.facilityId === facId && p.medicineId === 'med-x');

    assert.equal(getMedX(initial, 'fac-a').usableStock, 5);
    assert.equal(getMedX(initial, 'fac-a').riskLevel, 'Critical');
    assert.ok(getMedX(initial, 'fac-a').projectedStockoutDate);
    assert.equal(getMedX(initial, 'fac-b').usableStock, 100);
    assert.equal(getMedX(initial, 'fac-b').committedUnits, 6);
    assert.equal(getMedX(initial, 'fac-c').usableStock, 20);
    assert.equal(getMedX(initial, 'fac-c').riskLevel, 'High');

    // Verify alert exists for Facility A Medicine X before transfer
    assert.ok(
      initial.centralisedAlerts.some((a) => a.id === 'alert-stock-inv-fac-a-med-x')
    );

    // 4-7. Verify redistribution proposal B -> A respects donor buffer + committed reserve + expiry + transit
    const propA = initial.redistributionProposals.find(
      (p) =>
        p.medicineId === 'med-x' &&
        p.sourceFacilityId === 'fac-b' &&
        p.destinationFacilityId === 'fac-a'
    );
    assert.ok(propA);
    assert.equal(propA.recommendedQty, 35);
    assert.equal(propA.donorProtectedStock, 34); // 28 healthy target + 6 committed

    // 8-9. Approve transfer with idempotencyKey
    const approvePayload = {
      sourceFacilityId: propA.sourceFacilityId,
      destinationFacilityId: propA.destinationFacilityId,
      medicineId: propA.medicineId,
      quantity: propA.recommendedQty,
      proposalKey: propA.proposalKey,
      idempotencyKey: `${propA.proposalKey}::35::5`,
      reasoning: propA.reasoning,
    };
    const appRes = await fetch(`${baseUrl}/api/transfers/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(approvePayload),
    });
    assert.equal(appRes.status, 200);
    const afterApp = (await appRes.json()).dashboard;

    assert.equal(getMedX(afterApp, 'fac-b').usableStock, 65);
    assert.equal(getMedX(afterApp, 'fac-a').usableStock, 40);

    // Duplicate submission must be blocked with 409 and NOT modify inventory again
    const dupRes = await fetch(`${baseUrl}/api/transfers/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(approvePayload),
    });
    assert.equal(dupRes.status, 409);
    const afterDupCheck = await (await fetch(`${baseUrl}/api/dashboard`)).json();
    assert.equal(getMedX(afterDupCheck, 'fac-b').usableStock, 65);
    assert.equal(getMedX(afterDupCheck, 'fac-a').usableStock, 40);

    // 10-11. Stockout, procurement, alerts, and decision explanations updated dynamically
    assert.equal(getMedX(afterApp, 'fac-a').riskLevel, 'Low');
    assert.equal(
      afterApp.centralisedAlerts.some((a) => a.id === 'alert-stock-inv-fac-a-med-x'),
      false
    );
    const procA = afterApp.procurementPlan.find(
      (p) => p.facilityId === 'fac-a' && p.medicineId === 'med-x'
    );
    assert.equal(procA.recommendedPurchaseQty, 0);
    assert.equal(procA.procurementStatus, 'Sufficient');

    // Reject remaining Medicine X proposal B -> C and verify audit log + removal from active proposals
    const propC = afterApp.redistributionProposals.find(
      (p) =>
        p.medicineId === 'med-x' &&
        p.sourceFacilityId === 'fac-b' &&
        p.destinationFacilityId === 'fac-c'
    );
    assert.ok(propC);
    const rejRes = await fetch(`${baseUrl}/api/transfers/reject`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sourceFacilityId: propC.sourceFacilityId,
        destinationFacilityId: propC.destinationFacilityId,
        medicineId: propC.medicineId,
        quantity: propC.recommendedQty,
        proposalKey: propC.proposalKey,
        rejectionReason: 'Held for emergency reserve.',
      }),
    });
    assert.equal(rejRes.status, 200);
    const afterRej = (await rejRes.json()).dashboard;
    assert.equal(
      afterRej.redistributionProposals.some((p) => p.proposalKey === propC.proposalKey),
      false
    );
    assert.ok(
      afterRej.transfers.some(
        (t) => t.proposalKey === propC.proposalKey && t.status === 'rejected'
      )
    );

    // Reset restores clean initial dataset
    const resetDash = (
      await (await fetch(`${baseUrl}/api/reset`, { method: 'POST' })).json()
    ).dashboard;
    assert.equal(getMedX(resetDash, 'fac-a').usableStock, 5);
    assert.equal(getMedX(resetDash, 'fac-b').usableStock, 100);
    assert.equal(resetDash.transfers.length, 0);
  });
});
