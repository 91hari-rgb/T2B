# Demo Script (about 20 minutes)

**Storyline:** follow one 35,000 MT gasoline cargo from deal to truck rack to forecourt to bank, and show what happens at each hand-off that used to need EBS, Excel, Navision or a phone call.

## 1. Control Tower (2 min)
- The value-chain strip mirrors the A–F process flow. Phase 1 covers A–D, which is 70% of the weight.
- KPI row: **11 → 4 applications**, **~70% legacy → 0%**, **5 point-to-point links → 1 hub**.
- **Golden thread:** the Vitalis spot cargo is traced across modules with no re-keying.
- **Exceptions:** each one links straight into the module that resolves it.
- **Live event stream:** this is the integration backbone. Click *Live* in the top bar to pause it.

## 2. Module A: Sourcing (4 min)
1. **Contracts & Deals:** select `SP-2026-0388` (Pending Approval) and click **Approve & sync to Fusion**. Exposure updates and the DoA steps tick.
2. **Formula Pricing Engine:** the CT-0012 preset shows the B/L ±2 window shaded on the Platts chart. Change the **B/L date** or switch to **Month average**, and the build-up recalculates from USD/MT to AED/L including VAT. Then load the **LPG preset** to show a weighted two-index blend.
3. **Capacity Planning:** Fuel shows a December shortfall and a **Spot RFQ** recommendation. Switch to Aviation.
4. **Demurrage:** the time-bar alerts sit at the top. Open `VY-26-1187` and click **Add 4h shore delay**. The claim falls in real time, which is the argument for owning the laytime statement in the platform and not in Excel.

## 3. Module B: Source to Terminal (2 min)
1. Filter **Marine**. Select `SH-88451` (Nominated) and click **Advance** through the stages. A B/L is issued and ship and outturn figures appear.
2. **Transfer Loss Control:** `SH-88412` shows a 0.42% loss against the 0.30% tolerance, so a claimable quantity is calculated.
3. **Monthly Order Plan:** plan vs actual across B2B, retail, aviation and inter-terminal channels.

## 4. Module C: Depot / Terminal (3 min)
1. **Tank Farm:** levels move with the live ATG feed. Select `JA-T101` (receiving). VCF at 33.4°C → GSV @15°C → MT are shown with the ASTM 54B coefficients.
2. **Inventory Reconciliation:** book vs physical for every tank. Within-tolerance tanks are auto-approved. Click **Exception — investigate** on `JA-T202`, then **Post approved to Fusion**.
3. **Tank Renting & Leasing:** the EmOil take-or-pay shortfall is calculated automatically into the November invoice.

## 5. Module D: Truck Loading (3 min)
1. **Auto-Replenishment:** stations ranked by days of cover. ST-1083 is critical.
2. **Load & Trip Planning:** the trips are already built. Show compartment allocation (no product mixing) and the drop sequence map. Click **Create load order → FuelFacs**.
3. **Bay / Slot Scheduling:** the new truck appears as *Queued* on the first feasible bay after now.

## 6. Module E: Retail Operations (3 min)
1. **Forecourt & Fuel Sales:** sales by grade per station come straight from the forecourt, with no Namos export. Point out the offline dispenser at ST-1052.
2. **Wet-stock Reconciliation:** ST-1052 Diesel is pre-selected and shows FAIL: 14 consecutive days of loss crossing the 1% + 130 gal line. Click **Open investigation** or **Isolate tank**. Click a PASS tank to compare.
3. **Non-Fuel:** C-store, lube and carwash per station. Order a low-stock SKU.
4. **Retail Integrations:** the 5 integrations, going from about 17 legacy links to 5 managed connectors.

## 7. Module F: Bank & Revenue (3 min)
1. **Shift Close:** 5 of 8 shifts closed automatically. Open ST-1047 (cash short AED 150) and click **Approve after recount**.
2. **Settlement Reconciliation:** three exceptions (fleet amount mismatch, acquirer over-charged MDR, unsettled aggregator) and an unidentified bank credit that the platform suggests linking to ST-1034.
3. **GL Sub-ledger & Posting:** show a balanced journal (revenue net of VAT, tender receivables, over/short). Click **Post 6 ready**. ST-1034 and ST-1083 stay blocked until their shifts are approved.
4. **Cash Cycle & Reporting:** days from sale to cash, legacy vs target. The reconciled day moves from T+3–5 to T+1.

## 8. Close (1 min)
- **Integration Hub:** connectors, event topics and the 11-application rationalisation table.
- **Architecture:** principles, phasing and NFRs. Phases 1 and 2 run on the same backbone. Phase 3 switches off EBS (OSA).
