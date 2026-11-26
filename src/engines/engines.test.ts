import { evaluateFormula, selectWindow, IndexQuote } from './pricing';
import { vcf, correctVolume, reconcile, productGroup } from './vcf';
import { calculateLaytime } from './laytime';
import { replenishmentDecision, allocateCompartments, planRoute, forecastDailySales } from './replenishment';
import { transferLoss, capacityGaps } from './transfer';

const quotes: IndexQuote[] = [
  '2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06', '2026-11-09', '2026-11-10',
].map((date, i) => ({ date, value: 700 + i * 10 }));

describe('pricing engine', () => {
  it('selects 5 quotes around B/L date', () => {
    const w = selectWindow(quotes, '2026-11-05', 'BL_5');
    expect(w.map((q) => q.date)).toEqual(['2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06', '2026-11-09']);
  });
  it('selects prior week', () => {
    expect(selectWindow(quotes, '2026-11-10', 'PRIOR_WEEK')).toHaveLength(5);
  });
  it('builds a landed price from index + adders', () => {
    const p = evaluateFormula(
      {
        terms: [{ index: 'GO', weight: 1 }],
        window: 'BL_5',
        differential: 5,
        freight: 20,
        insurancePct: 0,
        otherAdders: 0,
        densityKgM3: 1000,
        fxRate: 3.6725,
        dutyPerLitre: 0,
        vatPct: 5,
      },
      { GO: quotes },
      '2026-11-05',
    );
    expect(p.blendedIndex).toBe(730); // avg 710..750
    expect(p.cif).toBe(755);
    expect(p.usdPerLitre).toBeCloseTo(0.755, 6); // density 1000 => 1000 L/MT
    expect(p.localPerLitreIncTax).toBeCloseTo(0.755 * 3.6725 * 1.05, 4);
  });
});

describe('ASTM 54B volume correction', () => {
  it('classifies product groups', () => {
    expect(productGroup(745)).toBe('GASOLINE');
    expect(productGroup(800)).toBe('JET');
    expect(productGroup(840)).toBe('FUEL_OIL');
  });
  it('matches published table values', () => {
    expect(vcf(745, 30)).toBeCloseTo(0.9817, 3); // gasoline
    expect(vcf(840, 35)).toBeCloseTo(0.983, 3); // diesel
    expect(vcf(800, 15)).toBe(1);
    expect(vcf(800, 5)).toBeGreaterThan(1); // colder => expands to 15°C
  });
  it('converts GOV to GSV and mass', () => {
    const q = correctVolume({ grossObservedVolume: 1_000_000, freeWater: 0, observedTempC: 15, density15: 835 });
    expect(q.gsv).toBe(1_000_000);
    expect(q.massAirMt).toBeCloseTo(833.9, 1);
  });
  it('reconciles gain/loss within tolerance', () => {
    const r = reconcile({ opening: 1000, receipts: 5000, dispatches: 4000, transfersNet: 0, closingPhysical: 1990 });
    expect(r.bookClosing).toBe(2000);
    expect(r.gainLoss).toBe(-10);
    expect(r.gainLossPct).toBe(-0.111);
    expect(r.withinTolerance).toBe(true);
    const bad = reconcile({ opening: 1000, receipts: 5000, dispatches: 4000, transfersNet: 0, closingPhysical: 1970 });
    expect(bad.withinTolerance).toBe(false);
  });
});

describe('laytime & demurrage', () => {
  it('charges demurrage beyond allowed laytime', () => {
    const r = calculateLaytime({
      norTendered: '2026-11-01T00:00:00Z',
      allFast: '2026-11-01T12:00:00Z',
      hosesOff: '2026-11-04T06:00:00Z',
      noticeHours: 6,
      allowedLaytimeHours: 36,
      demurrageRatePerDay: 24000,
      despatchPctOfDemurrage: 0,
      exclusions: [{ label: 'Shifting', hours: 6 }],
    });
    // starts at NOR+6 = 06:00 day1; end day4 06:00 => 72h gross, 66 used, 30 excess
    expect(r.grossHours).toBe(72);
    expect(r.usedHours).toBe(66);
    expect(r.demurrage).toBe(30000);
  });
});

describe('replenishment', () => {
  it('weights recent sales', () => {
    expect(forecastDailySales([0, 0, 30])).toBe(15);
  });
  it('triggers an order when projected stock is under safety stock', () => {
    const d = replenishmentDecision({
      stationId: 'S1', product: 'ULP95', capacity: 45000, currentVolume: 12000,
      dailySales: [8000, 8000, 8000], safetyStockDays: 1, leadTimeHours: 12,
    });
    expect(d.trigger).toBe(true);
    expect(d.orderQty % 5000).toBe(0);
    expect(d.orderQty).toBe(15000); // 2 days of 8,000 L/day, rounded down to 5,000 L steps
    const full = replenishmentDecision({ stationId: 'S1', product: 'ULP95', capacity: 45000, currentVolume: 12000, dailySales: [8000, 8000, 8000], safetyStockDays: 1, leadTimeHours: 12, targetDaysCover: 10 });
    expect(full.orderQty).toBe(35000); // capped by ullage at delivery
  });
  it('allocates compartments without mixing products', () => {
    const r = allocateCompartments([10000, 10000, 5000, 5000], [
      { stationId: 'A', product: 'ULP95', qty: 15000 },
      { stationId: 'B', product: 'DSL', qty: 10000 },
    ]);
    expect(r.unallocated).toHaveLength(0);
    expect(r.utilisationPct).toBe(83.3);
    r.assignments.filter((a) => a.product).forEach((a) => expect(a.qty).toBeLessThanOrEqual(a.capacity));
  });
  it('routes stops and returns to depot', () => {
    const r = planRoute({ id: 'D', x: 0, y: 0 }, [{ id: 'A', x: 3, y: 4 }, { id: 'B', x: 1, y: 0 }]);
    expect(r.sequence.map((p) => p.id)).toEqual(['D', 'B', 'A', 'D']);
  });
});

describe('transfer loss & capacity', () => {
  it('flags claimable marine losses', () => {
    const t = transferLoss({ blQty: 30000, shipFigureArrival: 29960, outturnQty: 29850 });
    expect(t.totalLoss).toBe(150);
    expect(t.claimable).toBe(true);
    expect(t.claimQtyMt).toBe(60);
  });
  it('recommends spot buys on shortfall', () => {
    const g = capacityGaps([{ month: 'Jan', demand: 100, contracted: 80, storageCapacity: 200 }]);
    expect(g[0].action).toBe('SPOT_BUY');
  });
});
