# FuelStream One: Product & Solution Architecture

**Scope:** Phase 1, Midstream Modules A–D (70% of process weight)
**Status:** Demo / concept build
**Audience:** Executive sponsors, enterprise architecture, commercial, terminal and logistics leads

---

## 1. Problem statement

The current Fuel & Retail value chain runs on a fragmented landscape:

| Constraint | Impact |
|---|---|
| **11 enabling and integrated applications** | Data silos, manual hand-offs between Sourcing, Logistics, Terminal and Loading teams, and reconciliation gaps at every boundary |
| **~70% of the journey on Oracle EBS (OSA) + Excel** | Formula pricing, demurrage, VCF corrections and stock reconciliation run in spreadsheets. They have no audit trail, depend on key people and close slowly |
| **5+ point-to-point retail integrations** | Every new connection adds coupling, and the integration count grows faster than the business |
| **Multi-LOB (Fuel, LPG, Aviation, Non-Fuel)** | Each LOB has its own processes and copies of master data |

## 2. Product vision

> **One operational book of record for hydrocarbons, from contract to truck rack, on an event-driven cloud platform. Oracle Fusion stays the financial book of record.**

FuelStream One replaces the commercial and operational EBS (OSA) and Excel workflows with domain services. Fusion, ATG, FuelFacs/TAS and gantry automation connect through **one integration hub**, which replaces the point-to-point links.

### Outcomes targeted in Phase 1

| KPI | Baseline | Phase 1 target |
|---|---|---|
| Share of journey on legacy EBS/Excel | ~70% | 0% (EBS read-only during sunset) |
| Applications a user touches end to end | 11 | 4 (Platform, Fusion, ATG, TAS) |
| Daily terminal stock close | 4–6 h manual | < 15 min automated, exceptions only |
| Demurrage claims lost to time bar | Not tracked | 0, with alerts at T-30 and T-10 days |
| Price build-up auditability | Excel versions | Versioned formula + quote lineage per invoice |
| Station run-outs | Reactive | Predictive auto-dispatch |

## 3. Personas

| Persona | Primary modules | Key jobs |
|---|---|---|
| Supply trader / Commercial manager | A | Capture deals, approve DoA, price cargoes, manage counterparty credit |
| Supply planner | A, B | Balance supply vs demand, schedule monthly receipts, nominate vessels |
| Marine / claims analyst | A, B | Laytime statements, demurrage and transfer-loss claims |
| Terminal manager / Hydrocarbon accountant | C | Daily reconciliation, gain/loss investigation, movement approval, lessee billing |
| Secondary distribution planner | D | Replenishment, trip build, bay booking |
| Finance (Fusion users) | All, via events | Receipts, accruals, inventory journals, AR/AP |

## 4. Capability map (Phase 1)

### Module A: Sourcing. Contract, formula pricing & capacity planning (20%)
- **Contract & Deal Management:** term, spot, exchange, partner/throughput agreements; DoA approval workflow; credit-limit checks; renewal pipeline.
- **Formula Pricing Engine:** multi-index weighted formulas (Platts/Argus/CP), pricing windows (B/L ±2, month average, prior week), differentials, freight, insurance, adders; USD/MT → USD/bbl → AED/L by density; duty and VAT; provisional and final pricing.
- **Capacity Planning:** monthly demand vs contracted supply vs storage ceiling by LOB; gap classification (spot buy / balanced / resell-or-store); spot RFQ initiation.
- **Demurrage & Additional Cost:** laytime engine (NOR + 6h or all-fast, exclusions, pro-rata demurrage, despatch), SOF event capture, additional cost capture, claim lifecycle and time-bar monitoring.

### Module B: Source to Terminal. Marine, truck & pipeline transfers (15%)
- **Order Management:** monthly receipt/shipment plan across B2B, B2C (retail), aviation and inter-terminal channels; plan vs actual.
- **Nomination & Movement Tracking:** marine, pipeline (PLT batches) and road movements on one state machine (Nominated → Loading → In Transit → Arrived → Discharging → Received); B/L and pumping tickets; AIS/telematics ETA.
- **Transfer Loss Control:** B/L vs ship arrival vs shore outturn; transit vs discharge loss split; tolerance (0.3%) and claim quantity.

### Module C: Depot / Terminal Storage. Hydrocarbon stocks & depot control (20%)
- **Live Tank Farm:** ATG telemetry (level, temperature, water) per tank.
- **Hydrocarbon Accounting:** ASTM D1250 / API MPMS 11.1 Table 54B VCF to 15°C, GOV → GSV → mass in air; automated daily book-vs-physical reconciliation; tolerance-based auto-approval; exception workflow; posting to Fusion.
- **Terminal Planning:** receipts, dispatches, inter-tank and inter-terminal transfers, lease deliveries, with approvals.
- **Tank Renting & Leasing:** dedicated, throughput and common-stream agreements (e.g., Emdad, EmOil); occupancy; take-or-pay shortfall; monthly billing to Fusion AR; custody ledger per owner.

### Module D: Truck Loading. Logistics, gantry automation & replenishment (15%)
- **Automated Replenishment:** weighted-moving-average sales forecast, days of cover, projected stock at delivery vs safety stock, auto-trigger, order sized to target cover in compartment steps.
- **Load & Trip Planning:** multi-drop trip builder, compartment allocation (no product mixing, one drop per compartment), route sequencing.
- **Bay / Slot Scheduling:** product-to-bay rules, earliest feasible slot, live bay state from gantry.
- **TAS Integration:** load order → FuelFacs → gantry PLC authorisation; meter tickets/BOL back → goods issue to Fusion.

## 5. Target architecture

```
┌──────────────────────────── Experience ─────────────────────────────┐
│ Control Tower · Trader workbench · Terminal console · Driver app ·   │
│ Partner portal (lessees)                                             │
├──────────────────────── API Gateway / BFF ──────────────────────────┤
│ OAuth2/OIDC · GraphQL BFF · WebSocket/SSE push                       │
├──────────────────────── Domain services ────────────────────────────┤
│ A: Contract · Pricing · Capacity · Laytime/Claims                    │
│ B: Order/Nomination · Movements                                      │
│ C: Hydrocarbon Accounting · Terminal Planning · Leasing & Billing    │
│ D: Replenishment · Load/Route Optimisation · Bay Scheduling          │
├──────────────────────── Shared services ────────────────────────────┤
│ MDM · Workflow/DoA · Rules · Audit/Lineage · Documents · Notify      │
├──────────────────────── Event backbone & data ──────────────────────┤
│ Kafka + schema registry · Postgres per service · Time-series (ATG) · │
│ Lakehouse / ML feature store                                         │
├──────────────────────── Integration & edge ─────────────────────────┤
│ iPaaS adapters → Oracle Fusion (GL, P2P, O2C)                        │
│ OT edge gateway (OPC-UA/MQTT) → ATG, gantry PLCs                     │
│ TAS adapter → TechnipFMC FuelFacs                                    │
│ Market data → Platts/Argus · AIS / Port community · Fleet telematics │
│ Oracle EBS (OSA): CDC read-only during strangler-fig sunset          │
└──────────────────────────────────────────────────────────────────────┘
```

### Key architectural decisions

| # | Decision | Rationale |
|---|---|---|
| AD-1 | **Operational vs financial book split.** The platform owns quantities, movements and pricing calculations. Fusion owns ledgers, AP/AR and cost. | Keeps Fusion as the system of record for money without forcing operational detail into the ERP |
| AD-2 | **Event-driven integration** (Kafka topics such as `logistics.movement.*`, `hc.recon.*`, `tas.load.*`) | Replaces point-to-point links. Each fact is published once for many consumers, with replay and audit |
| AD-3 | **Canonical hydrocarbon quantity model.** Every quantity carries UoM, basis (TOV/GOV/GSV/NSV/MT), temperature and density | Removes the main source of reconciliation error between systems |
| AD-4 | **Calculation engines as versioned, tested code** (pricing, VCF, laytime, replenishment) | Auditable, regression-tested and explainable. Replaces Excel logic |
| AD-5 | **Strangler-fig migration from EBS (OSA)**, one capability at a time, with CDC sync | Low-risk cut-over with no big-bang data migration |
| AD-6 | **OT/IT separation through an edge gateway** with store-and-forward | Terminal operations continue through WAN outages, and the OT network is never exposed |
| AD-7 | **Multi-LOB by configuration** (rules, tables, tolerances per LOB) | One code base for Fuel, LPG and Aviation |

### Canonical data model (core entities)

`Counterparty` · `Contract` · `Deal` · `PricingFormula(version)` · `IndexQuote` · `Nomination` · `Movement(mode, legs)` · `Voyage/SOF` · `Claim` · `Site(terminal|station)` · `Tank(strapping, owner)` · `TankReading` · `QuantityTicket(basis, T, ρ, VCF)` · `ReconPeriod` · `LeaseAgreement` · `CustodyLedger` · `ReplenishmentOrder` · `Trip` · `Compartment` · `BaySlot` · `LoadTicket/BOL`

### Integration contracts (Phase 1)

| System | Pattern | Direction | Key payloads |
|---|---|---|---|
| Oracle Fusion GL | REST + FBDI via iPaaS | Out | Inventory journals (receipts, gains/losses), demurrage accruals |
| Oracle Fusion P2P | REST | Both | Purchase agreements, POs, receipts, supplier invoices |
| Oracle Fusion O2C | REST | Both | Customer/lessee invoices, credit status |
| ATG (terminal & station) | OPC-UA/MQTT → edge → Kafka | In | Level, temperature, water, alarms |
| TechnipFMC FuelFacs (TAS) | Adapter | Both | Load orders, driver/vehicle auth ↔ meter tickets, BOL |
| Gantry automation | Via TAS (Modbus/OPC-UA) | Both | Bay status, meter heartbeats, permissives |
| Platts / Argus | Market data API | In | Daily assessments |
| AIS / Port community | Streaming API | In | Vessel position, ETA, berth events |
| Oracle EBS (OSA) | CDC (read-only) | In | Open transactions during transition |

## 6. Non-functional requirements

- **Availability:** 99.9% for terminal/loading services, 99.5% for commercial. Edge buffering for OT.
- **Latency:** from ATG reading to updated GSV in under 60 s. TAS load-order round trip under 5 s.
- **Security:** SSO (Entra ID), RBAC with segregation of duties (e.g., trader cannot approve own deal), encryption in transit and at rest, OT zone isolation (IEC 62443 aligned).
- **Auditability:** immutable audit log of formula versions, quantity corrections and approvals.
- **Data residency:** UAE in-country cloud region.
- **Scalability:** about 1.5M telemetry events per day today. Designed for 10× growth as stations onboard in Phase 2.

## 7. Phase plan

| Phase | Scope | Notes |
|---|---|---|
| **Phase 1 (this demo)** | A, B, C, D + Integration Hub + Fusion/ATG/TAS adapters | 70% of process weight. Retires EBS (OSA) and Excel workflows |
| **Phase 2** | E Retail Operations (Fuel and Non-Fuel), F Bank & Revenue Realisation | Consolidates Navision/Namos, loyalty, bank and aggregator integrations onto the same backbone |

Suggested Phase 1 release train: **R1** C (hydrocarbon accounting + ATG) → **R2** A (pricing + laytime) → **R3** B (movements) → **R4** D (replenishment + TAS). Releases are sequenced so the stock ledger, which everything depends on, is live first.

## 8. Demo build (this repository)

The demo is a React + TypeScript single-page app with synthetic data and a simulated event backbone. **The calculation engines are real and unit-tested** (`src/engines`):

| Engine | File | Notes |
|---|---|---|
| Formula pricing | `pricing.ts` | Pricing windows, multi-index weights, unit/FX/tax conversion |
| Volume correction & recon | `vcf.ts` | ASTM 54B constants per product group; LPG uses a simplified coefficient (Table 54E not implemented) |
| Laytime & demurrage | `laytime.ts` | NOR + notice / all-fast, exclusions, demurrage/despatch |
| Replenishment & loading | `replenishment.ts` | Forecast, trigger, order sizing, compartment allocation, nearest-neighbour routing |
| Transfer loss & capacity | `transfer.ts` | Loss split, tolerance, gap classification |

The demo leaves out persistence, authentication, real integrations, and optimisation beyond heuristics (a production router would use a VRP solver with time windows).
