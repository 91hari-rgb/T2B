/**
 * Hydrocarbon volume correction (Module C)
 *
 * Implements the ASTM D1250 / API MPMS 11.1 Table 54B (generalised refined
 * products) volume correction factor to reference temperature 15°C:
 *
 *   α15 = K0/ρ15² + K1/ρ15          (thermal expansion coefficient)
 *   VCF = exp(−α15·ΔT·(1 + 0.8·α15·ΔT)),  ΔT = T_obs − 15
 *
 * Product-group constants by density band (kg/m³ at 15°C):
 *   Gasolines      653.0 – 770.5   K0 = 346.4228   K1 = 0.4388
 *   Transition     770.5 – 787.5   α = −0.00336312 + 2680.3206/ρ²
 *   Jet / Kerosene 787.5 – 838.5   K0 = 594.5418   K1 = 0
 *   Fuel oils      838.5 – 1075.0  K0 = 186.9696   K1 = 0.4862
 *
 * LPG (Table 54E) is approximated with a fixed coefficient for demo purposes.
 */

export type ProductGroup = 'GASOLINE' | 'TRANSITION' | 'JET' | 'FUEL_OIL' | 'LPG';

export function productGroup(density15: number, isLpg = false): ProductGroup {
  if (isLpg || density15 < 653) return 'LPG';
  if (density15 < 770.5) return 'GASOLINE';
  if (density15 < 787.5) return 'TRANSITION';
  if (density15 < 838.5) return 'JET';
  return 'FUEL_OIL';
}

export function alpha15(density15: number, isLpg = false): number {
  const g = productGroup(density15, isLpg);
  const d2 = density15 * density15;
  switch (g) {
    case 'GASOLINE':
      return 346.4228 / d2 + 0.4388 / density15;
    case 'TRANSITION':
      return -0.00336312 + 2680.3206 / d2;
    case 'JET':
      return 594.5418 / d2;
    case 'FUEL_OIL':
      return 186.9696 / d2 + 0.4862 / density15;
    case 'LPG':
      return 0.0026; // simplified approximation of Table 54E
  }
}

/** Volume correction factor (CTL) from observed temperature to 15°C. Rounded to 5dp per standard practice. */
export function vcf(density15: number, observedTempC: number, isLpg = false): number {
  const a = alpha15(density15, isLpg);
  const dt = observedTempC - 15;
  const v = Math.exp(-a * dt * (1 + 0.8 * a * dt));
  return Math.round(v * 100000) / 100000;
}

export interface TankGauge {
  grossObservedVolume: number; // GOV, litres (from ATG / strapping table)
  freeWater: number; // litres
  observedTempC: number;
  density15: number; // kg/m3
  isLpg?: boolean;
}

export interface CorrectedQuantity {
  gov: number;
  vcf: number;
  gsv: number; // gross standard volume @15°C (litres)
  massAirMt: number; // weight in air, metric tonnes
}

/** GOV → GSV (litres @15°C) → metric tonnes in air (WCF = density − 1.1). */
export function correctVolume(g: TankGauge): CorrectedQuantity {
  const gov = g.grossObservedVolume - g.freeWater;
  const f = vcf(g.density15, g.observedTempC, g.isLpg);
  const gsv = gov * f;
  const massAirMt = (gsv / 1000) * ((g.density15 - 1.1) / 1000);
  return { gov, vcf: f, gsv: Math.round(gsv), massAirMt: Math.round(massAirMt * 1000) / 1000 };
}

export interface ReconLine {
  opening: number; // GSV litres
  receipts: number;
  dispatches: number;
  transfersNet: number; // + in / − out
  closingPhysical: number; // GSV from ATG
}

export interface ReconResult {
  bookClosing: number;
  gainLoss: number; // physical − book (litres @15°C)
  gainLossPct: number; // vs throughput
  throughput: number;
  withinTolerance: boolean;
}

/** Operational gain/loss reconciliation. Tolerance is % of throughput (receipts + dispatches). */
export function reconcile(r: ReconLine, tolerancePct = 0.2): ReconResult {
  const bookClosing = r.opening + r.receipts - r.dispatches + r.transfersNet;
  const gainLoss = r.closingPhysical - bookClosing;
  const throughput = r.receipts + r.dispatches;
  const gainLossPct = throughput > 0 ? (gainLoss / throughput) * 100 : 0;
  return {
    bookClosing,
    gainLoss,
    gainLossPct: Math.round(gainLossPct * 1000) / 1000,
    throughput,
    withinTolerance: Math.abs(gainLossPct) <= tolerancePct,
  };
}
