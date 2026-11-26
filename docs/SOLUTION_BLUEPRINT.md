# FuelStream One: End-to-End Solution & Product Blueprint

**Scope:** Full Fuel & Retail value chain, Stages A–F (Midstream 70% + Downstream 30%)
**Companion artefacts:** working demo (`src/`), Phase 1 architecture note (`docs/PRODUCT_ARCHITECTURE.md`), demo script (`docs/DEMO_SCRIPT.md`)

> Financial figures in section 6 are **illustrative and assumption-driven**. Replace the stated assumptions with actual volumes, costs and headcount before using them in an investment paper.

---

## Contents

1. [Product vision & positioning](#1-product-vision--positioning)
2. [Target product architecture](#2-target-product-architecture)
3. [End-to-end data & process flow (molecule-to-dollar)](#3-end-to-end-data--process-flow-molecule-to-dollar)
4. [Application rationalisation & strangler-fig roadmap](#4-application-rationalisation--strangler-fig-migration-roadmap)
5. [Product backlog & functional MVP specification](#5-product-backlog--functional-mvp-specification)
6. [Business case & KPI framework](#6-business-case--kpi-framework)
7. [Appendix: concrete technical recommendations](#7-appendix-concrete-technical-recommendations)

---

## 1. Product vision & positioning

### 1.1 The problem in one line

A barrel of fuel crosses **6 stages, 11 applications, 5+ retail point-to-point integrations and dozens of spreadsheets** between the supply contract and the cash in the bank. Each crossing loses data, time and money: gain/loss you can't explain, demurrage you can't claim, stock-outs you didn't see coming, and cash you can't reconcile.

### 1.2 Vision statement

> **One operational ledger for every molecule and every dirham, from supply contract to bank statement.** Event-driven, multi-LOB, and with Oracle Fusion as the single financial book of record.

### 1.3 Product name concepts

| Name | Idea | Fit |
|---|---|---|
| **FuelStream One** *(working name, used in the demo)* | One stream from source to sale | Clear and neutral. Works internally and as a platform brand |
| **Molecule2Cash** | The end-to-end promise | Strong for the business case. Sounds more like a programme than a product |
| **HydroLedger** | Hydrocarbon accounting at the core | Appeals to finance and HCA. Undersells the retail side |
| **FlowLedger** | Physical flow plus financial ledger | Good balance. Check trademark availability |
| **Meridian Fuel Cloud** | Platform and region-neutral | Generic. Needs a brand story |

**Recommendation:** keep *FuelStream One* as the product name and use *Molecule-to-Cash* as the programme and value narrative.

### 1.4 Value proposition by stakeholder

| Stakeholder | Today | With FuelStream One |
|---|---|---|
| CEO / COO | No single view of stock, cargo, station and cash | One control tower from contract to bank, with live exceptions |
| CFO / Controller | T+3 to T+5 close for retail cash, manual EBS journals, unexplained losses | T+1 reconciled day, automated sub-ledger, auditable quantity-to-value trail |
| Supply & Trading | Excel formula pricing, demurrage time-barred | Versioned pricing engine, laytime engine, time-bar alerts |
| Terminal Ops | Dip sheets, Excel VCF, 4–6 h daily close | ATG-driven auto reconciliation, close in minutes, exceptions only |
| Secondary Distribution | Reactive dispatch, run-outs | Predictive replenishment, optimised trips, bay booking via TAS |
| Retail Ops | Navision + Namos + vendor portals | One station cockpit: forecourt, wet-stock, C-store, lube, carwash |
| IT / EA | 11 apps, P2P spaghetti, EBS OSA end-of-life risk | Domain services + event hub + managed connectors. EBS retired |

### 1.5 Core differentiators vs. legacy ERP (EBS OSA) + point solutions

| Dimension | Oracle EBS (OSA) + Excel + point tools | FuelStream One |
|---|---|---|
| **Data model** | Financial-first. Quantities are attributes of transactions, with no temperature/density basis | Canonical hydrocarbon quantity: value, UoM, basis (TOV/GOV/GSV/NSV/MT), temperature, density, standard (15°C / 60°F) |
| **Timeliness** | Batch (nightly), file-based | Event-driven, from seconds to minutes (ATG, POS, TAS, AIS) |
| **Reconciliation** | Manual, period-end, in spreadsheets | Continuous: physical (gain/loss, wet-stock) and financial (tender, settlement, GL) |
| **Calculation logic** | Hidden in Excel and customisations | Versioned, unit-tested engines (pricing, VCF, laytime, replenishment, matching) |
| **Integration** | Point-to-point, per-vendor | Hub-and-spoke on Kafka, with anti-corruption-layer connectors |
| **Multi-LOB** | Separate setups per LOB | Configuration-driven (rules, tolerances, UoM per LOB) |
| **Resilience** | Central system outage stops operations | Edge-first: terminals and stations trade offline and sync later |
| **Change cost** | High (customised ERP, upgrade lock-in) | Independent domain services with independent release cadence |
| **User experience** | Forms-based ERP screens | Role-based workbenches and mobile, with exceptions-first UX |

### 1.6 Buy vs. build vs. integrate decision matrix (A–F)

**Decision rules**
- **Build** what differentiates the business, is specific to the hydrocarbon domain, or has to be reconciled end-to-end.
- **Buy** commodity capabilities with mature markets.
- **Integrate (retain)** systems of record and OT/hardware-bound systems.

| Stage | Capability | Decision | Rationale | Example options *(illustrative, not endorsements)* |
|---|---|---|---|---|
| **A** | Contract & deal capture, DoA workflow | **Build** (on platform workflow) | Physical-supply contracts are simpler than a trading book. ETRM would be over-scoped unless hedging is in scope | If derivatives/hedging are added later: an ETRM package, integrated |
| A | Formula pricing engine | **Build** | Core differentiator. Must be auditable per invoice | — |
| A | Market data | **Integrate** | Licensed feeds | Platts, Argus APIs |
| A | Capacity / S&OP planning | **Build** (MVP) → **Buy** if advanced optimisation is needed | MVP is balance-and-gap. LP optimisation can be bought later | Supply-chain planning suites, OR-Tools |
| A | Laytime, demurrage & claims | **Build** | Excel today. Logic is well defined (charter-party terms) | Marine claims tools as an alternative |
| **B** | Order, nomination & movement management | **Build** | Ties A, C and D together. The core of the golden thread | — |
| B | Vessel tracking / port data | **Integrate** | Commodity data | AIS providers, port community system |
| B | Pipeline batch scheduling | **Build** (simple) / **Integrate** pipeline SCADA | Batch tickets only, no hydraulic modelling | Pipeline operator systems |
| **C** | Hydrocarbon accounting (VCF, recon, custody ledger) | **Build** | Central to everything downstream. Proprietary tolerances and ownership rules | Commercial HCA packages as a fallback if timelines slip |
| C | Tank gauging (ATG) | **Integrate** | OT hardware | Terminal ATG consoles via OPC-UA |
| C | Tank leasing & throughput billing | **Build** | Simple rules engine. Bills into Fusion AR | — |
| **D** | Replenishment forecasting | **Build** | Data advantage (own POS + ATG). ML improves it over time | — |
| D | Route / load optimisation (VRP) | **Buy / embed solver** | Hard optimisation problem. Mature solvers exist | Google OR-Tools (embed), commercial routing SaaS |
| D | Terminal automation (TAS) & gantry | **Integrate (retain)** | Safety-critical OT. Works today | TechnipFMC FuelFacs, gantry PLCs |
| **E1** | Forecourt controller, dispensers, POS terminals | **Integrate (retain/refresh)** | Hardware-bound, certified (weights & measures, payments) | Existing FCC/POS vendors |
| E1 | Station wet-stock reconciliation & SIR | **Build** | Reuses the C engine. Loss prevention differentiator | SIR service providers as a complement |
| E1 | Retail fuel pricing at site | **Build** (rules) | Regulated/set price in UAE. Simple distribution to POS | — |
| **E2** | C-store merchandising, item master, promotions | **Buy** (retail SaaS) or keep the Namos module during transition | Commodity retail capability | Retail ERP/merch SaaS |
| E2 | Lube bay & carwash job management | **Build** (light) or **Buy** | Small scope. Volumes feed revenue | Service-bay SaaS |
| E | Customer loyalty | **Integrate** | Separate platform with its own liability accounting | Existing loyalty platform |
| **F** | Shift close & cash management | **Build** | Needs the POS + bank + partner view in one place | — |
| F | Multi-tender settlement matching | **Build** (rules engine) / **Buy** a recon engine if volumes are very high | Domain-specific matching keys and MDR validation | Enterprise reconciliation tools |
| F | GL, AR/AP, cash management, financial reporting | **Integrate (Oracle Fusion)** | Financial system of record | Fusion GL, Cash Management, Subledger Accounting |
| F | Bank connectivity | **Integrate** | Standard formats | camt.053 / MT940, acquirer settlement files, H2H/SWIFT |
| Cross | Integration hub, event backbone | **Buy (managed)** | Commodity infrastructure | Managed Kafka, Oracle Integration Cloud / iPaaS |
| Cross | MDM | **Buy** for customer/vendor, **Build** a light hydrocarbon MDM | Product/tank/site models are domain-specific | MDM suites for party data |

**Result:** ~55% build (the differentiating domain core), ~15% buy, ~30% integrate. The built core is small and focused, about 15 domain services.

---

## 2. Target product architecture

### 2.1 Logical architecture (layered)

```
┌──────────────────────────────────── EXPERIENCE ──────────────────────────────────────┐
│ Control Tower │ Trader WB │ Scheduler WB │ Terminal Console │ Dispatch WB │          │
│ Station Cockpit (tablet) │ Finance Recon WB │ Driver App │ Partner/Lessee Portal     │
├──────────────────────────────── API GATEWAY + BFF ───────────────────────────────────┤
│ OAuth2/OIDC (Entra ID) · rate limiting · GraphQL BFF · WebSocket/SSE push            │
├──────────────────────────────── DOMAIN SERVICES (DDD) ───────────────────────────────┤
│ A Commercial  │ B Logistics │ C Hydrocarbon Acctg │ D Secondary Dist │ E Retail │ F Rev │
├──────────────────────────────── PLATFORM SERVICES ───────────────────────────────────┤
│ MDM · Workflow/DoA · Rules · Pricing/Calc runtime · Documents · Audit · Notify       │
├──────────────────────────────── EVENT BACKBONE & DATA ───────────────────────────────┤
│ Kafka + Schema Registry · Outbox/CDC · Postgres per service · Time-series · Lakehouse │
├──────────────────────────────── INTEGRATION & EDGE ──────────────────────────────────┤
│ iPaaS connectors: Fusion · Banks · Loyalty · Aggregators · Platts · AIS              │
│ OT edge: Terminal gateway (ATG, TAS/FuelFacs, Gantry) · Station agent (FCC, POS, ATG) │
│ Legacy: EBS (OSA) CDC (read) · Navision/Namos adapters (transition)                  │
└──────────────────────────────────────────────────────────────────────────────────────┘
```

### 2.2 Bounded contexts (DDD) for stages A–F

```mermaid
flowchart LR
  subgraph A["A · Commercial"]
    A1[Contract & Deal]
    A2[Pricing]
    A3[Capacity Planning]
    A4[Laytime & Claims]
  end
  subgraph B["B · Primary Logistics"]
    B1[Order & Nomination]
    B2[Movement & Transport]
  end
  subgraph C["C · Hydrocarbon Accounting & Terminal"]
    C1[Inventory & Custody Ledger]
    C2[Terminal Planning]
    C3[Storage Leasing]
  end
  subgraph D["D · Secondary Distribution"]
    D1[Replenishment]
    D2[Load & Trip Planning]
    D3[Bay Scheduling]
  end
  subgraph E["E · Retail Operations"]
    E1[Forecourt & Wet-stock]
    E2[Non-Fuel: C-Store, Lube, Carwash]
    E3[Site Pricing & Loyalty Gateway]
  end
  subgraph F["F · Revenue Realisation"]
    F1[Shift Close & Cash]
    F2[Settlement Matching]
    F3[Revenue Sub-ledger]
  end
  MDM[(MDM: Golden Records)]
  FUSION[[Oracle Fusion ERP]]

  A1 -- Deal approved --> B1
  A2 -- Price fixed --> F3
  A4 -. SOF events .-> B2
  B2 -- Receipt / outturn --> C1
  C1 -- Available stock --> D1
  D2 -- Load order --> TAS[[FuelFacs / TAS]]
  TAS -- BOL / meter ticket --> C1
  D2 -- Delivery --> E1
  E1 -- Sales & variance --> C1
  E1 -- Sales --> F1
  E2 -- Sales --> F1
  F1 --> F2 --> F3
  F3 -- Journals --> FUSION
  C1 -- Inventory journals --> FUSION
  A1 -- Purchase agreements --> FUSION
  MDM -.-> A & B & C & D & E & F
```

**Context-map relationships**

| Upstream → Downstream | Relationship | Notes |
|---|---|---|
| Commercial (A) → Logistics (B) | Customer/Supplier | B consumes `DealApproved` and `NominationRequested` |
| Logistics (B) → HC Accounting (C) | Customer/Supplier | `MovementReceived` carries a canonical QuantityTicket |
| HC Accounting (C) → all | **Published Language** | QuantityTicket schema is the shared language for every quantity |
| D ↔ TAS / FuelFacs | **Anti-Corruption Layer** | Translates load orders and meter tickets. Hides vendor model |
| E ↔ FCC / POS / ATG | **ACL via station edge agent** | Normalises multi-vendor forecourt protocols |
| F → Oracle Fusion | **Conformist** (to Fusion COA) + ACL | Fusion owns COA, ledgers and periods. F produces balanced journals |
| Loyalty / Banks / Aggregators → E, F | **ACL per partner class** | One canonical `Settlement` and `LoyaltyTransaction` model |
| Legacy EBS (OSA) → domains | **ACL + CDC** (transition only) | Read-only. Removed at decommission |

**Service inventory** (about 15 deployable services; each owns its data store)

| Context | Services | Store | Key events published |
|---|---|---|---|
| A | `contract-svc`, `pricing-svc`, `planning-svc`, `claims-svc` | Postgres | `commercial.deal.approved`, `commercial.price.fixed`, `commercial.claim.*` |
| B | `nomination-svc`, `movement-svc` | Postgres | `logistics.movement.*`, `logistics.bol.issued` |
| C | `hc-ledger-svc`, `terminal-plan-svc`, `lease-billing-svc` | Postgres + time-series | `hc.recon.closed`, `hc.recon.exception`, `hc.lease.billed` |
| D | `replenishment-svc`, `trip-svc` (embeds VRP solver), `bay-svc` | Postgres | `dist.order.triggered`, `dist.trip.planned`, `tas.load.*` |
| E | `forecourt-svc`, `wetstock-svc`, `nonfuel-svc` | Postgres + time-series | `retail.sale.posted`, `retail.wetstock.alert`, `retail.delivery.received` |
| F | `cash-svc`, `settlement-svc`, `subledger-svc` | Postgres | `retail.shift.closed`, `bank.settlement.matched`, `fin.journal.ready` |

### 2.3 Integration & event-driven backbone

```mermaid
flowchart TB
  subgraph Edge["OT / Edge (on-prem, IEC 62443 zones)"]
    TG["Terminal edge gateway<br/>OPC-UA · Modbus · MQTT<br/>store-and-forward"]
    SA["Station edge agent ×N<br/>FCC · POS · ATG<br/>72h offline buffer"]
    ATG1[Terminal ATG] --> TG
    TAS[FuelFacs / TAS] <--> TG
    GAN[Gantry PLCs] <--> TAS
    FCC[Forecourt controller] <--> SA
    POS[POS / EFT] <--> SA
    ATG2[Station ATG] --> SA
  end
  subgraph Cloud["Cloud (UAE region)"]
    GW[API Gateway]
    K[(Kafka + Schema Registry)]
    SVC[Domain services A–F]
    IP[iPaaS / connectors]
    LH[(Lakehouse / ML)]
  end
  TG -- mTLS MQTT/HTTPS --> K
  SA -- mTLS MQTT --> K
  GW --> SVC
  SVC <--> K
  K --> LH
  K <--> IP
  IP <--> FUS[[Oracle Fusion<br/>GL · AP · AR · Cash Mgmt]]
  IP <--> BANK[[Banks & acquirers<br/>camt.053 · MT940 · settlement files]]
  IP <--> LOY[[Loyalty platform]]
  IP <--> AGG[[Aggregators<br/>fleet cards · mobility apps]]
  IP --> MKT[[Platts / Argus]]
  IP --> AIS[[AIS / Port community]]
  EBS[[Oracle EBS OSA]] -. CDC read-only .-> K
```

**Integration patterns (concrete)**

| Need | Pattern | Technology recommendation |
|---|---|---|
| Service ↔ service state changes | Event notification + event-carried state transfer | Kafka topics per aggregate, Avro/Protobuf in Schema Registry, **transactional outbox** |
| Synchronous queries (UI, BFF) | REST/GraphQL behind gateway | API gateway (Azure APIM / Kong), GraphQL BFF |
| Oracle Fusion | REST APIs + FBDI for bulk journals, callbacks for status | Oracle Integration Cloud (native Fusion adapters) or the enterprise iPaaS |
| Banks | File and H2H: camt.053 / MT940 statements, acquirer settlement files | iPaaS SFTP/H2H + parser → canonical `Settlement` events |
| Loyalty, aggregators | Partner REST/webhooks, SFTP for statements | One connector per partner class behind an ACL |
| ATG / TAS / gantry | OPC-UA / Modbus / vendor protocol → MQTT at edge | Industrial edge gateway (e.g., Azure IoT Edge, AWS IoT Greengrass, Litmus) with store-and-forward |
| Forecourt (FCC/POS) | Vendor protocol (e.g., IFSF/Conexxus-style) → station agent → MQTT | Lightweight station agent on the site server |
| EBS during transition | Log-based CDC → Kafka (read-only) | Debezium or Oracle GoldenGate |
| Idempotency and ordering | Idempotency keys, partition by aggregate ID | `stationId`, `tankId`, `movementId` as partition keys |
| Replay / audit | Compacted topics + immutable event store retention | 7-year retention for financial events (tiered storage) |

**Topic taxonomy:** `<domain>.<aggregate>.<event>` (for example `hc.recon.exception`, `retail.shift.closed`, `bank.settlement.received`, `fin.journal.posted`). Every event carries `eventId`, `occurredAt`, `source`, `lob`, `site`, `correlationId` (the golden-thread ID) and `schemaVersion`.

### 2.4 Master Data Management (MDM) & golden-record strategy

**Style:** *registry + centralised hydrocarbon MDM*. A light, built **Hydrocarbon MDM service** is authoritative for operational entities (products, sites, tanks, assets). **Oracle Fusion** stays authoritative for financial entities (COA, legal entities, suppliers, customers' financial profile). Golden records are published as compacted Kafka topics (`mdm.<entity>`), so every service holds a local read-model.

| Entity | System of record (authoring) | Golden-record key | Critical attributes | Match / survivorship | Main consumers |
|---|---|---|---|---|---|
| **Product / Grade** | Hydrocarbon MDM | `productCode` (e.g., ULP95) | LOB, spec, density range, VCF table (54B/54E/6B), HS code, excise class, GL revenue mapping | Single authoring; versioned specs | All |
| **Terminal / Depot** | Hydrocarbon MDM | `siteId` | Location, licences, bays, custody points, owner | Single authoring | B, C, D |
| **Tank** | Hydrocarbon MDM | `tankId` | Strapping table (versioned), safe-fill, heel, product, owner/lessee, ATG tag | ATG tag must map 1:1. Calibration certificates attached | C, D, E |
| **Retail station** | Hydrocarbon MDM (ops) + Fusion (cost centre) | `stationId` ↔ Fusion cost centre | Address, geofence, tanks, dispensers, operating model (COCO/DODO), cost centre | Cross-reference table. Fusion wins on financial attributes | D, E, F |
| **Dispenser / nozzle** | Hydrocarbon MDM | `dispenserId` | Grades, meter serials, calibration due date | Single authoring | E |
| **Vessel / truck / compartment** | Hydrocarbon MDM | IMO / plate | Compartments, capacities, certifications, owner | Synced with fleet system | B, D |
| **Contract / agreement** | Contract service (A) | `contractId` | Parties, formula version, incoterm, tolerance, laytime terms | Single authoring, versioned | A, B, F, Fusion |
| **Counterparty / customer / supplier** | **Oracle Fusion** (financial master) + MDM cross-ref | Fusion party ID | Legal name, TRN (VAT), credit limit, bank details, KYC | Match on TRN + legal name. Fusion wins on finance, MDM on ops contacts | A, B, E, F |
| **Fleet / loyalty customer** | Loyalty platform / aggregator | Partner customer ID | Card tokens (never PAN), tiers | Cross-ref only. No PII replication beyond need | E, F |
| **Chart of accounts & mapping** | **Oracle Fusion** | COA segment combination | Accounts, cost centres, intercompany | Fusion authoritative. Mapping rules in the F rules engine (versioned) | C, F |
| **Tender / payment method** | MDM (ops) + F rules | `tenderCode` | Acquirer, MDR contract rate, settlement lag, clearing account | Single authoring | E, F |
| **Unit of measure & conversion** | Hydrocarbon MDM | `uomCode` | Factors, reference temperature, standard tables | Single authoring | All |

**Governance:** data owners per domain (for example, Terminal Manager owns tank master data), stewardship workflow with maker-checker for strapping tables and GL mappings, data-quality rules running in the event pipeline (for example, "ATG tag must map to an active tank"), and quality KPIs on the control tower.

---

## 3. End-to-end data & process flow (molecule-to-dollar)

### 3.1 One batch, six stages

This traces a **35,000 MT spot cargo of ULP95**, from deal to bank statement. The same `correlationId` (golden-thread ID) travels with every event, so any dirham in the GL can be traced back to the molecule and the contract.

```mermaid
sequenceDiagram
  autonumber
  participant A as A · Commercial
  participant B as B · Logistics
  participant C as C · HC Ledger
  participant D as D · Distribution
  participant TAS as FuelFacs/TAS
  participant E as E · Retail
  participant F as F · Revenue
  participant FUS as Oracle Fusion
  participant BANK as Bank/Acquirer

  A->>A: Deal captured, DoA approved
  A->>FUS: Purchase agreement (AP)
  A->>B: commercial.deal.approved
  B->>B: Nomination, vessel, laycan
  B-->>A: SOF events (NOR, all fast, hoses off) → laytime
  B->>C: logistics.movement.received (B/L 35,000 MT)
  C->>C: Outturn @15°C (VCF 54B) vs B/L → transfer loss
  C->>FUS: Goods receipt + inventory journal
  A->>A: Price fixed (Platts BL±2 + diff) → final invoice
  A->>FUS: Supplier invoice / provisional true-up
  E->>D: telemetry.station.tank-level (ATG)
  D->>D: Forecast + trigger + trip/compartment plan
  D->>TAS: Load order (ACL)
  TAS-->>C: Meter tickets + BOL (dispatch @15°C)
  C->>C: Daily depot recon (book vs ATG) → gain/loss
  C->>FUS: Stock-loss / transfer journal
  D->>E: retail.delivery.received (BOL vs station ATG delta)
  E->>E: Pump sales by grade · wet-stock recon (SIR)
  E->>F: retail.sale.posted (tenders, VAT)
  F->>F: Shift close (expected vs declared)
  F->>FUS: Revenue sub-ledger journal (DR receivables / CR revenue, VAT)
  BANK-->>F: Settlement file + camt.053
  F->>F: Match batches · validate MDR · clear receivables
  F->>FUS: Cash application journal (DR bank, DR fees / CR receivable)
```

### 3.2 Step table: ownership, triggers, reconciliations

| # | Stage | Business event | System of record | Real-time trigger | Automated reconciliation / control | Fusion posting |
|---|---|---|---|---|---|---|
| 1 | A | Spot deal approved | Contract svc | DoA workflow complete | Credit limit vs exposure | Purchase agreement |
| 2 | A/B | Vessel nominated, NOR tendered | Nomination svc | AIS geofence + agent SOF | Laytime clock starts automatically | — |
| 3 | B | B/L issued at load port | Movement svc | B/L document / API | B/L vs nominated qty (± tolerance) | — |
| 4 | C | Discharge into JA-T101 | HC ledger | ATG level change + movement start | GOV → GSV @15°C (54B) | — |
| 5 | B/C | Outturn finalised | HC ledger | Hoses off + ATG settled | **Transfer loss**: B/L vs ship vs shore (0.3%) → claim | Goods receipt (qty @15°C), accrual |
| 6 | A | Price window closes | Pricing svc | 5th Platts quote published | Formula recalculated; provisional vs final | Supplier invoice / true-up |
| 7 | A | Laytime statement | Claims svc | Hoses off | Demurrage computed; time-bar watch | Demurrage accrual |
| 8 | D | Station below reorder point | Replenishment svc | Station ATG telemetry | Projected stock at delivery vs safety stock | — |
| 9 | D | Truck loaded at bay | TAS (meter) → HC ledger | TAS load-complete event | Meter ticket vs tank drop (depot recon) | Stock transfer (depot → station) |
| 10 | C | Daily depot close | HC ledger | 06:00 cut-off | **Ops gain/loss**: book vs ATG (±0.2% throughput) | Stock gain/loss journal |
| 11 | E | Delivery received at station | Wet-stock svc | Station ATG delta + driver e-POD | BOL vs ATG delivery delta (delivery shortage) | — |
| 12 | E | Fuel sold | Forecourt svc | FCC/POS transaction | **Wet-stock SIR**: meter sales vs ATG (1% + 130 gal) | — |
| 13 | F | Shift closed | Cash svc | Cashier end-of-shift | **Tender recon**: expected vs declared; ±AED 10 cash tolerance | Revenue + VAT + over/short journal |
| 14 | F | Settlement received | Settlement svc | Acquirer / partner file | **Settlement match**: batch ref, gross, MDR fee | Cash application, fee expense |
| 15 | F | Bank statement received | Settlement svc | camt.053 / MT940 | **Bank recon**: settlement net vs statement credit | Bank reconciliation in Fusion Cash Mgmt |

### 3.3 Two reconciliation loops

```
 PHYSICAL LOOP (molecules)                          FINANCIAL LOOP (dirhams)
 ─────────────────────────                          ────────────────────────
 B/L ─► ship ─► shore outturn   (transfer loss)     POS expected ─► declared   (shift close)
          │                                                 │
 depot book ─► depot ATG        (ops gain/loss)     EFT batch ─► acquirer file (settlement)
          │                                                 │
 BOL ─► station ATG delta       (delivery loss)     settlement net ─► bank stmt (bank recon)
          │                                                 │
 meter sales ─► station ATG     (wet-stock SIR)     sub-ledger ─► Fusion GL    (GL recon)
          └──────────────── QUANTITY × PRICE = VALUE ──────────┘
                     (every journal line carries correlationId + QuantityTicket)
```

---

## 4. Application rationalisation & strangler-fig migration roadmap

### 4.1 Rationalisation (TIME model: Tolerate, Invest, Migrate, Eliminate)

| # | Application | Stages | Today's role | Disposition | Target | Retire / cut-over |
|---|---|---|---|---|---|---|
| 1 | Oracle EBS (OSA) | A–F (~70% of journey) | Contracts, orders, inventory, loading, retail postings | **Eliminate** | Domain services A–F + Fusion | Capability by capability, final switch-off end of Phase 3 |
| 2 | Excel (pricing, demurrage, recon, schedules) | A, B, C | Shadow systems | **Eliminate** | Engines (pricing, laytime, VCF, recon) | As each engine passes the parallel run |
| 3 | Oracle Fusion | A–F | Financial book of record | **Invest** | Single GL, AP, AR, Cash Mgmt | — |
| 4 | ATG (terminal & station) | C, D, E | Tank telemetry | **Tolerate / integrate** | Edge → event stream | — |
| 5 | TechnipFMC FuelFacs (TAS) | D | Loading authorisation, meters, BOL | **Tolerate / integrate** | ACL adapter | — |
| 6 | Gantry automation | D | Bay PLCs | **Tolerate / integrate** | Via TAS | — |
| 7 | Navision | E, F | Retail back office / finance | **Eliminate** | E + F + Fusion | Phase 2 |
| 8 | Namos | E | Retail POS back office / C-store | **Migrate** | E (ops); C-store merch to bought SaaS | Phase 2–3 |
| 9 | Customer loyalty | E, F | Earn/burn, liability | **Tolerate / integrate** | Loyalty ACL | — |
| 10 | Bank integrations | F | Settlement, statements | **Migrate** (P2P → connector) | Bank connector | Phase 2 |
| 11 | Aggregators | E, F | Fleet cards, apps | **Migrate** (P2P → connector) | Aggregator connector | Phase 2 |

**Outcome:** **11 → 4** applications in the user's journey (FuelStream One, Oracle Fusion, ATG, TAS). Retail integrations go from about 17 point-to-point links to **5 managed connectors** on one hub.

### 4.2 Phased roadmap

**Prioritisation logic**
1. **Foundation first:** the stock ledger (C) is the dependency for B, D and E. Fusion connectivity and MDM come before any cut-over.
2. **High weight and high pain next:** A and C (20% each) carry the Excel and EBS risk.
3. **Quick financial win in parallel:** F settlement matching runs in *shadow mode* early (read-only against Navision/Namos data) to prove the value of cash reconciliation before the Retail cut-over.
4. **Retail last within scope:** E needs station edge agents rolled out site by site. Most physical risk sits here.

```mermaid
gantt
  title FuelStream One: phased rollout (indicative, months from mobilisation)
  dateFormat  YYYY-MM-DD
  axisFormat  %b %y
  section Phase 0 · Foundation
  Platform, Kafka, API GW, CI/CD, IAM         :p0a, 2027-01-01, 90d
  Hydrocarbon MDM + Fusion connector          :p0b, 2027-01-01, 120d
  EBS CDC (read) + terminal edge gateway      :p0c, 2027-02-01, 90d
  section MVP / Phase 1 · Midstream (70%)
  R1 · C Hydrocarbon accounting + ATG (20%)   :p1a, 2027-04-01, 150d
  R2 · A Pricing + laytime/claims (20%)       :p1b, 2027-05-01, 150d
  R3 · B Nominations & movements (15%)        :p1c, 2027-08-01, 120d
  R4 · D Replenishment + TAS adapter (15%)    :p1d, 2027-09-01, 150d
  F settlement matching (shadow mode)         :p1e, 2027-09-01, 120d
  section Phase 2 · Downstream (30%)
  Station edge agent pilot (5 sites)          :p2a, 2028-01-01, 60d
  E1 Forecourt + wet-stock (waves)            :p2b, 2028-02-01, 180d
  F Shift close + settlement + sub-ledger     :p2c, 2028-01-01, 180d
  E2 Non-fuel + loyalty/aggregator connectors :p2d, 2028-04-01, 150d
  Navision retirement                         :milestone, m1, 2028-08-01, 0d
  section Phase 3 · Decommission & optimise
  EBS OSA final cut-over & archive            :p3a, 2028-08-01, 120d
  Namos retirement / C-store SaaS             :p3b, 2028-08-01, 120d
  AI (demand sensing, VRP, leak prediction)   :p3c, 2028-10-01, 180d
```

| Phase | Duration | Scope | Exit criteria | EBS (OSA) footprint after |
|---|---|---|---|---|
| **0 · Foundation** | M0–M4 | Landing zone (UAE region), Kafka, gateway, IAM, CI/CD, observability, MDM v1, Fusion connector, EBS CDC, terminal edge | First event round-trip ATG → platform → Fusion test ledger | ~70% (unchanged) |
| **MVP / Phase 1** | M3–M14 | R1 C → R2 A → R3 B → R4 D; F in shadow | Two consecutive month-ends closed with platform-sourced inventory and pricing, and no Excel | **~30%** (retail still on EBS/Navision) |
| **Phase 2** | M12–M20 | E1, E2, F live; retail connectors; station waves | All stations on the edge agent, T+1 cash recon, Navision off | **~5%** (history, residual reports) |
| **Phase 3** | M19–M30 | EBS archive and switch-off, Namos retirement, optimisation/AI | EBS read-only archive. Licences terminated | **0%** |

### 4.3 How to retire EBS (OSA) and Excel safely

**Strangler-fig pattern, per capability**

```
 ① SHADOW         ② COMPARE           ③ SWITCH READS      ④ SWITCH WRITES      ⑤ RETIRE
 EBS is master  →  Platform computes →  Users work in   →  Platform is master →  EBS module
 CDC → platform    in parallel; diff    platform; EBS      posts to Fusion;      read-only,
                   reports daily        still posts        EBS fed back by CDC   then archived
                                                           only if needed
```

| Guardrail | How |
|---|---|
| **Parallel run** | At least 2 month-end closes per capability, with automated diff reports (quantities to 0.01%, values to AED 1) |
| **Golden-test Excel** | Historical spreadsheets become regression fixtures: the engine must reproduce 12 months of Excel outputs, or explain the difference |
| **No operational dependency on cloud** | TAS/gantry keeps loading standalone. Station POS/FCC keeps trading. Edge buffers sync later, so a cloud outage never stops a truck or a pump |
| **Cut-over windows** | Never in the last or first 5 working days of a month. Never during peak (Ramadan evenings, holiday weekends) |
| **Wave rollout** | Terminals one by one. Stations in waves (5 pilot → 20 → rest), grouped by POS/FCC vendor |
| **Rollback** | Feature flags per site and capability. EBS stays writable (via reverse CDC) until the phase exit criteria are met |
| **Data migration** | Only open items (open contracts, in-transit, tank balances, open receivables). History stays in an EBS read-only archive or the lakehouse |
| **Controls and audit** | Internal audit signs off reconciliation logic and the GL mapping before switching writes. SoD rules enforced from day one |
| **People** | Super-users per terminal/area. "Exceptions-first" training. Hypercare of 4 weeks per wave |

---

## 5. Product backlog & functional MVP specification

### 5.1 Personas

| Persona | Goals | Pain today | Primary modules | Success measure |
|---|---|---|---|---|
| **Trader / Scheduler** | Secure supply at the best landed cost; keep tanks balanced | Excel pricing, emails for nominations, demurrage surprises | A, B | Landed-cost variance, demurrage $/voyage |
| **Terminal Operator / Manager** | Safe operations, accurate stock, fast daily close | Dip sheets, Excel VCF, 4–6 h close, gain/loss disputes | C | Close time, % tanks within tolerance |
| **Dispatch Planner** | Right fuel, right station, right time, full trucks | Phone-driven dispatch, run-outs, bay queues | D | Stock-outs, truck fill %, km/1000 L |
| **Station Manager** | Never run dry, no losses, balanced tills, store sales | Navision + Namos + portals, late variance discovery | E, F | Wet-stock variance, shift variance, non-fuel sales |
| **Finance Controller** | Fast, clean close; full audit trail; cash in bank | Manual EBS journals, T+3–5 cash recon, unexplained differences | C, F | Days to close, % auto-matched, DSO |

### 5.2 Epics & user stories (MVP stories marked ★)

#### A · Sourcing

| Epic | User story | Acceptance criteria (summary) |
|---|---|---|
| A-E1 Contract & deal | ★ As a **Trader**, I want to capture a spot deal with a formula and have it routed through DoA so that it is approved the same day | DoA matrix by value/LOB; SoD (no self-approval); Fusion purchase agreement created on approval |
| A-E2 Formula pricing | ★ As a **Trader**, I want to define a multi-index formula with a pricing window so that every invoice is priced automatically and auditably | Supports BL±n, month average, prior-week; weights; diff/freight/insurance; USD/MT→AED/L; formula versioned; price lineage stored per invoice |
| A-E2 | ★ As a **Finance Controller**, I want provisional and final prices reconciled automatically so that true-ups post without manual work | True-up journal generated when the window closes; difference report |
| A-E3 Capacity planning | As a **Scheduler**, I want monthly supply vs demand vs storage by LOB so that I can trigger spot RFQs early | Gap classification; RFQ draft created from a gap |
| A-E4 Laytime & claims | ★ As a **Claims Analyst**, I want laytime calculated from SOF events so that demurrage claims are complete and never time-barred | NOR+6h/all-fast logic; exclusions; despatch; alerts at T-30 and T-10 days; claim status workflow |

#### B · Source to terminal

| Epic | User story | Acceptance criteria |
|---|---|---|
| B-E1 Monthly plan | ★ As a **Scheduler**, I want a monthly receipt/shipment plan by channel (B2B, retail, aviation, inter-terminal) so that supply matches demand | Plan vs actual; versioned plans; locks after approval |
| B-E2 Nominations & movements | ★ As a **Scheduler**, I want one movement record for vessel, pipeline and truck so that everyone sees one status | State machine Nominated→Received; B/L / pumping ticket captured; ETA from AIS/telematics |
| B-E3 Transfer loss | ★ As a **Claims Analyst**, I want B/L vs ship vs shore losses computed so that claimable losses are raised automatically | Transit vs discharge split; tolerance per contract; claim quantity and value |

#### C · Depot / terminal storage

| Epic | User story | Acceptance criteria |
|---|---|---|
| C-E1 Live inventory | ★ As a **Terminal Operator**, I want live tank levels corrected to 15°C so that I see sellable stock without dipping | ATG ≤60 s latency; strapping-table versioning; GOV→GSV→MT per 54B/54E |
| C-E2 Daily reconciliation | ★ As a **Terminal Manager**, I want the daily book vs physical recon automated so that I only review exceptions | Tolerance per product/tank; auto-approve within tolerance; exception workflow; journal to Fusion |
| C-E3 Terminal movements | As a **Terminal Operator**, I want inter-tank/inter-terminal transfers planned and approved so that stock moves are controlled | Maker-checker; capacity checks; auto-record from ATG |
| C-E4 Leasing & throughput | As a **Commercial Manager**, I want lessee stock and billing automated so that partners (e.g., Emdad, EmOil) are invoiced correctly | Custody ledger per owner; storage, throughput and take-or-pay; AR invoice to Fusion |

#### D · Truck loading

| Epic | User story | Acceptance criteria |
|---|---|---|
| D-E1 Replenishment | ★ As a **Dispatch Planner**, I want orders auto-generated from station ATG and forecasts so that stations never run dry | Forecast per tank; trigger when projected stock at delivery ≤ safety stock; order in compartment multiples |
| D-E2 Trip & load planning | ★ As a **Dispatch Planner**, I want multi-drop trips with compartment allocation so that trucks run full and efficiently | No product mixing; ≤N drops; route sequence; utilisation % |
| D-E3 TAS & bays | ★ As a **Terminal Operator**, I want load orders pushed to FuelFacs and bays auto-booked so that drivers load without paperwork | Load order → TAS ACK ≤5 s; bay rules by product; BOL and meter tickets returned and posted |

#### E · Retail operations

| Epic | User story | Acceptance criteria |
|---|---|---|
| E-E1 Forecourt sales | ★ As a **Station Manager**, I want product-wise sales from the forecourt in near real time so that I don't wait for Namos exports | FCC/POS events ≤5 min; offline buffer ≥72 h; idempotent replay |
| E-E2 Wet-stock (SIR) | ★ As a **Station Manager**, I want daily wet-stock recon with leak detection so that losses are caught in days, not months | Daily recon per tank; 1% + 130 gal cumulative test; streak detection; investigation workflow; delivery shortage check |
| E-E3 Dispenser health | As a **Maintenance Lead**, I want calibration and offline status per dispenser so that I fix issues before they cost money | Proving results captured; ±0.5% legal limit; work orders |
| E-E4 Non-fuel | As a **Station Manager**, I want C-store, lube and carwash sales and stock in one cockpit so that I can manage the whole site | Category sales; days-on-hand; suggested orders; lube/carwash job counts |
| E-E5 Loyalty & aggregators | As a **Retail Manager**, I want loyalty and fleet/app transactions normalised so that partner programmes reconcile automatically | Canonical `LoyaltyTransaction` and `PartnerTransaction`; liability events |

#### F · Bank & revenue realisation

| Epic | User story | Acceptance criteria |
|---|---|---|
| F-E1 Shift close | ★ As a **Station Manager**, I want shifts to close automatically when tenders balance so that supervisors only handle exceptions | Expected vs declared per tender; cash tolerance configurable; approve/escalate with reason |
| F-E2 Settlement matching | ★ As a **Finance Controller**, I want POS batches matched to acquirer, fleet and aggregator settlements so that unsettled or over-charged items surface on T+1 | Match by reference/amount; MDR fee validation; unmatched and orphan queues; dispute workflow |
| F-E3 Revenue sub-ledger | ★ As a **Finance Controller**, I want balanced journals generated per station and shift and posted to Fusion GL so that EBS OSA is no longer needed | Configurable COA mapping; VAT split; balanced check; posting status callback; reversal support |
| F-E4 Bank reconciliation | As a **Treasury Analyst**, I want settlements matched to bank statement lines so that cash is applied automatically | camt.053/MT940 ingest; auto cash application; Fusion Cash Mgmt recon |
| F-E5 Reporting | As a **CFO**, I want daily revenue, tender mix and cash conversion by channel so that I can manage working capital | Dashboards; drill to transaction; export |

### 5.3 MVP functional definition (Phase 1 + F shadow)

**MVP = ★ stories in A, B, C, D, plus F-E2 in shadow mode.** Definition of done for the MVP:

1. One terminal (Jebel Ali) live on platform inventory, with Fusion inventory journals sourced from the platform.
2. All spot and term contracts priced by the engine. Excel pricing retired for those contracts.
3. Laytime statements generated for 100% of voyages. Zero claims past the time bar.
4. Auto-replenishment live for the pilot station cluster (≥20 stations), with load orders flowing to FuelFacs.
5. Settlement matching producing a daily exception report for all stations (read-only; no postings yet).

### 5.4 Non-functional requirements

| Category | Requirement | Target / standard |
|---|---|---|
| **OT/IT security** | Network segmentation by Purdue levels; zones and conduits; no inbound connections from cloud to OT | IEC 62443-3-3 (SL2 minimum for terminals); outbound-only mTLS from the edge |
| | Unidirectional telemetry where policy requires | Data diode option for ATG at terminals |
| | Identity | SSO (Entra ID), MFA, RBAC + ABAC (site/LOB), SoD rules (maker-checker) |
| | Payments | Platform stays **out of PCI DSS scope for PAN**: tokens and masked card data only. POS/EFT stays certified |
| | Data protection | Encryption at rest (AES-256, CMK) and in transit (TLS 1.2+); UAE PDPL compliance; UAE in-country region |
| **Offline resilience** | Terminals load trucks with the cloud unavailable | TAS standalone; edge buffer ≥24 h; ordered replay |
| | Stations trade with the WAN down | Station agent buffer ≥72 h; POS/FCC independent; idempotent event IDs |
| | Platform availability | 99.9% (C, D, E, F operational APIs); 99.5% (A, B, planning) |
| | Disaster recovery | RPO ≤5 min, RTO ≤1 h for operational services; DR across availability zones/regions |
| **Auditability** | Immutable trail of every quantity correction, formula version, approval and journal | Append-only event store; 7–10 year retention per UAE requirements; hash-chained audit log |
| | Explainability | Every price and every journal line links to inputs (quotes, VCF, tickets) via `correlationId` |
| **Units of measure** | Canonical QuantityTicket: `value`, `uom`, `basis` (TOV/GOV/GSV/NSV/mass), `temperature`, `density@15°C` / `API gravity`, `referenceStd` | One conversion service; no conversions inside UIs |
| | Supported units | L, m³, BBL (158.987 L), US gal (3.785 L), MT (in air / in vacuum), kg |
| | Standards | ASTM D1250 / API MPMS 11.1: **Table 54B/54A/54E** (15°C, density), **Table 6B** (60°F, API gravity); WCF = ρ − 1.1 kg/m³ for mass in air |
| | Dual reference | Aviation and international cargo may quote at 60°F/BBL; retail and terminals at 15°C/L. Both are stored, never re-derived ad hoc |
| **Performance** | ATG reading → GSV visible | ≤60 s (p95) |
| | Load order → TAS ACK | ≤5 s (p95) |
| | Shift close → journal ready | ≤5 min |
| | Scale | ≥15 M events/day (10× current telemetry); 500+ stations |
| **Localisation** | Languages, currency, tax | English/Arabic UI (RTL); AED + USD; UAE VAT 5% and excise where applicable |
| **Observability** | Tracing, metrics, logs; business SLOs | OpenTelemetry; SLO dashboards per domain (e.g., % stations reporting in the last 15 min) |
| **Engineering** | Quality gates | ≥85% coverage on engines; contract tests on all events (schema compatibility); IaC; blue/green deploys |

---

## 6. Business case & KPI framework

### 6.1 KPI framework by stage

| Stage | KPI | Baseline (typical / to be measured) | Target (post-rollout) | Measured from |
|---|---|---|---|---|
| **A** | Demurrage cost per voyage | Measure (Excel) | **−20–30%** | Claims svc |
| A | Claims lost to time bar | Not tracked | **0** | Claims svc |
| A | Pricing cycle (B/L → final invoice) | 5–10 days, manual | **≤1 day** after window close | Pricing svc |
| A | Supply coverage accuracy (contracted vs demand) | ±15% | **±5%** | Planning svc |
| **B** | Unclaimed transfer losses (% of marine volume) | ~0.1% | **<0.03%** | Movement svc |
| B | Plan attainment (monthly) | Not systematic | **≥95%** | Nomination svc |
| **C** | Ops gain/loss variance (% throughput) | 0.2–0.4% | **≤0.1%**, explained | HC ledger |
| C | Daily stock close time | 4–6 h | **<15 min** | HC ledger |
| C | Tanks reconciled automatically | 0% | **≥90%** | HC ledger |
| C | Lease billing cycle | Monthly, manual | **Automatic on day 1** | Lease svc |
| **D** | Station run-outs | Measure | **−90%** (near-zero) | Replenishment svc |
| D | Truck fill utilisation | ~75–80% | **≥92%** | Trip svc |
| D | km per 1,000 L delivered | Measure | **−10–15%** | Trip svc |
| D | Bay turnaround | Measure | **−20%** | Bay svc / TAS |
| **E** | Wet-stock variance (% sales, cumulative) | Discovered monthly | **Detected ≤3 days**, ≤0.3% | Wet-stock svc |
| E | Dispensers out of calibration | Measure | **0 beyond legal limit** | Forecourt svc |
| E | Non-fuel share of station gross margin | Measure | **+3–5 pp** | Non-fuel svc |
| **F** | Cash reconciliation time | T+3 to T+5 | **T+1 by 09:00** | Settlement svc |
| F | Shifts auto-closed | 0% | **≥85%** | Cash svc |
| F | Settlement auto-match rate | Manual | **≥95%** | Settlement svc |
| F | DSO: fleet cards / aggregators | 18–21 days | **≤7 days** | Fusion AR |
| F | MDR over-charges recovered | 0 | **100% identified** | Settlement svc |
| **Cross** | Applications in the journey | 11 | **4** | EA inventory |
| Cross | Retail point-to-point integrations | 5 classes / ~17 links | **5 managed connectors / 1 hub** | Integration catalogue |
| Cross | Journey on EBS (OSA) + Excel | ~70% | **0%** | Capability map |
| Cross | Touchless molecule-to-cash (% events with no manual step) | <20% | **≥80%** | Event analytics |

### 6.2 Illustrative business case

**Assumptions** (replace with actuals):

| Assumption | Value |
|---|---|
| Annual throughput (terminals) | 1.6 M MT (~2.0 bn L) |
| Product value | USD 750 / MT |
| Marine voyages per year | 180; average demurrage today USD 22k per voyage |
| Retail network | 120 stations; AED 1.2 bn card and wallet sales per year; AED 400 m fleet/aggregator sales per year |
| Retail back-office finance team | 18 FTE at USD 45k fully loaded |
| Legacy run cost to be retired | EBS OSA support and customisation, Navision/Namos licences, point-to-point maintenance |
| FX | 3.6725 AED/USD |

| Benefit line | Logic | Annual value (USD) |
|---|---|---|
| Ops gain/loss reduction (C) | 0.05% of throughput × 1.6 M MT × $750 | **0.60 M** |
| Transfer-loss claims recovered (B) | 0.05% of marine volume (1.2 M MT) × $750 | **0.45 M** |
| Demurrage reduction (A) | 20% × 180 voyages × $22k | **0.79 M** |
| Time-barred claims avoided (A) | 5% of claim value recovered | **0.20 M** |
| Station run-outs avoided (D/E) | 240 events × 7,200 L × AED 0.30 margin (+ non-fuel halo) | **0.20 M** |
| Distribution efficiency (D) | 10% fewer km on a ~$3 M secondary-haulage spend | **0.30 M** |
| Wet-stock losses caught early (E) | 0.1% of ~880 M L retail fuel volume caught early × ~$0.40/L product cost | **0.35 M** |
| Finance productivity (F) | 18 → 6 FTE for cash and retail recon (redeployed) | **0.54 M** |
| MDR over-charge recovery (F) | 0.03% × AED 1.2 bn | **0.10 M** |
| Working capital (F) | DSO 20 → 7 days on AED 400 m → ~AED 14 m released × 6% cost of capital | **0.23 M** (+ ~$3.9 M one-off cash release) |
| Legacy licence and run-cost retirement | EBS OSA, Navision, Namos, P2P maintenance | **1.60 M** |
| **Total recurring benefit (steady state)** | | **≈ 5.4 M / year** |

| Cost line | Estimate (USD) |
|---|---|
| Build & integrate (Phases 0–3, ~30 months, blended squads) | 10–13 M one-off |
| Edge hardware & station rollout | 0.8–1.2 M one-off |
| Run (cloud, Kafka, iPaaS, support, licences for bought components) | 1.4–1.8 M / year |

**Indicative outcome:** net recurring benefit of about **$3.6–4.0 M per year** after run costs, plus a one-off working-capital release of about **$3.9 M**. **Payback in about 3–4 years** from mobilisation, including the working-capital release. Benefits ramp up: about 40% at the end of Phase 1, 80% at the end of Phase 2, 100% after Phase 3.

**Sensitivity:** the case depends most on (1) gain/loss and wet-stock assumptions and (2) legacy run-cost retirement. Validate both in the first 8 weeks, using 12 months of recon data and the actual EBS/Navision cost base.

### 6.3 Benefits realisation governance

- KPI baselines captured in Phase 0 from historical EBS, Excel and Navision data.
- Each release has a benefits owner (a business lead, not IT) and a target date.
- The control tower shows KPIs live. The steering committee reviews monthly.

---

## 7. Appendix: concrete technical recommendations

| Area | Recommendation | Why |
|---|---|---|
| Cloud & region | A hyperscaler region in the UAE (e.g., Azure UAE North, AWS me-central-1, OCI Abu Dhabi/Dubai). OCI is worth considering for proximity to Fusion | Data residency; low latency to Fusion |
| Runtime | Kubernetes (managed) + GitOps (Argo CD); services in Java/Kotlin or TypeScript; engines as pure libraries | Portability; engines are reusable in edge and batch |
| Event backbone | Managed Kafka (Confluent Cloud / MSK / Event Hubs Kafka API) + Schema Registry; outbox via Debezium | Durable, replayable, ordered per key |
| Datastores | PostgreSQL per service; TimescaleDB or a managed time-series service for telemetry; object storage + lakehouse (Delta/Iceberg) for analytics | Fit per workload |
| Integration | Oracle Integration Cloud for Fusion (prebuilt adapters, FBDI); the same iPaaS or a lightweight connector framework for banks, loyalty and aggregators | Fastest path to Fusion; one ops model |
| Edge | Industrial edge gateway at terminals; containerised station agent on site servers; MQTT (Sparkplug B for OT payloads) | Offline-first; standard OT protocols |
| Calculation engines | Versioned libraries with golden-test suites (as in `src/engines`). The same code runs in services and at the edge | One truth for pricing, VCF, laytime, recon |
| Optimisation | Google OR-Tools (VRP with capacities and time windows) inside `trip-svc` | Mature, free, embeddable |
| Analytics / ML | Lakehouse + feature store; models for demand sensing, leak prediction and dynamic safety stock | Phase 3 value levers |
| Security | Zero-trust network access; secrets in a vault (Key Vault / KMS); SIEM integration; OT monitoring (e.g., passive ICS IDS) | Required for IEC 62443 and audit |
| Delivery model | 6 stream-aligned squads (one per bounded-context group: A, B+C, D, E, F, platform) + enabling team (integration/OT) | Conway-aligned with the architecture |
| Demo → product | The demo's engines and UI patterns become the MVP's reference implementation; seed data replaced by MDM and CDC | De-risks the build |

---

*Phase 1 (A–D) and Phase 2 (E–F) screens are available in the demo app; see `README.md` to run it.*
