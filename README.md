# FuelStream One: Phase 1 Demo

A unified, cloud-native platform concept for the **Midstream-to-Downstream Fuel value chain**. This repository holds the **Phase 1 demo**: Midstream Modules A–D, which carry 70% of the process weight.

| Module | Scope |
|---|---|
| **A · Sourcing** | Contract & deal register with approval workflow · formula pricing engine · capacity planning · laytime/demurrage claims |
| **B · Source → Terminal** | Marine, pipeline and truck movement tracker · B/L & nominations · monthly order plan · transfer-loss control |
| **C · Depot / Terminal** | Live ATG tank farm · ASTM 54B volume correction · automated gain/loss reconciliation · movements · tank leasing & billing (Emdad, EmOil) |
| **D · Truck Loading** | Wet-stock forecasting & auto-replenishment · multi-drop trip & compartment planning · bay/slot scheduling via FuelFacs/TAS |
| **Control Tower** | End-to-end view, golden-thread cargo trace, exceptions, live event stream |
| **Integration Hub** | Oracle Fusion, ATG, FuelFacs, gantry, Platts, AIS connectors; event topics; legacy rationalisation (11 apps) |

Architecture, decisions and the phase plan are in [`docs/PRODUCT_ARCHITECTURE.md`](docs/PRODUCT_ARCHITECTURE.md). A click-through script for presenting is in [`docs/DEMO_SCRIPT.md`](docs/DEMO_SCRIPT.md).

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
  engines/      Pure, unit-tested calculation engines (pricing, VCF, laytime, replenishment, transfer loss)
  data/         Synthetic seed data + simulated event backbone / ATG telemetry
  modules/      One screen per module (A–D), Control Tower, Integration Hub, Architecture
  components/   Shared UI primitives
docs/           Product & solution architecture, demo script
```

All data is synthetic and the app is not for operational use.
