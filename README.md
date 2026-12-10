# MedStockAI — AI-Powered Medicine Supply Intelligence & Redistribution Platform

> **Disclaimer:** MedStockAI is a **simulated hackathon prototype** using deterministic heuristic algorithms over simulated facility consumption and batch inventory data. It is **not** a clinically validated healthcare system and does not integrate with live hospital EHR/ERP systems.

## Problem Statement
**The Last-Mile Healthcare Crisis: Preventing Essential Medicine Stockouts Before They Happen.**  
Regional healthcare clinics frequently run out of essential medicines while neighboring hubs hold excess or near-expiry stock. MedStockAI solves this by forecasting consumption burn rates, identifying FEFO expiry waste early, coordinating safe intra-network redistributions, and computing net external procurement needs.

---

## Architecture

MedStockAI runs as a unified Node.js + Express backend and React + Vite SPA, packaged for single-container deployment:

```
┌─────────────────────────────────────────────────────────────────────────┐
│ React 18 + Vite + Tailwind CSS v4 + Recharts SPA (src/)                 │
│  ├─ Overview Dashboard & Centralised Alerts Center (TopBar Bell)        │
│  ├─ Interactive Facility Network Map & Facility Comparison Analytics    │
│  ├─ Facility & Inventory Manager (Batches, Committed Reserve, FEFO)     │
│  ├─ Predictive Stockouts, FEFO Expiry, Redistribution & Procurement     │
│  ├─ AI Decision Intelligence (Deterministic Metrics vs. Explanations)   │
│  └─ Non-Destructive Scenario Simulator + CSV / Print-PDF Export         │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │ REST JSON (/api/*)
┌───────────────────────────────▼─────────────────────────────────────────┐
│ Express API Server (server/app.js, server/index.js)                     │
│  ├─ GET  /api/health, /api/dashboard, /api/export/csv                   │
│  ├─ POST /api/inventory, /api/medicines, /api/simulate, /api/reset      │
│  ├─ PATCH /api/inventory/:inventoryId (FEFO dispensing, reserves)       │
│  └─ POST /api/transfers/approve (idempotent + atomic), /reject          │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │
┌───────────────────────────────▼─────────────────────────────────────────┐
│ Deterministic Intelligence Engine (server/intelligence.js)              │
│  ├─ Stockout Engine (moving avg, lead time, safety stock, zero/missing) │
│  ├─ FEFO Expiry Engine (batch-wise remaining consumption & waste value) │
│  ├─ Redistribution Matcher (donor safety + committed reserve + transit) │
│  ├─ Procurement Planner (lead-time demand + safety - stock - transfers) │
│  └─ AI Decision Synthesis (separated calculations vs. explanations)     │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │ Atomic JSON Persistence
┌───────────────────────────────▼─────────────────────────────────────────┐
│ Simulated Data Store (server/store.js, server/data/seed.js)             │
│  └─ server/data/store.json (resettable via POST /api/reset)             │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## Key Features
1. **Overview Dashboard** — Network KPIs (facilities, medicines tracked, shortage risks, near-expiry batches, surplus units), Medicine X spotlight banner, Recharts distribution & risk charts, and prioritised alerts.
2. **Interactive Network & Comparison Analytics** — Clickable SVG healthcare facility topology showing transport times, risk rings, and animated FEFO transfer arcs, paired with cross-facility performance and medicine coverage tables.
3. **Facility & Inventory Management** — Batch-wise stock ledger across 4 facilities with 14-day consumption sparklines, committed reserve tracking, search/filters, Add Medicine/Batch modal, and Manage Stock modal (edit batches, add batch, FEFO dispense, adjust daily demand/reserves).
4. **Predictive Stockout Intelligence** — Deterministic average daily demand, 7-day trend, days of stock remaining, projected stockout dates, lead-time + safety-stock risk classification (`Critical`, `High`, `Medium`, `Low`), and safe handling of zero-consumption and missing-history records.
5. **FEFO Medicine Expiry Intelligence** — Batch-wise First Expiry, First Out (`FEFO`) simulation calculating expected local consumption before expiry, projected unused waste units/value, and prioritised actions (redistribution or quarantine).
6. **Smart Resource Redistribution** — Matches shortage facilities against surplus donors while protecting donor safety buffers and committed inventory, validating post-transit shelf life (`daysUntilExpiry > transportDays + 14`), and enforcing idempotent, duplicate-safe atomic administrator approvals and rejections.
7. **Intelligent Procurement Planning** — Calculates lead-time demand + safety stock + 14-day cycle target minus usable stock and incoming redistribution transfers.
8. **AI Decision Intelligence** — Clearly separates deterministic calculation outputs from synthesized explanations, ranks critical decisions (`#1..#N`), and supports CSV & printable PDF report export.
9. **What-If Scenario Simulator** — Non-destructive sliders for usable stock, daily demand, lead time, and committed reserves showing live baseline-vs-simulated deltas.

---

## Core Demo Scenario (End-to-End Walkthrough)

The simulated dataset initializes **4 healthcare facilities** (`FAC-A`, `FAC-B`, `FAC-C`, `FAC-D`), **6 essential medicines**, 14-day consumption logs, batch expiry records, and an inter-facility transport matrix:

1. **Initial Medicine X State**:
   - **Facility A (District General):** `5 packs` (`2.5/day` demand, `4d` lead time) → **Critical** (`2.0 days` remaining).
   - **Facility B (Regional Hub):** `100 packs` (`2.0/day` demand, `2d` lead time, `6` committed units) → **Low Risk / Surplus Donor**.
   - **Facility C (Rural Clinic):** `20 packs` (`2.21/day` demand, `6d` lead time) → **High Risk** (`9.0 days` remaining).
2. **Smart Redistribution Match**: The engine protects Facility B's `28`-unit safety/operating buffer + `6` committed units (`34` total protected), verifies batch expiry exceeds transit time + 14 days (`4h` to Facility A), and proposes transferring `35 packs` from **Facility B → Facility A**.
3. **Administrator Approval**: Clicking **Approve Transfer** in *Smart Redistribution* atomically deducts `35 packs` from Facility B (`100 → 65`) and adds `35 packs` to Facility A (`5 → 40`), blocking any duplicate submission.
4. **Live Recalculation**: Facility A immediately transitions from `Critical` (`2.0d`) to `Low` (`16.0d`), procurement requirements drop, and centralised alerts and AI decision explanations update across every tab.
5. **Reset Anytime**: Click **Reset Demo Data** in the sidebar to restore the initial scenario.

---

## Tech Stack
- **Frontend:** React 18, Vite 6, Tailwind CSS v4, Recharts, Lucide Icons
- **Backend:** Node.js, Express 4, atomic JSON storage (`server/data/store.json`)
- **Testing:** Node built-in test runner (`node --test`)
- **Containerization:** Multi-stage Docker build for Google Cloud Run (`PORT=8080`)

---

## Local Setup & Commands

### Prerequisites
- Node.js 20+ and npm

### Install & Run in Development
```bash
npm install
npm run dev
```
- Frontend dev server: `http://localhost:5173` (proxies `/api` to `http://localhost:8080`)
- Backend API server: `http://localhost:8080`

### Run Automated Tests
```bash
npm test
```

### Build & Run Production Server
```bash
npm run build
npm start
```
Open `http://localhost:8080`.

---

## Google Cloud Run Deployment (Single Container)

### Deploy from Source
```bash
gcloud run deploy medstockai \
  --source . \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated
```

### Build & Deploy Docker Image
```bash
docker build -t gcr.io/YOUR_PROJECT_ID/medstockai:latest .
docker run -p 8080:8080 -e PORT=8080 gcr.io/YOUR_PROJECT_ID/medstockai:latest
docker push gcr.io/YOUR_PROJECT_ID/medstockai:latest

gcloud run deploy medstockai \
  --image gcr.io/YOUR_PROJECT_ID/medstockai:latest \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated
```

### Notes for Cloud Run
- The container listens on `PORT` (defaults to `8080`, matching Cloud Run's contract) and serves both the API and the built frontend from a single process.
- Simulated data lives in a JSON file (`/app/server/data/store.json` inside the container). Cloud Run containers have an ephemeral filesystem: data written at runtime (transfers, inventory edits) resets when the container instance is recycled or scaled down. Clicking **Reset Demo Data** in the sidebar always restores the original scenario.
- To persist runtime changes across restarts, mount a Cloud Run volume at `/app/server/data` (second-gen volume mounts) or point the `MEDSTOCK_STORE_PATH` environment variable at a writable mounted path.
- Health check endpoint for readiness probes: `GET /api/health`.

