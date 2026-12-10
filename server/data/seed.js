export function addDaysISO(baseDateStr, days) {
  const [y, m, d] = baseDateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function buildHistory(baseDate, dailyPattern) {
  const len = dailyPattern.length;
  return dailyPattern.map((unitsUsed, idx) => ({
    date: addDaysISO(baseDate, -(len - idx)),
    unitsUsed,
  }));
}

export function createSeedData(asOfDate = todayISO()) {
  const facilities = [
    {
      id: 'fac-a',
      code: 'FAC-A',
      name: 'Facility A – District General Hospital',
      shortName: 'Facility A (District General)',
      type: 'Acute Care Hospital',
      region: 'North District',
      leadTimeDays: 4,
      bedCount: 240,
      contact: 'Dr. Elena Rostova · Pharmacy Lead',
      networkPos: { x: 20, y: 24 },
    },
    {
      id: 'fac-b',
      code: 'FAC-B',
      name: 'Facility B – Regional Medical Hub',
      shortName: 'Facility B (Regional Hub)',
      type: 'Regional Depot & Teaching Hospital',
      region: 'Central Metro',
      leadTimeDays: 2,
      bedCount: 520,
      contact: 'Marcus Vance · Supply Director',
      networkPos: { x: 50, y: 50 },
    },
    {
      id: 'fac-c',
      code: 'FAC-C',
      name: 'Facility C – Rural Community Clinic',
      shortName: 'Facility C (Rural Clinic)',
      type: 'Primary Health Clinic',
      region: 'East Valley',
      leadTimeDays: 6,
      bedCount: 48,
      contact: 'Nurse Priya Nair · Clinic Coordinator',
      networkPos: { x: 82, y: 26 },
    },
    {
      id: 'fac-d',
      code: 'FAC-D',
      name: 'Facility D – Maternal & Pediatric Center',
      shortName: 'Facility D (Maternal Center)',
      type: 'Specialty Clinic',
      region: 'West Highland',
      leadTimeDays: 5,
      bedCount: 95,
      contact: 'Dr. Samuel Okafor · Chief Pharmacist',
      networkPos: { x: 24, y: 78 },
    },
  ];

  // Simulated transport times in hours between facilities
  const transportMatrix = {
    'fac-a': { 'fac-a': 0, 'fac-b': 4, 'fac-c': 9, 'fac-d': 7 },
    'fac-b': { 'fac-a': 4, 'fac-b': 0, 'fac-c': 6, 'fac-d': 5 },
    'fac-c': { 'fac-a': 9, 'fac-b': 6, 'fac-c': 0, 'fac-d': 11 },
    'fac-d': { 'fac-a': 7, 'fac-b': 5, 'fac-c': 11, 'fac-d': 0 },
  };

  const medicines = [
    {
      id: 'med-x',
      code: 'MED-X',
      name: 'Medicine X',
      genericName: 'Amoxicillin 500mg Capsules',
      category: 'Antibiotic',
      unit: 'packs',
      safetyStockDays: 5,
      unitCost: 4.5,
      storageCondition: 'Ambient (15–25°C)',
    },
    {
      id: 'med-ins',
      code: 'MED-INS',
      name: 'Insulin Glargine 100U/mL',
      genericName: 'Long-Acting Insulin Pen',
      category: 'Cold-Chain / Diabetes',
      unit: 'vials',
      safetyStockDays: 6,
      unitCost: 22.0,
      storageCondition: 'Refrigerated (2–8°C)',
    },
    {
      id: 'med-oxy',
      code: 'MED-OXY',
      name: 'Oxytocin 10 IU/mL',
      genericName: 'Maternal Uterotonic',
      category: 'Maternal Health',
      unit: 'ampoules',
      safetyStockDays: 6,
      unitCost: 3.2,
      storageCondition: 'Refrigerated (2–8°C)',
    },
    {
      id: 'med-para',
      code: 'MED-PARA',
      name: 'Paracetamol 500mg IV',
      genericName: 'Acetaminophen Infusion',
      category: 'Analgesic / Antipyretic',
      unit: 'bottles',
      safetyStockDays: 5,
      unitCost: 2.8,
      storageCondition: 'Ambient (15–25°C)',
    },
    {
      id: 'med-ors',
      code: 'MED-ORS',
      name: 'ORS Rehydration Salts',
      genericName: 'WHO Low-Osmolarity Oral Salts',
      category: 'Pediatric / Emergency',
      unit: 'sachets',
      safetyStockDays: 5,
      unitCost: 0.65,
      storageCondition: 'Dry Ambient',
    },
    {
      id: 'med-cef',
      code: 'MED-CEF',
      name: 'Ceftriaxone 1g Injection',
      genericName: 'Broad-Spectrum Cephalosporin',
      category: 'Critical Care Antibiotic',
      unit: 'vials',
      safetyStockDays: 6,
      unitCost: 6.4,
      storageCondition: 'Ambient (<25°C)',
    },
  ];

  const inventory = [
    // ===== MEDICINE X SCENARIO: A = 5, B = 100, C = 20 =====
    {
      id: 'inv-fac-a-med-x',
      facilityId: 'fac-a',
      medicineId: 'med-x',
      batches: [
        {
          id: 'bat-a-mx-1',
          batchNumber: 'MX-2026-041',
          quantity: 5,
          expiryDate: addDaysISO(asOfDate, 120),
          receivedDate: addDaysISO(asOfDate, -45),
        },
      ],
      consumptionHistory: buildHistory(asOfDate, [2, 3, 2, 2, 3, 3, 2, 2, 3, 3, 2, 3, 3, 2]), // avg 2.5/day -> 2.0 days left (Critical <= 4d leadTime)
    },
    {
      id: 'inv-fac-b-med-x',
      facilityId: 'fac-b',
      medicineId: 'med-x',
      committedUnits: 6,
      batches: [
        {
          id: 'bat-b-mx-1',
          batchNumber: 'MX-2026-019',
          quantity: 42,
          expiryDate: addDaysISO(asOfDate, 34), // Expiring soon! At 2.0/day -> 68 usable days? Wait: 42 units need 21 days, 34 days left -> fine if FIFO, OR if 42 in 34 days = 34*2=68 capacity so consumed, let's make batch 1 tighter or batch 2 later
          receivedDate: addDaysISO(asOfDate, -110),
        },
        {
          id: 'bat-b-mx-2',
          batchNumber: 'MX-2026-088',
          quantity: 58,
          expiryDate: addDaysISO(asOfDate, 210),
          receivedDate: addDaysISO(asOfDate, -18),
        },
      ],
      consumptionHistory: buildHistory(asOfDate, [2, 2, 1, 2, 3, 2, 2, 2, 1, 2, 3, 2, 2, 2]), // avg 2.0/day -> 50 days left (Low risk / Surplus!)
    },
    {
      id: 'inv-fac-c-med-x',
      facilityId: 'fac-c',
      medicineId: 'med-x',
      batches: [
        {
          id: 'bat-c-mx-1',
          batchNumber: 'MX-2026-052',
          quantity: 20,
          expiryDate: addDaysISO(asOfDate, 150),
          receivedDate: addDaysISO(asOfDate, -30),
        },
      ],
      consumptionHistory: buildHistory(asOfDate, [2, 2, 3, 2, 2, 2, 3, 2, 2, 2, 3, 2, 2, 2]), // avg 2.21/day -> 9.0 days left (High: <= 6+5=11)
    },

    // ===== INSULIN GLARGINE: C has surplus, B & D in shortage =====
    {
      id: 'inv-fac-a-med-ins',
      facilityId: 'fac-a',
      medicineId: 'med-ins',
      batches: [
        {
          id: 'bat-a-ins-1',
          batchNumber: 'INS-882A',
          quantity: 44,
          expiryDate: addDaysISO(asOfDate, 135),
          receivedDate: addDaysISO(asOfDate, -25),
        },
      ],
      consumptionHistory: buildHistory(asOfDate, [2, 2, 3, 2, 2, 2, 2, 3, 2, 2, 2, 2, 3, 2]), // avg 2.21/day -> 19.9 days (Low)
    },
    {
      id: 'inv-fac-b-med-ins',
      facilityId: 'fac-b',
      medicineId: 'med-ins',
      batches: [
        {
          id: 'bat-b-ins-1',
          batchNumber: 'INS-790B',
          quantity: 8,
          expiryDate: addDaysISO(asOfDate, 95),
          receivedDate: addDaysISO(asOfDate, -40),
        },
      ],
      consumptionHistory: buildHistory(asOfDate, [3, 4, 3, 3, 4, 3, 3, 3, 4, 3, 4, 3, 3, 4]), // avg 3.36/day -> 2.4 days (High/Critical: lead 2 + safety 6)
    },
    {
      id: 'inv-fac-c-med-ins',
      facilityId: 'fac-c',
      medicineId: 'med-ins',
      batches: [
        {
          id: 'bat-c-ins-1',
          batchNumber: 'INS-901C',
          quantity: 38,
          expiryDate: addDaysISO(asOfDate, 24), // Expiring in 24 days! At 1.5/day, C can only consume 36 -> 2+ unused, and second batch also sits behind!
          receivedDate: addDaysISO(asOfDate, -85),
        },
        {
          id: 'bat-c-ins-2',
          batchNumber: 'INS-944C',
          quantity: 46,
          expiryDate: addDaysISO(asOfDate, 165),
          receivedDate: addDaysISO(asOfDate, -14),
        },
      ],
      consumptionHistory: buildHistory(asOfDate, [1, 1, 2, 1, 1, 2, 1, 1, 2, 1, 1, 1, 2, 1]), // avg 1.29/day -> 65 days (Surplus + imminent expiry waste!)
    },
    {
      id: 'inv-fac-d-med-ins',
      facilityId: 'fac-d',
      medicineId: 'med-ins',
      batches: [
        {
          id: 'bat-d-ins-1',
          batchNumber: 'INS-811D',
          quantity: 7,
          expiryDate: addDaysISO(asOfDate, 110),
          receivedDate: addDaysISO(asOfDate, -30),
        },
      ],
      consumptionHistory: buildHistory(asOfDate, [2, 2, 2, 3, 2, 2, 2, 3, 2, 2, 2, 2, 3, 2]), // avg 2.21/day -> 3.2 days (Critical <= 5d leadTime)
    },

    // ===== OXYTOCIN 10 IU/mL: Expiry pressure at B, low at C =====
    {
      id: 'inv-fac-a-med-oxy',
      facilityId: 'fac-a',
      medicineId: 'med-oxy',
      batches: [
        {
          id: 'bat-a-oxy-1',
          batchNumber: 'OXY-401A',
          quantity: 30,
          expiryDate: addDaysISO(asOfDate, 140),
          receivedDate: addDaysISO(asOfDate, -20),
        },
      ],
      consumptionHistory: buildHistory(asOfDate, [1, 2, 1, 2, 2, 1, 2, 1, 2, 1, 2, 2, 1, 2]), // avg 1.57/day -> 19.1 days (Low)
    },
    {
      id: 'inv-fac-b-med-oxy',
      facilityId: 'fac-b',
      medicineId: 'med-oxy',
      batches: [
        {
          id: 'bat-b-oxy-1',
          batchNumber: 'OXY-212B',
          quantity: 55,
          expiryDate: addDaysISO(asOfDate, 20), // 55 units expiring in 20 days at 1.5/day -> only 30 consumed, 25 wasted unless redistributed!
          receivedDate: addDaysISO(asOfDate, -95),
        },
        {
          id: 'bat-b-oxy-2',
          batchNumber: 'OXY-510B',
          quantity: 45,
          expiryDate: addDaysISO(asOfDate, 190),
          receivedDate: addDaysISO(asOfDate, -10),
        },
      ],
      consumptionHistory: buildHistory(asOfDate, [1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2]), // avg 1.5/day
    },
    {
      id: 'inv-fac-c-med-oxy',
      facilityId: 'fac-c',
      medicineId: 'med-oxy',
      batches: [
        {
          id: 'bat-c-oxy-1',
          batchNumber: 'OXY-433C',
          quantity: 9,
          expiryDate: addDaysISO(asOfDate, 115),
          receivedDate: addDaysISO(asOfDate, -30),
        },
      ],
      consumptionHistory: buildHistory(asOfDate, [2, 1, 2, 2, 1, 2, 2, 1, 2, 2, 1, 2, 2, 1]), // avg 1.64/day -> 5.5 days (Critical <= 6d leadTime)
    },
    {
      id: 'inv-fac-d-med-oxy',
      facilityId: 'fac-d',
      medicineId: 'med-oxy',
      batches: [
        {
          id: 'bat-d-oxy-1',
          batchNumber: 'OXY-498D',
          quantity: 42,
          expiryDate: addDaysISO(asOfDate, 160),
          receivedDate: addDaysISO(asOfDate, -15),
        },
      ],
      consumptionHistory: buildHistory(asOfDate, [3, 2, 3, 2, 3, 3, 2, 3, 2, 3, 2, 3, 3, 2]), // avg 2.57/day -> 16.3 days (Medium)
    },

    // ===== PARACETAMOL 500mg IV: Near-expiry batch at Facility A =====
    {
      id: 'inv-fac-a-med-para',
      facilityId: 'fac-a',
      medicineId: 'med-para',
      batches: [
        {
          id: 'bat-a-par-1',
          batchNumber: 'PAR-104A',
          quantity: 70,
          expiryDate: addDaysISO(asOfDate, 16), // 16 days * 2.5/day = 40 consumed -> 30 unused!
          receivedDate: addDaysISO(asOfDate, -120),
        },
        {
          id: 'bat-a-par-2',
          batchNumber: 'PAR-380A',
          quantity: 60,
          expiryDate: addDaysISO(asOfDate, 200),
          receivedDate: addDaysISO(asOfDate, -12),
        },
      ],
      consumptionHistory: buildHistory(asOfDate, [2, 3, 2, 3, 2, 3, 2, 3, 2, 3, 2, 3, 2, 3]), // avg 2.5/day
    },
    {
      id: 'inv-fac-b-med-para',
      facilityId: 'fac-b',
      medicineId: 'med-para',
      batches: [
        {
          id: 'bat-b-par-1',
          batchNumber: 'PAR-299B',
          quantity: 90,
          expiryDate: addDaysISO(asOfDate, 180),
          receivedDate: addDaysISO(asOfDate, -20),
        },
      ],
      consumptionHistory: buildHistory(asOfDate, [4, 5, 4, 4, 5, 4, 4, 5, 4, 4, 5, 4, 4, 5]), // avg 4.36/day -> 20.6 days (Low)
    },
    {
      id: 'inv-fac-c-med-para',
      facilityId: 'fac-c',
      medicineId: 'med-para',
      batches: [
        {
          id: 'bat-c-par-1',
          batchNumber: 'PAR-311C',
          quantity: 36,
          expiryDate: addDaysISO(asOfDate, 175),
          receivedDate: addDaysISO(asOfDate, -25),
        },
      ],
      consumptionHistory: buildHistory(asOfDate, [2, 2, 2, 3, 2, 2, 2, 2, 3, 2, 2, 2, 2, 2]), // avg 2.14/day -> 16.8 days (Medium)
    },

    // ===== ORS SACHETS: Large surplus at B, Medium/Low elsewhere =====
    {
      id: 'inv-fac-b-med-ors',
      facilityId: 'fac-b',
      medicineId: 'med-ors',
      committedUnits: 20,
      batches: [
        {
          id: 'bat-b-ors-1',
          batchNumber: 'ORS-620B',
          quantity: 260,
          expiryDate: addDaysISO(asOfDate, 240),
          receivedDate: addDaysISO(asOfDate, -15),
        },
      ],
      consumptionHistory: buildHistory(asOfDate, [6, 7, 5, 6, 8, 6, 6, 7, 5, 6, 7, 6, 6, 7]), // avg 6.29/day -> 41 days (Low)
    },
    {
      id: 'inv-fac-c-med-ors',
      facilityId: 'fac-c',
      medicineId: 'med-ors',
      batches: [
        {
          id: 'bat-c-ors-1',
          batchNumber: 'ORS-589C',
          quantity: 28,
          expiryDate: addDaysISO(asOfDate, 190),
          receivedDate: addDaysISO(asOfDate, -20),
        },
      ],
      consumptionHistory: buildHistory(asOfDate, [4, 5, 4, 4, 5, 4, 4, 5, 4, 5, 4, 4, 5, 4]), // avg 4.36/day -> 6.4 days (High: <= 6+5=11)
    },
    {
      id: 'inv-fac-d-med-ors',
      facilityId: 'fac-d',
      medicineId: 'med-ors',
      batches: [
        {
          id: 'bat-d-ors-1',
          batchNumber: 'ORS-601D',
          quantity: 110,
          expiryDate: addDaysISO(asOfDate, 220),
          receivedDate: addDaysISO(asOfDate, -10),
        },
      ],
      consumptionHistory: buildHistory(asOfDate, [4, 4, 5, 4, 4, 4, 5, 4, 4, 4, 5, 4, 4, 4]), // avg 4.21/day -> 26 days (Low)
    },

    // ===== CEFTRIAXONE 1g: Network-wide shortage -> External Procurement Required! =====
    {
      id: 'inv-fac-a-med-cef',
      facilityId: 'fac-a',
      medicineId: 'med-cef',
      batches: [
        {
          id: 'bat-a-cef-1',
          batchNumber: 'CEF-910A',
          quantity: 14,
          expiryDate: addDaysISO(asOfDate, 155),
          receivedDate: addDaysISO(asOfDate, -18),
        },
      ],
      consumptionHistory: buildHistory(asOfDate, [4, 4, 5, 4, 4, 4, 5, 4, 4, 4, 5, 4, 4, 4]), // avg 4.21/day -> 3.3 days (Critical <= 4d leadTime)
    },
    {
      id: 'inv-fac-b-med-cef',
      facilityId: 'fac-b',
      medicineId: 'med-cef',
      batches: [
        {
          id: 'bat-b-cef-1',
          batchNumber: 'CEF-912B',
          quantity: 24,
          expiryDate: addDaysISO(asOfDate, 170),
          receivedDate: addDaysISO(asOfDate, -14),
        },
      ],
      consumptionHistory: buildHistory(asOfDate, [3, 4, 3, 3, 4, 3, 3, 4, 3, 3, 4, 3, 3, 3]), // avg 3.29/day -> 7.3 days (High: <= 2+6=8)
    },
    {
      id: 'inv-fac-c-med-cef',
      facilityId: 'fac-c',
      medicineId: 'med-cef',
      batches: [
        {
          id: 'bat-c-cef-1',
          batchNumber: 'CEF-915C',
          quantity: 11,
          expiryDate: addDaysISO(asOfDate, 145),
          receivedDate: addDaysISO(asOfDate, -22),
        },
      ],
      consumptionHistory: buildHistory(asOfDate, [2, 3, 2, 2, 3, 2, 2, 3, 2, 2, 3, 2, 2, 2]), // avg 2.29/day -> 4.8 days (Critical <= 6d leadTime)
    },
    {
      id: 'inv-fac-d-med-cef',
      facilityId: 'fac-d',
      medicineId: 'med-cef',
      batches: [
        {
          id: 'bat-d-cef-1',
          batchNumber: 'CEF-918D',
          quantity: 18,
          expiryDate: addDaysISO(asOfDate, 165),
          receivedDate: addDaysISO(asOfDate, -16),
        },
      ],
      consumptionHistory: buildHistory(asOfDate, [2, 2, 3, 2, 2, 2, 3, 2, 2, 2, 3, 2, 2, 2]), // avg 2.21/day -> 8.1 days (High: <= 5+6=11)
    },
  ];

  return {
    meta: {
      systemName: 'MedStockAI',
      prototypeDisclaimer:
        'Simulated Prototype Only — Calculations use deterministic heuristics on simulated facility data and are not clinically validated.',
      seededAt: new Date().toISOString(),
      seedAsOfDate: asOfDate,
    },
    facilities,
    transportMatrix,
    medicines,
    inventory,
    transfers: [], // Approved / rejected transfer records
    rejectedProposalKeys: [], // Keys of dismissed recommendations: `${sourceId}::${destId}::${medId}`
    activityLog: [
      {
        id: 'log-init-1',
        timestamp: new Date().toISOString(),
        type: 'system',
        message: 'Simulated regional network initialized with 4 healthcare facilities and 6 essential medicines.',
      },
    ],
  };
}
