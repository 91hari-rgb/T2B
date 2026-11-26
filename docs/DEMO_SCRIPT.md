# Demo Script (about 15 minutes)

**Storyline:** follow one 35,000 MT gasoline cargo from deal to truck rack, and show what happens at each hand-off that used to need EBS, Excel or a phone call.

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

## 6. Close (1 min)
- **Integration Hub:** connectors, event topics and the 11-application rationalisation table.
- **Architecture:** principles, phasing and NFRs. Phase 2 adds E (Retail) and F (Bank & Revenue) on the same backbone.
