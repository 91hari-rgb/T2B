# FuelStream One: Demo (Phases 1–2)

A unified, cloud-native platform concept for the **Midstream-to-Downstream Fuel value chain**. This repository holds the demo for **Phase 1** (Midstream Modules A–D, 70% of process weight) and **Phase 2** (Downstream Modules E–F, 30%).

| Module | Scope |
|---|---|
| **A · Sourcing** | Contract & deal register with approval workflow · formula pricing engine · capacity planning · laytime/demurrage claims |
| **B · Source → Terminal** | Marine, pipeline and truck movement tracker · B/L & nominations · monthly order plan · transfer-loss control |
| **C · Depot / Terminal** | Live ATG tank farm · ASTM 54B volume correction · automated gain/loss reconciliation · movements · tank leasing & billing (Emdad, EmOil) |
| **D · Truck Loading** | Wet-stock forecasting & auto-replenishment · multi-drop trip & compartment planning · bay/slot scheduling via FuelFacs/TAS |
| **E · Retail Operations** | Product-wise forecourt sales, dispenser health · station wet-stock reconciliation with leak detection (1% + 130 gal test) · C-store, lube bay, carwash · the 5 retail integrations before and after |
| **F · Bank & Revenue** | Multi-tender shift close · POS batch ↔ acquirer/fleet/aggregator settlement matching with MDR fee checks · balanced GL sub-ledger journals posted to Oracle Fusion · cash-cycle reporting |
| **Control Tower** | End-to-end view, golden-thread cargo trace, exceptions, live event stream |
| **Integration Hub** | Oracle Fusion, ATG, FuelFacs, gantry, Platts, AIS connectors; event topics; legacy rationalisation (11 apps) |

The full solution and product blueprint (vision, buy/build/integrate, DDD architecture, MDM, molecule-to-dollar flow, migration roadmap, backlog, NFRs, business case and KPIs) is in [`docs/SOLUTION_BLUEPRINT.md`](docs/SOLUTION_BLUEPRINT.md). The Phase 1 architecture note is in [`docs/PRODUCT_ARCHITECTURE.md`](docs/PRODUCT_ARCHITECTURE.md). A click-through script for presenting is in [`docs/DEMO_SCRIPT.md`](docs/DEMO_SCRIPT.md).

## Run it

```bash
npm install
```

```bash
npm run dev
```

Then open the URL Vite prints (default http://localhost:5173).

```bash
npm test
```

```bash
npm run build
```

`npm run build` writes a static bundle to `dist/` (relative paths and hash routing), so any static host can serve it.

## Project layout

```
src/
  engines/      Pure, unit-tested calculation engines (pricing, VCF, laytime, replenishment, transfer loss,
                retail wet-stock, UoM conversion, shift close, settlement matching, GL journals)
  data/         Synthetic seed data + simulated event backbone / ATG telemetry
  modules/      One screen per module (A–F), Control Tower, Integration Hub, Architecture
  components/   Shared UI primitives
docs/           Product & solution architecture, demo script
```

All data is synthetic and the app is not for operational use.
