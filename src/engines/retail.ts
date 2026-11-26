/**
 * Retail wet-stock reconciliation (Module E1)
 *
 * Daily station tank reconciliation:
 *   Book closing = Opening (ATG) + Deliveries (BOL, @15°C) − Meter sales (pump totaliser)
 *   Variance     = ATG closing − Book closing
 *
 * Leak / loss detection uses the industry rule of thumb behind statistical
 * inventory reconciliation (SIR) and the US EPA monthly variance test:
 *   |cumulative variance| > 1% of throughput + 130 gal (≈ 492 L)  → FAIL
 * plus a trend test: N consecutive negative days indicates a systematic loss
 * (leak, meter under-registration, theft) rather than random noise.
 */

export interface WetStockDay {
  date: string;
  opening: number; // litres @15°C (ATG)
  deliveries: number; // litres @15°C (delivery BOL)
  meterSales: number; // litres (dispenser totalisers)
  closingAtg: number; // litres @15°C (ATG)
}

export interface WetStockRow extends WetStockDay {
  bookClosing: number;
  variance: number;
  variancePct: number; // of meter sales
  cumVariance: number;
  cumSales: number;
  cumVariancePct: number;
}

export interface WetStockResult {
  rows: WetStockRow[];
  threshold: number; // litres
  cumVariance: number;
  status: 'PASS' | 'WATCH' | 'FAIL';
  negativeStreak: number;
  diagnosis: string;
}

export const GAL_TO_L = 3.785411784;

export function wetStockRecon(days: WetStockDay[], streakAlert = 5): WetStockResult {
  let cumVariance = 0;
  let cumSales = 0;
  const rows = days.map((d) => {
    const bookClosing = d.opening + d.deliveries - d.meterSales;
    const variance = d.closingAtg - bookClosing;
    cumVariance += variance;
    cumSales += d.meterSales;
    return {
      ...d,
      bookClosing,
      variance,
      variancePct: d.meterSales ? Math.round((variance / d.meterSales) * 10000) / 100 : 0,
      cumVariance,
      cumSales,
      cumVariancePct: cumSales ? Math.round((cumVariance / cumSales) * 10000) / 100 : 0,
    };
  });
  const threshold = Math.round(cumSales * 0.01 + 130 * GAL_TO_L);
  let negativeStreak = 0;
  for (let i = rows.length - 1; i >= 0 && rows[i].variance < 0; i--) negativeStreak++;
  const breach = Math.abs(cumVariance) > threshold;
  const status: WetStockResult['status'] = breach ? 'FAIL' : negativeStreak >= streakAlert || Math.abs(cumVariance) > threshold * 0.6 ? 'WATCH' : 'PASS';
  const diagnosis =
    status === 'PASS'
      ? 'Random variance within tolerance'
      : cumVariance < 0 && negativeStreak >= streakAlert
        ? `Systematic loss: ${negativeStreak} consecutive negative days. Check for a leak, dispenser under-registration or theft`
        : cumVariance < 0
          ? 'Cumulative loss above threshold. Check delivery volumes and ATG calibration'
          : 'Cumulative gain. Check for dispenser over-registration or unrecorded delivery';
  return { rows, threshold, cumVariance, status, negativeStreak, diagnosis };
}

/** Dispenser calibration check: litres delivered into a 20 L proving can vs. displayed. Legal tolerance ±0.5%. */
export function dispenserError(displayed: number, proved: number): { errorPct: number; ok: boolean } {
  const errorPct = Math.round(((displayed - proved) / proved) * 10000) / 100;
  return { errorPct, ok: Math.abs(errorPct) <= 0.5 };
}

// ---------- Multi-LOB unit-of-measure conversions ----------
export const LITRES_PER_US_GAL = GAL_TO_L;
export const LITRES_PER_BBL = 158.987294928;

export type Uom = 'L' | 'm3' | 'BBL' | 'USG' | 'MT';

/** Convert between volume/mass units at standard conditions using density @15°C (kg/m³). */
export function convertUom(value: number, from: Uom, to: Uom, density15: number): number {
  const toLitres: Record<Uom, number> = { L: 1, m3: 1000, BBL: LITRES_PER_BBL, USG: LITRES_PER_US_GAL, MT: 1_000_000 / density15 };
  return (value * toLitres[from]) / toLitres[to];
}
