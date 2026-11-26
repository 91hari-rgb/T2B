/**
 * Bank & Revenue Realisation engines (Module F)
 *
 *  1. Shift close: POS-expected vs declared amounts per tender.
 *  2. Settlement matching: POS/EFT batches vs acquirer, fleet-card,
 *     loyalty and aggregator settlement files (match key + amount),
 *     with merchant discount rate (MDR) fee validation.
 *  3. GL sub-ledger: balanced double-entry journals from a closed shift,
 *     using a configurable tender/product → account mapping.
 */

export type Tender = 'Cash' | 'Bank Card' | 'Fleet Card' | 'Loyalty' | 'Aggregator' | 'Wallet';

export interface ShiftTenderLine {
  tender: Tender;
  expected: number; // POS / back-office (Namos) total, AED incl. VAT
  declared: number; // counted cash, EFT batch total, partner report
}

export interface ShiftCloseLine extends ShiftTenderLine {
  variance: number;
  status: 'Balanced' | 'Short' | 'Over';
}

export interface ShiftCloseResult {
  lines: ShiftCloseLine[];
  expectedTotal: number;
  declaredTotal: number;
  variance: number;
  autoClose: boolean;
}

const r2 = (v: number) => Math.round(v * 100) / 100;

/** Cash tolerance is an absolute amount. Electronic tenders must balance to within 0.01. */
export function closeShift(lines: ShiftTenderLine[], cashTolerance = 10): ShiftCloseResult {
  const out = lines.map((l) => {
    const variance = r2(l.declared - l.expected);
    const tol = l.tender === 'Cash' ? cashTolerance : 0.01;
    const status: ShiftCloseLine['status'] = Math.abs(variance) <= tol ? 'Balanced' : variance < 0 ? 'Short' : 'Over';
    return { ...l, variance, status };
  });
  const expectedTotal = r2(out.reduce((s, l) => s + l.expected, 0));
  const declaredTotal = r2(out.reduce((s, l) => s + l.declared, 0));
  return { lines: out, expectedTotal, declaredTotal, variance: r2(declaredTotal - expectedTotal), autoClose: out.every((l) => l.status === 'Balanced') };
}

export interface PosBatch {
  ref: string; // batch / terminal-close reference
  stationId: string;
  tender: Tender;
  date: string;
  gross: number;
  mdrPct: number; // contracted fee %
}

export interface Settlement {
  ref: string;
  tender: Tender;
  valueDate: string;
  gross: number;
  fee: number;
  net: number; // credited to bank account
}

export interface MatchResult {
  ref: string;
  stationId: string;
  tender: Tender;
  gross: number;
  settledGross: number | null;
  expectedFee: number;
  actualFee: number | null;
  net: number | null;
  status: 'Matched' | 'Amount Mismatch' | 'Fee Variance' | 'Unsettled';
  difference: number;
}

/** Match POS batches to settlement lines by reference; validate gross and MDR fee. */
export function matchSettlements<S extends Settlement>(batches: PosBatch[], settlements: S[], amountTol = 0.01, feeTol = 1): { results: MatchResult[]; orphanSettlements: S[] } {
  const byRef = new Map(settlements.map((s) => [s.ref, s]));
  const used = new Set<string>();
  const results = batches.map((b): MatchResult => {
    const expectedFee = r2((b.gross * b.mdrPct) / 100);
    const s = byRef.get(b.ref);
    if (!s) return { ref: b.ref, stationId: b.stationId, tender: b.tender, gross: b.gross, settledGross: null, expectedFee, actualFee: null, net: null, status: 'Unsettled', difference: -b.gross };
    used.add(s.ref);
    const diff = r2(s.gross - b.gross);
    const status = Math.abs(diff) > amountTol ? 'Amount Mismatch' : Math.abs(s.fee - expectedFee) > feeTol ? 'Fee Variance' : 'Matched';
    return { ref: b.ref, stationId: b.stationId, tender: b.tender, gross: b.gross, settledGross: s.gross, expectedFee, actualFee: s.fee, net: s.net, status, difference: status === 'Fee Variance' ? r2(expectedFee - s.fee) : diff };
  });
  return { results, orphanSettlements: settlements.filter((s) => !used.has(s.ref)) };
}

export interface JournalLine {
  account: string;
  description: string;
  debit: number;
  credit: number;
  costCentre: string;
}

export interface Journal {
  lines: JournalLine[];
  totalDebit: number;
  totalCredit: number;
  balanced: boolean;
}

export interface SalesLine {
  key: string; // product code or non-fuel category
  grossInclVat: number;
}

export interface AccountMap {
  tender: Record<Tender, string>;
  revenue: Record<string, string>;
  vatOutput: string;
  cashOverShort: string;
}

/**
 * Build the shift sub-ledger journal:
 *   DR tender clearing/receivable accounts (declared amounts)
 *   CR revenue per product/category (net of VAT)
 *   CR VAT output
 *   DR/CR cash over/short for the balancing difference
 */
export function buildShiftJournal(stationId: string, sales: SalesLine[], close: ShiftCloseResult, map: AccountMap, vatPct = 5): Journal {
  const lines: JournalLine[] = [];
  for (const t of close.lines) {
    if (t.declared === 0) continue;
    lines.push({ account: map.tender[t.tender], description: `${t.tender} receipts`, debit: r2(t.declared), credit: 0, costCentre: stationId });
  }
  let gross = 0;
  let nets = 0;
  for (const s of sales) {
    const net = r2(s.grossInclVat / (1 + vatPct / 100));
    gross += s.grossInclVat;
    nets += net;
    lines.push({ account: map.revenue[s.key] ?? map.revenue.OTHER, description: `Sales ${s.key}`, debit: 0, credit: net, costCentre: stationId });
  }
  lines.push({ account: map.vatOutput, description: `Output VAT ${vatPct}%`, debit: 0, credit: r2(gross - nets), costCentre: stationId });
  const dr = lines.reduce((a, l) => a + l.debit, 0);
  const cr = lines.reduce((a, l) => a + l.credit, 0);
  const diff = r2(dr - cr);
  if (diff !== 0) {
    lines.push({ account: map.cashOverShort, description: diff < 0 ? 'Cash short' : 'Cash over', debit: diff < 0 ? -diff : 0, credit: diff > 0 ? diff : 0, costCentre: stationId });
  }
  const totalDebit = r2(lines.reduce((a, l) => a + l.debit, 0));
  const totalCredit = r2(lines.reduce((a, l) => a + l.credit, 0));
  return { lines, totalDebit, totalCredit, balanced: Math.abs(totalDebit - totalCredit) < 0.005 };
}
