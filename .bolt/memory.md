# Project memory

## Product intent & audience

- **MedStockAI**: simulated healthcare decision-support demo addressing "The Last-Mile Healthcare Crisis — Preventing Essential Medicine Stockouts Before They Happen."
- Continue/finish existing project (not rebuild); act as senior full-stack engineer.
- Five modules, all must be complete and interconnected:
  1. Predictive Stockout Intelligence — predicted stockout dates, risk levels, days remaining, affected facilities.
  2. Medicine Expiry Intelligence — batches nearing expiry, FEFO-based recommendations.
  3. Smart Resource Redistribution — surplus vs. shortage facilities, safety stock/expiry/transport constraints, transfer proposals with approval/rejection, inventory updated after approval.
  4. Intelligent Procurement Planning — recommended purchase quantities (demand, inventory, lead time); prefer redistribution over procurement when feasible.
  5. AI Decision Intelligence — explain shortage causes, affected facilities/medicines, recommend procurement or redistribution with reasons.
- Critical end-to-end workflow must be functional: inventory → stockout prediction → surplus identification → expiry/safety-stock validation → transfer proposal → approval → inventory update → recalculated predictions & procurement recommendations.
- Clearly labelled as a simulated demo, not a real clinical system.

## Brand personality & voice

- Decision-support / public-health tone: clear, analytical, trustworthy.
- AI recommendations should use understandable, plain-language explanations.

## Visual design & UX direction

- Preserve the existing UI design and features — do not redesign.
- All interactive elements must be functional: dashboard cards, charts, filters, buttons, tables, navigation.
- Include useful empty states, validation, and error handling.
- Inventory changes must propagate across all modules (consistent shared data).

## Decisions, constraints & rationale

- Stack (preserve): React + Vite frontend, Node.js + Express backend; existing simulated dataset and backend architecture.
- No paid APIs or external AI keys — simulation-only.
- Known issue at start of turn: app fails to compile due to a syntax error in the Scenario Simulator page (broken `if/else`); fix as part of work.
- Final deliverables checklist: complete missing functionality, fix integration bugs, run tests and fix failures, successful production build, app starts correctly, Docker + Google Cloud Run deployment prep, README with setup/features/testing/deployment, sync changes to connected GitHub repo.
- Report at end: exactly what was completed, test results, build status, remaining deployment steps.
- GitHub repo already connected to the project.

## Open questions & assumptions

- Assumed simulated dataset covers consumption history, inventory, facilities, and batches needed for predictions; verify coverage during implementation.
- Exact transfer approval flow (single vs. multi-level approval) not specified — implement a workable approval/rejection mechanism.
- Prediction algorithm specifics (method, thresholds for risk levels) to be inferred or designed within existing architecture.
- Current state of tests and Docker files unknown — assess and repair as needed.