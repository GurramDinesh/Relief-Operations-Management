# RescueNet AI

**Intelligent Coordination. Faster Relief. Safer Deliveries.**

RescueNet AI is an autonomous multi-agent emergency response and supply chain logistics platform designed to coordinate disaster relief distribution during severe weather and infrastructure disruptions.

---

## Problem Statement

**Challenge: Autonomous Emergency Response & Supply Chain Logistics Swarm**

During natural disasters such as urban floods and landslides, emergency operations centers must rapidly triage incidents, evaluate severe weather hazards, locate available relief stock, match capacity-constrained vehicles, avoid flooded roadways, and dispatch supplies safely. Fragmented spreadsheets and manual coordination delay life-saving deliveries.

RescueNet AI solves this by orchestrating **six specialised collaborating AI agents** behind a unified emergency operations command center with **human-in-the-loop dispatch approval**.

---

## Key Features

- **Command Center Dashboard**: Real-time KPIs, severity breakdown charts, inventory reservation/distribution analytics, fleet availability ring chart, weather alerts, and audit logs.
- **Disaster Management**: Full CRUD workflow for reporting, editing, inspecting, and tracking disaster incidents with server-side validation.
- **Weather Intelligence**: Dedicated meteorological & flood-risk telemetry monitor (`SIMULATED` telemetry badge when live feeds are absent) that directly escalates incident urgency and triggers road detours.
- **Relief Inventory Control**: Tracks available, reserved, and distributed stock; prevents negative inventory; flags low-stock thresholds and supply shortages.
- **Vehicle Fleet Management**: Tracks vehicle capacity, location, flood-clearance capability, and prevents duplicate or over-capacity assignments.
- **Hazard-Aware Route Optimization**: Interactive SVG tactical network map comparing primary safe routes against flooded corridors (e.g., bypassing submerged Eastbridge Crossing via Southpoint Bypass).
- **6-Agent AI Swarm Control Center**: Run individual agents or the complete swarm; inspect each agent's inputs, structured JSON outputs, warnings, and execution mode (`Google Gemini API` vs `Deterministic Rule Engine`).
- **Human-Supervised Relief Operations**: Master Coordinator generates proposed relief plans for manager approval (`Approve & Reserve` / `Reject`), followed by end-to-end delivery status tracking (`Pending` → `Approved` → `Assigned` → `In Transit` → `Delivered` / `Cancelled`).

---

## Multi-Agent Architecture

```text
   Disaster Reports ──┐
                      ▼
   [2. Weather Intelligence Agent] ──► Flood & Wind Risk Telemetry
                      │
                      ▼
   [1. Disaster Intelligence Agent] ─► Severity Escalation & Supply Demand
                      │
                      ▼
   [3. Supply Management Agent] ─────► Priority Allocation & Shortage Detection
                      │
                      ▼
   [4. Vehicle Management Agent] ────► Flood-Capable & Capacity-Safe Matching
                      │
                      ▼
   [5. Route Optimization Agent] ────► Hazard-Aware Corridor Selection
                      │
                      ▼
   [6. Master Coordinator Agent] ────► Synthesized Relief Plan + Explanations
                      │
                      ▼
       Human Manager Approval ───────► Inventory Reservation & Tracked Dispatch
```

---

## Technology Stack

- **Frontend**: React 18, Vite, Tailwind CSS, Lucide React Icons
- **Backend**: Node.js (ESM), Express.js, Helmet, CORS, Express Rate Limit
- **AI & Cloud Services (with Built-in Fallbacks)**:
  - **Google Gemini API** (`GEMINI_API_KEY`) → falls back to deterministic rule-based agent logic
  - **Google Cloud Firestore** (`FIRESTORE_PROJECT_ID` / `GOOGLE_APPLICATION_CREDENTIALS`) → falls back to local operational demo store
  - **Google Maps Platform** (`GOOGLE_MAPS_API_KEY`) → falls back to simulated Riverdale road hazard graph
  - **Google Cloud Run** → single-container production Express + React build (`Dockerfile`)

> **Transparency Note**: When external API keys are not configured, RescueNet AI operates 100% end-to-end using deterministic agents and clearly labels simulated telemetry (`SIMULATED` badges and route disclaimers).

---

## Project Structure

```text
rescuenet-ai/
├── client/
│   ├── src/
│   │   ├── components/       # Charts, RouteNetworkMap, Sidebar, StatusBadge, TopBar
│   │   ├── pages/            # 9 Command Center pages
│   │   ├── services/         # REST API client (api.js)
│   │   ├── styles/           # Tailwind & theme CSS
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── index.html
│   └── package.json
├── server/
│   ├── agents/               # 6 specialised agents + Master Coordinator
│   ├── controllers/          # Modular business logic controllers
│   ├── data/                 # Riverdale Flood Emergency demo scenario & road graph
│   ├── middleware/           # Validation & safe error handling
│   ├── routes/               # Express REST API router
│   ├── services/             # DataStore (Firestore/Local) & Integrations
│   ├── tests/                # Unit & integration tests (node --test)
│   ├── app.js
│   └── index.js
├── .env.example
├── .gitignore
├── .dockerignore
├── Dockerfile
└── package.json
```

---

## Local Installation & Running

### Prerequisites
- Node.js 20+ (tested on Node 26)
- npm 10+

### 1. Install Dependencies
```bash
npm run install:all
```

### 2. Configure Environment (Optional)
Copy `.env.example` to `.env` if you want to enable optional Google Cloud integrations:
```bash
cp .env.example .env
```
*No API keys are required to run the complete Riverdale demo.*

### 3. Build Frontend & Start Production Server
```bash
npm run build
npm start
```
Open `http://localhost:8080` in your browser.

### Development Mode (Frontend + Backend separately)
Terminal 1 (Backend on port 8080):
```bash
npm run dev:server
```
Terminal 2 (Vite dev server on port 5173):
```bash
npm run dev:client
```

---

## Running Automated Tests

Run all unit and API integration tests:
```bash
npm test
```

Tests verify disaster report validation, weather-driven severity escalation, inventory shortage & negative-stock protection, vehicle capacity & availability enforcement, flood detour routing, Master Coordinator synthesis, relief order approval/rejection, delivery status transitions, and API error codes.

---

## 3–5 Minute Demo Scenario Walkthrough

1. Click **LOAD DEMO SCENARIO** in the top bar to load the **Riverdale Flood Emergency** (3 affected zones, 6 inventory pools with limited trauma kits, 5 fleet vehicles including 1 in maintenance, and severe flooding at Eastbridge Crossing).
2. Click **RUN AI SWARM** (or inspect each agent on the **AI Agent Control** page).
3. Observe how:
   - **Weather Intelligence** flags `Eastbridge Crossing` as `Severe / Critical` (road closed).
   - **Disaster Intelligence** prioritizes `Riverdale Downtown Levee Breach` (`Critical`) and calculates supply demand.
   - **Supply Management** allocates stock without exceeding inventory and flags the `Trauma & First-Aid Medical Kits` shortage.
   - **Vehicle Management** excludes the unavailable Sprinter van (`VEH-05`), matches flood-capable trucks, and enforces payload limits.
   - **Route Optimization** bypasses `Eastbridge Crossing` and routes via `Southpoint Bypass`.
   - **Master Coordinator** generates proposed relief orders with concise rationale.
4. On **Relief Operations**, click **Approve & Reserve** on an order to lock inventory and assign the vehicle.
5. Advance the order through **Assigned → In Transit → Delivered** and verify the **Command Center** KPIs update in real time.

---

## Google Cloud Run Deployment

Build and deploy as a single container to Google Cloud Run:

```bash
# Authenticate & set your GCP project
gcloud config set project YOUR_PROJECT_ID

# Build & deploy directly from source using Dockerfile
gcloud run deploy rescuenet-ai \
  --source . \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated \
  --set-env-vars NODE_ENV=production
```

To enable Gemini, Firestore, or Google Maps in Cloud Run, pass secrets securely via Secret Manager or `--set-env-vars`.

---

## Screenshots

*(Add dashboard, AI Agent Control Center, Route Optimization map, and Relief Operations screenshots here prior to final hackathon submission.)*

---

## Limitations & Future Improvements

- **Simulated Telemetry Fallback**: Weather and road graph telemetry run on deterministic simulated datasets when live API keys are absent.
- **Future Enhancements**: Real-time GPS vehicle websocket streaming, multi-depot cross-docking optimization, and role-based authentication for multi-agency EOC teams.
