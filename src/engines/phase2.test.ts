import { wetStockRecon, dispenserError, convertUom } from './retail';
import { closeShift, matchSettlements, buildShiftJournal, type AccountMap } from './cash';

describe('retail wet-stock reconciliation', () => {
  const day = (opening: number, sales: number, varL: number, deliveries = 0) => ({ date: 'd', opening, deliveries, meterSales: sales, closingAtg: opening + deliveries - sales + varL });
  it('passes random small variance', () => {
    const r = wetStockRecon([day(20000, 8000, 10), day(12010, 8000, -12, 20000), day(24000, 8000, 5)]);
    expect(r.cumVariance).toBe(3);
    expect(r.status).toBe('PASS');
  });
  it('fails when cumulative loss exceeds 1% of throughput + 130 gal', () => {
    const days = Array.from({ length: 10 }, () => day(30000, 8000, -200));
    const r = wetStockRecon(days);
    expect(r.threshold).toBe(Math.round(80000 * 0.01 + 130 * 3.785411784));
    expect(r.status).toBe('FAIL');
    expect(r.negativeStreak).toBe(10);
    expect(r.diagnosis).toMatch(/Systematic loss/);
  });
  it('checks dispenser calibration within ±0.5%', () => {
    expect(dispenserError(20.06, 20).ok).toBe(true);
    expect(dispenserError(19.85, 20).ok).toBe(false);
  });
  it('converts units at 15°C', () => {
    expect(convertUom(1, 'BBL', 'L', 800)).toBeCloseTo(158.987, 3);
    expect(convertUom(1, 'MT', 'L', 800)).toBeCloseTo(1250, 6);
    expect(convertUom(1000, 'L', 'USG', 800)).toBeCloseTo(264.172, 3);
  });
});

describe('cash & settlement', () => {
  const close = closeShift([
    { tender: 'Cash', expected: 1000, declared: 850 },
    { tender: 'Bank Card', expected: 3000, declared: 3000 },
    { tender: 'Fleet Card', expected: 500, declared: 500 },
  ]);
  it('flags cash short beyond tolerance', () => {
    expect(close.lines[0].status).toBe('Short');
    expect(close.variance).toBe(-150);
    expect(close.autoClose).toBe(false);
  });
  it('matches settlements and validates MDR fees', () => {
    const { results, orphanSettlements } = matchSettlements(
      [
        { ref: 'A', stationId: 'S', tender: 'Bank Card', date: 'd', gross: 1000, mdrPct: 1.2 },
        { ref: 'B', stationId: 'S', tender: 'Bank Card', date: 'd', gross: 2000, mdrPct: 1.2 },
        { ref: 'C', stationId: 'S', tender: 'Aggregator', date: 'd', gross: 500, mdrPct: 8 },
        { ref: 'D', stationId: 'S', tender: 'Bank Card', date: 'd', gross: 300, mdrPct: 1.2 },
      ],
      [
        { ref: 'A', tender: 'Bank Card', valueDate: 'd', gross: 1000, fee: 12, net: 988 },
        { ref: 'B', tender: 'Bank Card', valueDate: 'd', gross: 2000, fee: 30, net: 1970 },
        { ref: 'D', tender: 'Bank Card', valueDate: 'd', gross: 290, fee: 3.48, net: 286.52 },
        { ref: 'X', tender: 'Bank Card', valueDate: 'd', gross: 50, fee: 0.6, net: 49.4 },
      ],
    );
    expect(results.map((r) => r.status)).toEqual(['Matched', 'Fee Variance', 'Unsettled', 'Amount Mismatch']);
    expect(results[1].difference).toBe(-6);
    expect(orphanSettlements.map((s) => s.ref)).toEqual(['X']);
  });
  it('builds a balanced shift journal with cash short', () => {
    const map: AccountMap = {
      tender: { Cash: '1110', 'Bank Card': '1121', 'Fleet Card': '1122', Loyalty: '2150', Aggregator: '1123', Wallet: '1124' },
      revenue: { ULP95: '4010', OTHER: '4900' },
      vatOutput: '2210',
      cashOverShort: '6150',
    };
    const j = buildShiftJournal('S', [{ key: 'ULP95', grossInclVat: 4500 }], close, map);
    expect(j.balanced).toBe(true);
    expect(j.lines.find((l) => l.account === '6150')?.debit).toBe(150);
    expect(j.lines.find((l) => l.account === '2210')?.credit).toBe(214.29);
  });
});
