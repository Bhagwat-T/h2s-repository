# LogiPulse — Smart Industrial Dispatch & Fleet Optimizer

**Chosen Vertical:** Industries (Manufacturing, Warehousing & MSME Industrial Logistics)

---

## Problem Identified

Warehouse supervisors and MSME logistics coordinators routinely assign delivery trucks manually across dozens of pending industrial orders with varying cargo weights, destination industrial zones (such as MIDC belts), priority tiers, and SLA deadlines. Without structured load consolidation:

- **Half-empty dispatches** waste fuel and inflate per-kilogram transport costs.
- **Urgent SLA orders** get delayed behind poorly sequenced multi-stop loads.
- **Capacity mismatches** cause last-minute truck rejections, split-load scrambles, or expensive ad-hoc vehicle hiring.

---

## Target Audience

- **MSME Manufacturing & Auto-Ancillary Units** managing daily dispatches across industrial estates (MIDC clusters, highway corridors).
- **Regional Warehouse & 3PL Dispatch Managers** coordinating mixed-capacity fleets (mini tempos, medium trucks, heavy containers).
- **Plant Logistics & Supply Chain Coordinators** who need fast, transparent, zero-backend dispatch planning without enterprise ERP overhead.

---

## Proposed Solution

**LogiPulse** is a self-contained, browser-based dispatch decision support application built with React, Vite, and Tailwind CSS. With zero external backend or paid API dependencies (persisted locally via `localStorage`), dispatchers can manage pending orders, configure fleet availability, run a one-click **Smart Dispatch Optimizer**, inspect human-readable assignment reasoning, track live fleet utilization KPIs, and export a print-ready Dispatch Manifest.

---

## Approach & Decision Logic

LogiPulse uses a deterministic, context-aware rule-based engine (`src/utils/dispatchOptimizer.js`) combining **Zone/Corridor Grouping**, **Deadline-Priority Urgency Scoring**, and **Cost-Effective First-Fit Decreasing (FFD) Bin Packing**:

### 1. Urgency Scoring & SLA Risk Flagging
Each pending order receives a composite urgency score:
- **Priority Tier Base Score:** `Urgent` = `300`, `Standard` = `200`, `Flexible` = `100`
- **Deadline Tightness Bonus:** `max(0, 100 - deadlineHours * 3)`
- **High Delay Risk Flag:** Orders with `deadlineHours <= 6` (or `Urgent` orders with `deadlineHours <= 8`) are flagged as **`HIGH DELAY RISK`** so dispatchers immediately spot time-critical cargo.

### 2. Destination Zone & Corridor Grouping
- Orders are grouped by industrial **Corridor** (when *Corridor Consolidation* is enabled, e.g., `Pune Chakan MIDC` + `Talegaon Industrial Area` + `Pimpri` under *Pune North Industrial Belt*, and `Mumbai Bhiwandi` + `Nashik` under *Mumbai–Nashik NH160 Corridor*) or by exact **Destination Zone** when strict zone isolation is preferred.
- Corridors are ranked by peak order urgency descending, then total cargo weight descending.

### 3. Manual Vehicle Locks + Cost-Effective First-Fit Decreasing (FFD) Bin Packing
- **Step 1 (Manual Assignments):** Any order assigned to a specific truck (`assignedVehicleId !== "auto"`) is locked onto that truck first. If manually locked orders exceed the vehicle's max capacity or target an `In Transit` vehicle, the assignment is still displayed with a Red **`Manual Overload`** / conflict alert in the Operational Alerts Panel.
- **Step 2 (Auto Optimization):** Only vehicles with status **`Available`** and remaining headroom are used for remaining `"auto"` orders.
- Available vehicles are ordered by **Fuel Cost per km ascending** (and max capacity ascending), ensuring smaller/cheaper vehicles (`Mini Tempo` at ₹22/km) are selected before larger trucks (`Medium Truck` at ₹36/km, `Heavy Container` at ₹54/km) whenever load weights permit.
- Within each corridor cluster:
  - When fleet capacity suffices, `"auto"` orders are packed in **First-Fit Decreasing (weight descending)** order around existing manual locks to maximize truck fill rates and avoid stranding heavy shipments.
  - When total cluster demand exceeds remaining fleet capacity, **Priority Tier & Deadline** take precedence so `Urgent` SLA orders claim available trucks first.
- Orders are packed into an already-open same-corridor truck (preferring exact zone matches first) before opening a new vehicle, and every item is clearly labeled **`[Manual]`** or **`[Auto]`** across cards, manifests, and CSV exports.

### 4. Status Badges, KPIs & Overflow Recommendations
- **Green (`Optimal`):** 60%–84% capacity utilized with no high-risk SLA flags.
- **Amber (`Near Capacity` / `Light Load`):** >= 85% capacity utilized (tight headroom) or < 60% utilized.
- **Red (`SLA Priority` / `Manual Overload`):** Contains a flagged `HIGH DELAY RISK` order or exceeds vehicle weight limits.
- **Est. Weekly Savings:** Computed transparently as `tripsSaved × 50 km est. round trip × vehicle ₹/km × 5 dispatch days`.
- **Overflow / Unassigned Orders:** Any order that cannot fit without exceeding vehicle limits or breaking corridor separation receives an actionable recommendation in the Operational Alerts Panel.

- ​5. Transit ETA, Closed-Loop Dispatch & Simulated Telemetry: Each truck calculates estimated transit duration with a 30-minute dock handling buffer per consolidated stop and compares it against the tightest order SLA (Xd Yh). Dispatching transitions vehicles from Available to On the Way and Returning, tracked live on an offline SVG Corridor Telemetry Map (1x / 10x speed) with zero external APIs.

---

## Technology Stack

- **Frontend Framework:** React 18
- **Build Tool:** Vite 6
- **Styling:** Tailwind CSS v4
- **Icons:** Lucide React
- **Persistence:** Browser `localStorage` + React state (100% client-side, < 10 MB bundle, Vercel-ready)

---

## Local Setup Instructions

```bash
# 1. Navigate to the project directory
cd h2s-repository

# 2. Install dependencies
npm install

# 3. Start the development server
npm run dev

# 4. Build for production
npm run build

# 5. Preview the production build locally
npm run preview
```

---

## How It Works

​1. Orders & Fleet Setup (Tab 1): Manage pending industrial orders and fleet vehicles (Available, On the Way, Returning). Use + Add Order (with Regular Customer quick-fill and Offline Corridor Pin Picker) or + Add Vehicle, adjust single- or multi-day SLA deadlines in one click (-1d, -1h, +1h, +1d), toggle Delay Order to simulate hold-ups, lock orders to specific vehicles, or switch between Light & Dark Mode.
​2. Optimized Dispatch & Alerts (Tab 2): Click Run Smart Dispatch Optimizer to inspect operational alerts, KPI summary cards (including Est. Weekly Savings), [Manual]/[Auto] load breakdowns, the Estimated Transit & Arrival Schedule, View Dispatch Manifest, and Export CSV. Click Confirm & Dispatch to send planned trucks onto the highway.
​3. Active Fleet & Customers (Tab 3): Track live shipments on the Live Corridor Telemetry Map (with Simulate 10x Speed), check off Dispatched and Delivered milestones, cycle vehicles through On the Way \rightarrow Returning \rightarrow Available, and manage your Regular Customers directory.

---

## Live Application Link

> **Live Demo:** https://h2s-repository.vercel.app

---

## Assumptions & Limitations

- **Weight-First Capacity Model:** Packing is constrained by cargo weight (kg); volumetric dimensions (`L x W x H`), axle weight limits, and hazardous-goods segregation are not modeled.
- **Corridor Heuristic:** Pre-mapped industrial corridors approximate regional highway belts (e.g., Pune North Belt, NH160, NH48); custom destinations default to exact-zone matching unless mapped.
- **Static Fuel Rate Estimate:** Fuel cost (`₹/km`) is used as a relative vehicle-tier efficiency metric rather than computing exact GPS road distance matrices.
- **Single-Wave Planning & Client-Side Storage:** Optimization plans the current dispatch wave in browser `localStorage` without multi-user cloud synchronization.
