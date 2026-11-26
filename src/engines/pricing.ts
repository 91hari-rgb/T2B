/**
 * Formula Pricing Engine (Module A)
 *
 * Evaluates index-linked pricing formulas of the form:
 *   Price = avg(Benchmark quotes over pricing window) × weight + differential
 *           + freight + insurance + other adders  (USD/MT)
 *   → converted to USD/bbl and per-litre via product density
 *   → FX converted to local currency
 *   → plus duties/excise and VAT
 *
 * Supports common pricing windows used in physical oil trading:
 *   - BL_5:   5 quotes around Bill-of-Lading date (2 before, BL day, 2 after)
 *   - MONTH_AVG: calendar month average
 *   - PRIOR_WEEK: average of prior 5 published quotes
 */

export type PricingWindow = 'BL_5' | 'MONTH_AVG' | 'PRIOR_WEEK';

export interface IndexQuote {
  date: string; // ISO date
  value: number; // USD/MT
}

export interface FormulaTerm {
  index: string; // e.g. "Platts Gasoil 10ppm FOB AG"
  weight: number; // 0..1, multiple terms can blend (e.g. 60/40)
}

export interface PricingFormula {
  terms: FormulaTerm[];
  window: PricingWindow;
  differential: number; // USD/MT premium/discount
  freight: number; // USD/MT
  insurancePct: number; // % of CFR value
  otherAdders: number; // USD/MT (terminal fees, inspection, etc.)
  densityKgM3: number; // at 15°C
  fxRate: number; // local currency per USD
  dutyPerLitre: number; // local currency per litre
  vatPct: number; // e.g. 5
}

export interface PriceBreakdown {
  indexAverages: { index: string; average: number; quotesUsed: number; weight: number }[];
  blendedIndex: number;
  fob: number;
  cfr: number;
  insurance: number;
  cif: number; // USD/MT landed before taxes
  usdPerBbl: number;
  usdPerLitre: number;
  localPerLitreExTax: number;
  duty: number;
  vat: number;
  localPerLitreIncTax: number;
}

export const LITRES_PER_BBL = 158.987294928;

/** Select quotes for a pricing window around a reference date (e.g. B/L date). */
export function selectWindow(quotes: IndexQuote[], refDate: string, window: PricingWindow): IndexQuote[] {
  const sorted = [...quotes].sort((a, b) => a.date.localeCompare(b.date));
  if (window === 'MONTH_AVG') {
    const ym = refDate.slice(0, 7);
    return sorted.filter((q) => q.date.startsWith(ym));
  }
  if (window === 'PRIOR_WEEK') {
    return sorted.filter((q) => q.date < refDate).slice(-5);
  }
  // BL_5: 2 quotes before, the BL day (or nearest after), 2 after
  const idx = sorted.findIndex((q) => q.date >= refDate);
  if (idx === -1) return sorted.slice(-5);
  const start = Math.max(0, idx - 2);
  return sorted.slice(start, start + 5);
}

export function average(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((s, v) => s + v, 0) / values.length;
}

const round = (v: number, dp = 4) => Math.round(v * 10 ** dp) / 10 ** dp;

export function evaluateFormula(
  formula: PricingFormula,
  quotesByIndex: Record<string, IndexQuote[]>,
  refDate: string,
): PriceBreakdown {
  const totalWeight = formula.terms.reduce((s, t) => s + t.weight, 0) || 1;
  const indexAverages = formula.terms.map((t) => {
    const used = selectWindow(quotesByIndex[t.index] ?? [], refDate, formula.window);
    return { index: t.index, average: round(average(used.map((q) => q.value))), quotesUsed: used.length, weight: t.weight };
  });
  const blendedIndex = indexAverages.reduce((s, a) => s + a.average * (a.weight / totalWeight), 0);
  const fob = blendedIndex + formula.differential;
  const cfr = fob + formula.freight;
  const insurance = (cfr * formula.insurancePct) / 100;
  const cif = cfr + insurance + formula.otherAdders;

  // USD/MT -> USD/litre: 1 MT = 1000 / density(kg/L) litres
  const litresPerMt = 1_000_000 / formula.densityKgM3; // litres per tonne at 15°C
  const usdPerLitre = cif / litresPerMt;
  const usdPerBbl = usdPerLitre * LITRES_PER_BBL;
  const localPerLitreExTax = usdPerLitre * formula.fxRate;
  const duty = formula.dutyPerLitre;
  const vat = ((localPerLitreExTax + duty) * formula.vatPct) / 100;

  return {
    indexAverages,
    blendedIndex: round(blendedIndex),
    fob: round(fob),
    cfr: round(cfr),
    insurance: round(insurance),
    cif: round(cif),
    usdPerBbl: round(usdPerBbl),
    usdPerLitre: round(usdPerLitre, 6),
    localPerLitreExTax: round(localPerLitreExTax, 6),
    duty: round(duty, 6),
    vat: round(vat, 6),
    localPerLitreIncTax: round(localPerLitreExTax + duty + vat, 6),
  };
}
