/**
 * Phase 2 demo seed data — Downstream (Module E Retail Ops, Module F Bank & Revenue).
 * Reuses the station network from Phase 1 so the golden thread runs A → F.
 */
import { stations, stationTanks, rnd } from './seed';
import type { WetStockDay } from '../engines/retail';
import type { PosBatch, Settlement, ShiftTenderLine, AccountMap, Tender } from '../engines/cash';

export const BUSINESS_DATE = '2026-11-25';

// Illustrative retail pump prices, AED/L incl. VAT (demo values)
export const pumpPrice: Record<string, number> = { ULP98: 3.03, ULP95: 2.92, ULP91: 2.85, DSL: 2.98 };

// ---------- E1: Forecourt ----------
export interface Dispenser {
  stationId: string;
  id: string;
  grades: string[];
  status: 'Online' | 'Offline' | 'Calibration due';
  litresToday: number;
  lastCalibrationErrPct: number;
}

export const dispensers: Dispenser[] = stations.flatMap((s, si) =>
  Array.from({ length: 6 }, (_, i) => ({
    stationId: s.id,
    id: `${s.id.slice(3)}-D${i + 1}`,
    grades: i < 4 ? ['ULP95', 'ULP91', 'ULP98'] : ['DSL', 'ULP95'],
    status: (si === 3 && i === 5 ? 'Offline' : si === 6 && i === 2 ? 'Calibration due' : 'Online') as Dispenser['status'],
    litresToday: si === 3 && i === 5 ? 0 : Math.round(2400 + rnd() * 3200),
    lastCalibrationErrPct: Math.round((rnd() - 0.5) * 60) / 100,
  })),
);

export interface FuelSale {
  stationId: string;
  product: string;
  litres: number;
  amount: number;
  transactions: number;
}

export const fuelSales: FuelSale[] = stationTanks.map((t) => {
  const litres = t.dailySales[t.dailySales.length - 1];
  return { stationId: t.stationId, product: t.product, litres, amount: Math.round(litres * pumpPrice[t.product] * 100) / 100, transactions: Math.round(litres / (t.product === 'DSL' ? 62 : 34)) };
});

// Hourly forecourt litres (network) for the business date
export const hourlyLitres = Array.from({ length: 24 }, (_, h) => {
  const shape = [0.25, 0.18, 0.14, 0.12, 0.15, 0.35, 0.75, 1.15, 1.2, 0.95, 0.85, 0.88, 0.95, 0.9, 0.85, 0.92, 1.1, 1.3, 1.35, 1.15, 0.9, 0.7, 0.5, 0.35][h];
  return { hour: `${String(h).padStart(2, '0')}:00`, litres: Math.round(shape * 9800 * (0.92 + rnd() * 0.16)) };
});

/** 14 days of wet-stock history per station tank. ST-1052 DSL carries a slow-leak signature. */
export function wetStockHistory(stationId: string, product: string): WetStockDay[] {
  const t = stationTanks.find((x) => x.stationId === stationId && x.product === product)!;
  const leak = stationId === 'ST-1052' && product === 'DSL';
  const gain = stationId === 'ST-1066' && product === 'ULP91';
  let level = t.capacity * 0.55;
  const out: WetStockDay[] = [];
  for (let i = 0; i < 14; i++) {
    const date = new Date(Date.UTC(2026, 10, 12 + i)).toISOString().slice(0, 10);
    const sales = Math.round(t.dailySales[i % t.dailySales.length] * (0.94 + rnd() * 0.12));
    const deliveries = level - sales < t.capacity * 0.3 ? Math.floor((t.capacity * 0.6) / 5000) * 5000 : 0;
    const noise = Math.round((rnd() - 0.5) * sales * 0.004);
    const variance = leak ? -Math.round(sales * 0.016) + Math.round(noise / 4) : gain ? Math.round(sales * 0.004) + noise : noise;
    const closing = level + deliveries - sales + variance;
    out.push({ date, opening: Math.round(level), deliveries, meterSales: sales, closingAtg: Math.round(closing) });
    level = closing;
  }
  return out;
}

// ---------- E2: Non-fuel ----------
export interface NonFuelStation {
  stationId: string;
  cstoreSales: number;
  baskets: number;
  lubeJobs: number;
  lubeSales: number;
  carwashes: number;
  carwashSales: number;
  serviceSales: number; // ATM fees, tyre, EV charging etc.
}

export const nonFuel: NonFuelStation[] = stations.map((s, i) => {
  const baskets = Math.round([620, 480, 710, 390, 655, 330, 540, 285][i] * 0.4 * (0.9 + rnd() * 0.2));
  const lubeJobs = Math.round(6 + rnd() * 18);
  const carwashes = Math.round(25 + rnd() * 70);
  return {
    stationId: s.id,
    baskets,
    cstoreSales: Math.round(baskets * (21 + rnd() * 9)),
    lubeJobs,
    lubeSales: Math.round(lubeJobs * (165 + rnd() * 90)),
    carwashes,
    carwashSales: Math.round(carwashes * (35 + rnd() * 25)),
    serviceSales: Math.round(300 + rnd() * 900),
  };
});

export const cstoreCategories = [
  { category: 'Beverages', share: 0.31 },
  { category: 'Food-to-go & Coffee', share: 0.22 },
  { category: 'Tobacco', share: 0.18 },
  { category: 'Snacks & Confectionery', share: 0.14 },
  { category: 'Car care & Accessories', share: 0.08 },
  { category: 'Grocery & Household', share: 0.07 },
];

export interface Sku {
  sku: string;
  name: string;
  category: string;
  onHand: number;
  dailyVelocity: number;
  supplier: string;
}

export const skus: Sku[] = [
  { sku: '501223', name: 'Water 500ml ×1', category: 'Beverages', onHand: 140, dailyVelocity: 96, supplier: 'Al Ain Water' },
  { sku: '501871', name: 'Energy drink 250ml', category: 'Beverages', onHand: 38, dailyVelocity: 44, supplier: 'Red Can Dist.' },
  { sku: '610045', name: 'Karak tea (cup)', category: 'Food-to-go & Coffee', onHand: 400, dailyVelocity: 120, supplier: 'In-store' },
  { sku: '620310', name: 'Chicken wrap', category: 'Food-to-go & Coffee', onHand: 12, dailyVelocity: 26, supplier: 'Fresh Kitchen LLC' },
  { sku: '702118', name: 'Synthetic 5W-30 4L', category: 'Car care & Accessories', onHand: 22, dailyVelocity: 4, supplier: 'Lube Blending Plant' },
  { sku: '705540', name: 'Windscreen wash 2L', category: 'Car care & Accessories', onHand: 9, dailyVelocity: 6, supplier: 'AutoCare FZE' },
  { sku: '801190', name: 'Potato chips 150g', category: 'Snacks & Confectionery', onHand: 85, dailyVelocity: 31, supplier: 'Gulf Snacks' },
];

// ---------- Retail integrations (before vs after) ----------
export interface RetailIntegration {
  name: string;
  examples: string;
  legacyLinks: number;
  legacyPattern: string;
  target: string;
  events: string;
}

export const retailIntegrations: RetailIntegration[] = [
  { name: 'Oracle Fusion', examples: 'GL, AR, AP, Cash Management', legacyLinks: 4, legacyPattern: 'Navision → EBS OSA → Fusion nightly files + Namos CSV', target: 'Revenue sub-ledger → Fusion GL / Cash Mgmt via iPaaS', events: 'fin.journal.ready, fin.bank-statement.received' },
  { name: 'ATG (station wet-stock)', examples: 'Veeder-Root, Franklin, OPW consoles', legacyLinks: 3, legacyPattern: 'Vendor portal + Namos import + EBS dip upload', target: 'Station edge agent → MQTT → event stream', events: 'telemetry.station.tank-level, retail.delivery.received' },
  { name: 'Customer Loyalty', examples: 'Points earn/burn, coupons, partner programmes', legacyLinks: 3, legacyPattern: 'POS ↔ loyalty host direct; monthly liability file to EBS', target: 'Loyalty adapter; liability events to sub-ledger', events: 'loyalty.points.earned, loyalty.points.redeemed' },
  { name: 'Bank integrations', examples: 'Acquirers (cards, Apple/Google Pay), cash-in-transit, bank statements', legacyLinks: 4, legacyPattern: 'Per-bank SFTP files, manual Excel matching', target: 'Bank connector: MT940/camt.053, acquirer settlement files, CIT deposit API', events: 'bank.settlement.received, bank.statement.received' },
  { name: 'Third-party aggregators', examples: 'Fleet cards, mobility/delivery apps', legacyLinks: 3, legacyPattern: 'Partner portals, emailed statements', target: 'Aggregator connector (API/SFTP) with canonical settlement model', events: 'partner.transaction.posted, partner.settlement.received' },
];

// ---------- F: Shift close & settlement ----------
export interface StationShift {
  stationId: string;
  shift: string;
  cashier: string;
  tenders: ShiftTenderLine[];
  fuelGross: Record<string, number>;
  nonFuelGross: Record<string, number>;
}

const tenderMix: Record<Tender, number> = { Cash: 0.17, 'Bank Card': 0.52, 'Fleet Card': 0.14, Loyalty: 0.03, Aggregator: 0.05, Wallet: 0.09 };

export const shifts: StationShift[] = stations.map((s, i) => {
  const fuel = Object.fromEntries(fuelSales.filter((f) => f.stationId === s.id).map((f) => [f.product, Math.round(f.amount * 0.42 * 100) / 100]));
  const nf = nonFuel[i];
  const nonFuelGross = { CSTORE: Math.round(nf.cstoreSales * 0.45), LUBE: Math.round(nf.lubeSales * 0.5), CARWASH: Math.round(nf.carwashSales * 0.45) };
  const total = Object.values(fuel).reduce((a, b) => a + b, 0) + Object.values(nonFuelGross).reduce((a, b) => a + b, 0);
  const tenders = (Object.keys(tenderMix) as Tender[]).map((t) => {
    const expected = Math.round(total * tenderMix[t] * 100) / 100;
    let declared = expected;
    if (t === 'Cash' && s.id === 'ST-1047') declared = expected - 150;
    if (t === 'Cash' && s.id === 'ST-1095') declared = expected + 4.5;
    if (t === 'Cash' && s.id === 'ST-1083') declared = expected + 60;
    if (t === 'Bank Card' && s.id === 'ST-1034') declared = Math.round((expected - 212.4) * 100) / 100;
    return { tender: t, expected, declared };
  });
  // make expected total equal sales total exactly (absorb rounding into Bank Card)
  const diff = Math.round((total - tenders.reduce((a, t) => a + t.expected, 0)) * 100) / 100;
  tenders[1].expected = Math.round((tenders[1].expected + diff) * 100) / 100;
  if (s.id !== 'ST-1034') tenders[1].declared = tenders[1].expected;
  return { stationId: s.id, shift: 'B (06:00–14:00)', cashier: ['A. Rahman', 'P. Nair', 'S. Ali', 'K. Das', 'M. Yousef', 'R. Silva', 'T. Khan', 'L. Gomez'][i], tenders, fuelGross: fuel, nonFuelGross };
});

const mdr: Record<Tender, number> = { Cash: 0, 'Bank Card': 1.15, 'Fleet Card': 1.8, Loyalty: 0, Aggregator: 7.5, Wallet: 1.15 };
const settlementSource: Record<string, string> = { 'Bank Card': 'Acquirer A', 'Fleet Card': 'Fleet Card Co.', Aggregator: 'Mobility App', Wallet: 'Acquirer A' };

export const posBatches: PosBatch[] = [];
export const settlements: (Settlement & { source: string })[] = [];

stations.forEach((s, i) => {
  (['Bank Card', 'Fleet Card', 'Aggregator', 'Wallet'] as Tender[]).forEach((t) => {
    const ref = `${t === 'Bank Card' ? 'EFT' : t === 'Fleet Card' ? 'FLT' : t === 'Aggregator' ? 'AGG' : 'WLT'}-${s.id.slice(3)}-1125`;
    const gross = shifts[i].tenders.find((x) => x.tender === t)!.declared;
    posBatches.push({ ref, stationId: s.id, tender: t, date: BUSINESS_DATE, gross, mdrPct: mdr[t] });
    if (t === 'Aggregator' && s.id === 'ST-1078') return; // settlement not yet received
    let sg = gross;
    let fee = Math.round(gross * mdr[t]) / 100;
    if (t === 'Bank Card' && s.id === 'ST-1066') fee = Math.round(gross * 1.45) / 100; // acquirer charged wrong MDR
    if (t === 'Fleet Card' && s.id === 'ST-1021') sg = Math.round((gross - 96.5) * 100) / 100; // one fleet transaction declined post-auth
    settlements.push({ ref, tender: t, valueDate: '2026-11-26', gross: sg, fee, net: Math.round((sg - fee) * 100) / 100, source: settlementSource[t] });
  });
});
settlements.push({ ref: 'EFT-UNKNOWN-1125', tender: 'Bank Card', valueDate: '2026-11-26', gross: 184.0, fee: 2.12, net: 181.88, source: 'Acquirer A' });

export const accountMap: AccountMap = {
  tender: { Cash: '1110-CIT Clearing', 'Bank Card': '1121-Card Receivable', 'Fleet Card': '1122-Fleet Receivable', Loyalty: '2150-Loyalty Liability', Aggregator: '1123-Aggregator Receivable', Wallet: '1124-Wallet Receivable' },
  revenue: { ULP98: '4011-Fuel Sales ULP98', ULP95: '4012-Fuel Sales ULP95', ULP91: '4013-Fuel Sales ULP91', DSL: '4014-Fuel Sales Diesel', CSTORE: '4210-C-Store Sales', LUBE: '4220-Lube Bay Sales', CARWASH: '4230-Carwash Sales', OTHER: '4900-Other Retail Income' },
  vatOutput: '2210-VAT Output',
  cashOverShort: '6150-Cash Over/Short',
};

export const cashConversion = [
  { tender: 'Cash (CIT)', legacyDays: 3.0, targetDays: 1.0 },
  { tender: 'Bank Card', legacyDays: 2.5, targetDays: 1.0 },
  { tender: 'Wallet', legacyDays: 2.5, targetDays: 1.0 },
  { tender: 'Fleet Card', legacyDays: 18, targetDays: 7 },
  { tender: 'Aggregator', legacyDays: 21, targetDays: 7 },
  { tender: 'Loyalty (partner)', legacyDays: 35, targetDays: 15 },
];
