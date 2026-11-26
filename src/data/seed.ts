/**
 * Demo seed data — a single, coherent "golden thread" of master and
 * transactional data across Modules A–D. In production this is served by
 * per-domain services over the canonical hydrocarbon data model.
 */
import type { IndexQuote } from '../engines/pricing';
import type { StationTank } from '../engines/replenishment';

// deterministic PRNG so the demo looks the same every run
let seed = 42;
export const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

export type LOB = 'Fuel' | 'LPG' | 'Aviation';

export interface Product {
  code: string;
  name: string;
  lob: LOB;
  density15: number;
  index: string;
  color: string;
}

export const products: Product[] = [
  { code: 'ULP95', name: 'Gasoline 95 (Special)', lob: 'Fuel', density15: 742, index: 'Platts Gasoline 95 FOB AG', color: '#2f7de1' },
  { code: 'ULP91', name: 'Gasoline 91 (E-Plus)', lob: 'Fuel', density15: 738, index: 'Platts Gasoline 92 FOB Singapore', color: '#5aa3f0' },
  { code: 'ULP98', name: 'Gasoline 98 (Super)', lob: 'Fuel', density15: 748, index: 'Platts Gasoline 95 FOB AG', color: '#1b4f9c' },
  { code: 'DSL', name: 'Diesel 10ppm EN590', lob: 'Fuel', density15: 836, index: 'Platts Gasoil 10ppm FOB AG', color: '#e0a106' },
  { code: 'JETA1', name: 'Jet A-1', lob: 'Aviation', density15: 798, index: 'Platts Jet Kero FOB AG', color: '#16a37f' },
  { code: 'LPG', name: 'LPG (Propane/Butane 40:60)', lob: 'LPG', density15: 540, index: 'Saudi Aramco CP Propane', color: '#c2410c' },
];

export const productByCode = Object.fromEntries(products.map((p) => [p.code, p])) as Record<string, Product>;

// ---------- Benchmark index quotes (USD/MT), business days Oct–Nov 2026 ----------
const baseIdx: Record<string, number> = {
  'Platts Gasoline 95 FOB AG': 742,
  'Platts Gasoline 92 FOB Singapore': 718,
  'Platts Gasoil 10ppm FOB AG': 688,
  'Platts Jet Kero FOB AG': 702,
  'Saudi Aramco CP Propane': 610,
  'Argus Far East Index Propane': 618,
};

function businessDays(from: string, to: string): string[] {
  const out: string[] = [];
  const d = new Date(from + 'T00:00:00Z');
  const end = new Date(to + 'T00:00:00Z');
  while (d <= end) {
    const wd = d.getUTCDay();
    if (wd !== 0 && wd !== 6) out.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}

export const quoteDates = businessDays('2026-10-01', '2026-11-25');
export const indexQuotes: Record<string, IndexQuote[]> = Object.fromEntries(
  Object.entries(baseIdx).map(([k, base]) => {
    let v = base;
    return [
      k,
      quoteDates.map((date) => {
        v = v + (rnd() - 0.48) * 9;
        return { date, value: Math.round(v * 100) / 100 };
      }),
    ];
  }),
);
export const indexNames = Object.keys(baseIdx);

// ---------- Module A: Contracts & Deals ----------
export type ContractType = 'Term Supply' | 'Spot' | 'Partner / Throughput' | 'Exchange';
export interface Contract {
  id: string;
  counterparty: string;
  type: ContractType;
  lob: LOB;
  product: string;
  direction: 'Buy' | 'Sell';
  start: string;
  end: string;
  annualQtyMt: number;
  liftedMt: number;
  formula: string;
  incoterm: string;
  status: 'Active' | 'Draft' | 'Pending Approval' | 'Expiring';
  creditLimitUsd: number;
  exposureUsd: number;
}

export const contracts: Contract[] = [
  { id: 'CT-2026-0012', counterparty: 'Gulf Refining Co.', type: 'Term Supply', lob: 'Fuel', product: 'ULP95', direction: 'Buy', start: '2026-01-01', end: '2026-12-31', annualQtyMt: 480000, liftedMt: 421300, formula: 'Avg Platts Gasoline 95 FOB AG (BL ±2) + $14.50/MT', incoterm: 'CFR Jebel Ali', status: 'Expiring', creditLimitUsd: 60_000_000, exposureUsd: 38_400_000 },
  { id: 'CT-2026-0015', counterparty: 'Ruwais Refinery Marketing', type: 'Term Supply', lob: 'Fuel', product: 'DSL', direction: 'Buy', start: '2026-01-01', end: '2027-12-31', annualQtyMt: 620000, liftedMt: 548900, formula: 'Avg Platts Gasoil 10ppm FOB AG (Month Avg) + $9.75/MT', incoterm: 'FOB Ruwais', status: 'Active', creditLimitUsd: 80_000_000, exposureUsd: 51_200_000 },
  { id: 'CT-2026-0021', counterparty: 'Arabian Aviation Supply', type: 'Term Supply', lob: 'Aviation', product: 'JETA1', direction: 'Buy', start: '2026-03-01', end: '2027-02-28', annualQtyMt: 260000, liftedMt: 189400, formula: 'Avg Platts Jet Kero FOB AG (BL ±2) + $18.00/MT', incoterm: 'CIF Fujairah', status: 'Active', creditLimitUsd: 35_000_000, exposureUsd: 21_900_000 },
  { id: 'CT-2026-0027', counterparty: 'Eastern Gas Trading', type: 'Term Supply', lob: 'LPG', product: 'LPG', direction: 'Buy', start: '2026-01-01', end: '2026-12-31', annualQtyMt: 140000, liftedMt: 126800, formula: 'Saudi CP Propane (Month) ×0.4 + CP Butane ×0.6 + $42/MT', incoterm: 'CFR Hamriyah', status: 'Expiring', creditLimitUsd: 20_000_000, exposureUsd: 9_100_000 },
  { id: 'CT-2026-0033', counterparty: 'Emirates Airline Fuel Desk', type: 'Term Supply', lob: 'Aviation', product: 'JETA1', direction: 'Sell', start: '2026-01-01', end: '2026-12-31', annualQtyMt: 210000, liftedMt: 192700, formula: 'Avg Platts Jet Kero FOB AG (Prior Week) + Into-plane fee', incoterm: 'Into-plane DXB', status: 'Active', creditLimitUsd: 50_000_000, exposureUsd: 17_600_000 },
  { id: 'CT-2026-0041', counterparty: 'Emdad', type: 'Partner / Throughput', lob: 'Fuel', product: 'DSL', direction: 'Sell', start: '2026-02-01', end: '2028-01-31', annualQtyMt: 90000, liftedMt: 71200, formula: 'Throughput fee AED 9.50/m³ + storage AED 3.10/m³/month', incoterm: 'Ex-Tank Jebel Ali', status: 'Active', creditLimitUsd: 6_000_000, exposureUsd: 1_400_000 },
  { id: 'SP-2026-0388', counterparty: 'Vitalis Energy SA', type: 'Spot', lob: 'Fuel', product: 'ULP95', direction: 'Buy', start: '2026-11-20', end: '2026-12-05', annualQtyMt: 35000, liftedMt: 0, formula: 'Avg Platts Gasoline 95 FOB AG (BL ±2) + $11.25/MT', incoterm: 'CFR Jebel Ali', status: 'Pending Approval', creditLimitUsd: 30_000_000, exposureUsd: 0 },
  { id: 'SP-2026-0391', counterparty: 'Meridian Petroleum DMCC', type: 'Spot', lob: 'Fuel', product: 'DSL', direction: 'Buy', start: '2026-12-01', end: '2026-12-10', annualQtyMt: 40000, liftedMt: 0, formula: 'Avg Platts Gasoil 10ppm FOB AG (BL ±2) + $7.80/MT', incoterm: 'FOB Fujairah', status: 'Draft', creditLimitUsd: 25_000_000, exposureUsd: 0 },
  { id: 'EX-2026-0007', counterparty: 'EmOil', type: 'Exchange', lob: 'Fuel', product: 'ULP91', direction: 'Buy', start: '2026-06-01', end: '2027-05-31', annualQtyMt: 60000, liftedMt: 29800, formula: 'Location swap Jebel Ali ↔ Fujairah, diff $3.20/MT', incoterm: 'Ex-Tank', status: 'Active', creditLimitUsd: 8_000_000, exposureUsd: 2_300_000 },
];

// ---------- Module A: Capacity planning (kMT/month, all LOBs) ----------
export const months = ['Dec-26', 'Jan-27', 'Feb-27', 'Mar-27', 'Apr-27', 'May-27'];
export const capacityPlan: Record<LOB, { month: string; demand: number; contracted: number; storageCapacity: number }[]> = {
  Fuel: months.map((m, i) => ({ month: m, demand: [182, 176, 168, 175, 181, 190][i], contracted: [171, 182, 166, 160, 179, 205][i], storageCapacity: 240 })),
  Aviation: months.map((m, i) => ({ month: m, demand: [24, 26, 23, 22, 21, 19][i], contracted: [22, 22, 22, 22, 22, 22][i], storageCapacity: 38 })),
  LPG: months.map((m, i) => ({ month: m, demand: [13, 14, 13, 11, 10, 9][i], contracted: [12, 12, 12, 12, 12, 12][i], storageCapacity: 18 })),
};

// ---------- Module A: Demurrage & additional cost claims ----------
export interface Voyage {
  id: string;
  vessel: string;
  contractId: string;
  port: string;
  product: string;
  norTendered: string;
  allFast: string;
  hosesOff: string;
  allowedLaytimeHours: number;
  demurrageRatePerDay: number;
  exclusions: { label: string; hours: number }[];
  claimStatus: 'Draft' | 'Submitted' | 'Under Review' | 'Agreed' | 'Disputed' | 'Time-barred risk';
  additionalCosts: { label: string; amount: number }[];
  daysToTimeBar: number;
}

export const voyages: Voyage[] = [
  { id: 'VY-26-1187', vessel: 'MT Gulf Pearl', contractId: 'CT-2026-0012', port: 'Jebel Ali', product: 'ULP95', norTendered: '2026-11-14T04:00:00Z', allFast: '2026-11-15T09:30:00Z', hosesOff: '2026-11-17T18:00:00Z', allowedLaytimeHours: 36, demurrageRatePerDay: 26500, exclusions: [{ label: 'Shifting anchorage → berth', hours: 3.5 }, { label: 'Shore tank change', hours: 2 }], claimStatus: 'Submitted', additionalCosts: [{ label: 'Port dues', amount: 18400 }, { label: 'Independent inspection', amount: 4200 }], daysToTimeBar: 74 },
  { id: 'VY-26-1192', vessel: 'MT Desert Falcon', contractId: 'CT-2026-0015', port: 'Ruwais', product: 'DSL', norTendered: '2026-11-18T22:00:00Z', allFast: '2026-11-19T06:00:00Z', hosesOff: '2026-11-20T13:00:00Z', allowedLaytimeHours: 36, demurrageRatePerDay: 31000, exclusions: [], claimStatus: 'Draft', additionalCosts: [{ label: 'Pilotage overtime', amount: 6100 }], daysToTimeBar: 86 },
  { id: 'VY-26-1163', vessel: 'MT Khor Star', contractId: 'CT-2026-0021', port: 'Fujairah', product: 'JETA1', norTendered: '2026-10-21T10:00:00Z', allFast: '2026-10-23T02:00:00Z', hosesOff: '2026-10-25T08:00:00Z', allowedLaytimeHours: 42, demurrageRatePerDay: 22000, exclusions: [{ label: 'Weather (wind > 30kn)', hours: 9 }], claimStatus: 'Disputed', additionalCosts: [{ label: 'Bunker deviation', amount: 27500 }], daysToTimeBar: 31 },
  { id: 'VY-26-1149', vessel: 'LPG Coral Breeze', contractId: 'CT-2026-0027', port: 'Hamriyah', product: 'LPG', norTendered: '2026-10-02T03:00:00Z', allFast: '2026-10-02T15:00:00Z', hosesOff: '2026-10-04T01:00:00Z', allowedLaytimeHours: 30, demurrageRatePerDay: 19500, exclusions: [], claimStatus: 'Time-barred risk', additionalCosts: [], daysToTimeBar: 9 },
  { id: 'VY-26-1201', vessel: 'MT Arabian Tide', contractId: 'SP-2026-0388', port: 'Jebel Ali', product: 'ULP95', norTendered: '2026-11-22T07:00:00Z', allFast: '2026-11-22T11:00:00Z', hosesOff: '2026-11-23T20:00:00Z', allowedLaytimeHours: 36, demurrageRatePerDay: 24800, exclusions: [], claimStatus: 'Agreed', additionalCosts: [], daysToTimeBar: 89 },
];

// ---------- Module B: Orders & multimodal shipments ----------
export type Mode = 'Marine' | 'Truck' | 'Pipeline';
export interface Shipment {
  id: string;
  mode: Mode;
  carrier: string; // vessel / haulier / pipeline
  contractId: string;
  product: string;
  origin: string;
  destination: string;
  qtyMt: number;
  eta: string;
  status: 'Nominated' | 'Loading' | 'In Transit' | 'Arrived' | 'Discharging' | 'Received';
  progress: number; // 0-100
  bol?: string;
  blQty?: number;
  shipArrival?: number;
  outturn?: number;
}

export const shipments: Shipment[] = [
  { id: 'SH-88412', mode: 'Marine', carrier: 'MT Gulf Pearl', contractId: 'CT-2026-0012', product: 'ULP95', origin: 'Sitra, BH', destination: 'Jebel Ali Terminal', qtyMt: 34800, eta: '2026-11-15', status: 'Received', progress: 100, bol: 'BL-SIT-55120', blQty: 34800, shipArrival: 34762, outturn: 34655 },
  { id: 'SH-88419', mode: 'Marine', carrier: 'MT Desert Falcon', contractId: 'CT-2026-0015', product: 'DSL', origin: 'Ruwais', destination: 'Jebel Ali Terminal', qtyMt: 39500, eta: '2026-11-20', status: 'Received', progress: 100, bol: 'BL-RUW-77310', blQty: 39500, shipArrival: 39470, outturn: 39431 },
  { id: 'SH-88433', mode: 'Marine', carrier: 'MT Arabian Tide', contractId: 'SP-2026-0388', product: 'ULP95', origin: 'Sohar, OM', destination: 'Jebel Ali Terminal', qtyMt: 35000, eta: '2026-11-22', status: 'Discharging', progress: 82, bol: 'BL-SOH-10982', blQty: 35000, shipArrival: 34971 },
  { id: 'SH-88440', mode: 'Marine', carrier: 'MT Khor Star II', contractId: 'CT-2026-0021', product: 'JETA1', origin: 'Yanbu, SA', destination: 'Fujairah Terminal', qtyMt: 28000, eta: '2026-11-29', status: 'In Transit', progress: 58, bol: 'BL-YNB-44018', blQty: 28000 },
  { id: 'SH-88447', mode: 'Marine', carrier: 'LPG Coral Breeze', contractId: 'CT-2026-0027', product: 'LPG', origin: 'Ras Tanura, SA', destination: 'Hamriyah LPG Terminal', qtyMt: 11800, eta: '2026-12-01', status: 'Loading', progress: 15 },
  { id: 'SH-88451', mode: 'Marine', carrier: 'MT Sea Majesty', contractId: 'CT-2026-0015', product: 'DSL', origin: 'Ruwais', destination: 'Fujairah Terminal', qtyMt: 40000, eta: '2026-12-04', status: 'Nominated', progress: 0 },
  { id: 'PL-20931', mode: 'Pipeline', carrier: 'JA → DXB Airport Jet Line (PLT-2)', contractId: 'CT-2026-0033', product: 'JETA1', origin: 'Jebel Ali Terminal', destination: 'DXB Hydrant Farm', qtyMt: 6400, eta: '2026-11-26', status: 'In Transit', progress: 64, bol: 'PT-DXB-7781', blQty: 6400 },
  { id: 'PL-20934', mode: 'Pipeline', carrier: 'Fujairah ↔ Jebel Ali Product Line (PLT-1)', contractId: 'EX-2026-0007', product: 'ULP91', origin: 'Fujairah Terminal', destination: 'Jebel Ali Terminal', qtyMt: 9200, eta: '2026-11-27', status: 'In Transit', progress: 41, bol: 'PT-FJR-1204', blQty: 9200 },
  { id: 'TR-55102', mode: 'Truck', carrier: 'Bulk Haulage LLC (12 trips)', contractId: 'CT-2026-0041', product: 'DSL', origin: 'Jebel Ali Terminal', destination: 'Emdad Industrial Customers', qtyMt: 380, eta: '2026-11-26', status: 'In Transit', progress: 70 },
  { id: 'TR-55109', mode: 'Truck', carrier: 'Own Fleet (LPG Bullets ×4)', contractId: 'CT-2026-0027', product: 'LPG', origin: 'Hamriyah LPG Terminal', destination: 'LPG Bottling Plant', qtyMt: 76, eta: '2026-11-26', status: 'Loading', progress: 20 },
];

export interface MonthlyOrderLine {
  product: string;
  channel: 'B2B' | 'B2C (Retail)' | 'Aviation' | 'Inter-terminal';
  planMt: number;
  actualMt: number;
}

export const monthlyOrders: MonthlyOrderLine[] = [
  { product: 'ULP95', channel: 'B2C (Retail)', planMt: 58000, actualMt: 51200 },
  { product: 'ULP91', channel: 'B2C (Retail)', planMt: 41000, actualMt: 37900 },
  { product: 'ULP98', channel: 'B2C (Retail)', planMt: 9000, actualMt: 8100 },
  { product: 'DSL', channel: 'B2C (Retail)', planMt: 33000, actualMt: 30400 },
  { product: 'DSL', channel: 'B2B', planMt: 46000, actualMt: 44100 },
  { product: 'JETA1', channel: 'Aviation', planMt: 23500, actualMt: 20800 },
  { product: 'LPG', channel: 'B2B', planMt: 12800, actualMt: 11300 },
  { product: 'ULP91', channel: 'Inter-terminal', planMt: 9200, actualMt: 9200 },
];

// ---------- Module C: Terminals, tanks, movements, leases ----------
export interface Tank {
  id: string;
  terminal: string;
  product: string;
  capacityL: number; // safe fill
  govL: number;
  tempC: number;
  waterL: number;
  owner: 'Own' | 'Emdad' | 'EmOil';
  status: 'Receiving' | 'Dispatching' | 'Idle' | 'Settling' | 'Maintenance';
  flowLph: number; // + receiving / − dispatching
}

export const terminals = ['Jebel Ali Terminal', 'Fujairah Terminal', 'Hamriyah LPG Terminal'];

export const tanks: Tank[] = [
  { id: 'JA-T101', terminal: 'Jebel Ali Terminal', product: 'ULP95', capacityL: 32_000_000, govL: 24_850_000, tempC: 33.4, waterL: 1200, owner: 'Own', status: 'Receiving', flowLph: 1_650_000 },
  { id: 'JA-T102', terminal: 'Jebel Ali Terminal', product: 'ULP95', capacityL: 32_000_000, govL: 11_200_000, tempC: 32.1, waterL: 800, owner: 'Own', status: 'Dispatching', flowLph: -420_000 },
  { id: 'JA-T103', terminal: 'Jebel Ali Terminal', product: 'ULP91', capacityL: 28_000_000, govL: 17_400_000, tempC: 31.8, waterL: 600, owner: 'Own', status: 'Dispatching', flowLph: -310_000 },
  { id: 'JA-T104', terminal: 'Jebel Ali Terminal', product: 'ULP98', capacityL: 12_000_000, govL: 4_150_000, tempC: 31.2, waterL: 300, owner: 'Own', status: 'Dispatching', flowLph: -95_000 },
  { id: 'JA-T201', terminal: 'Jebel Ali Terminal', product: 'DSL', capacityL: 40_000_000, govL: 33_900_000, tempC: 34.0, waterL: 2100, owner: 'Own', status: 'Settling', flowLph: 0 },
  { id: 'JA-T202', terminal: 'Jebel Ali Terminal', product: 'DSL', capacityL: 40_000_000, govL: 18_700_000, tempC: 33.6, waterL: 1500, owner: 'Emdad', status: 'Dispatching', flowLph: -380_000 },
  { id: 'JA-T301', terminal: 'Jebel Ali Terminal', product: 'JETA1', capacityL: 26_000_000, govL: 15_300_000, tempC: 30.9, waterL: 0, owner: 'Own', status: 'Dispatching', flowLph: -510_000 },
  { id: 'FJ-T11', terminal: 'Fujairah Terminal', product: 'ULP91', capacityL: 45_000_000, govL: 21_500_000, tempC: 32.8, waterL: 900, owner: 'EmOil', status: 'Dispatching', flowLph: -560_000 },
  { id: 'FJ-T12', terminal: 'Fujairah Terminal', product: 'DSL', capacityL: 50_000_000, govL: 22_800_000, tempC: 33.1, waterL: 1800, owner: 'Own', status: 'Idle', flowLph: 0 },
  { id: 'FJ-T21', terminal: 'Fujairah Terminal', product: 'JETA1', capacityL: 38_000_000, govL: 9_600_000, tempC: 31.4, waterL: 0, owner: 'Own', status: 'Idle', flowLph: 0 },
  { id: 'FJ-T22', terminal: 'Fujairah Terminal', product: 'DSL', capacityL: 50_000_000, govL: 0, tempC: 30.0, waterL: 0, owner: 'Own', status: 'Maintenance', flowLph: 0 },
  { id: 'HM-S01', terminal: 'Hamriyah LPG Terminal', product: 'LPG', capacityL: 8_500_000, govL: 3_900_000, tempC: 29.5, waterL: 0, owner: 'Own', status: 'Dispatching', flowLph: -40_000 },
  { id: 'HM-S02', terminal: 'Hamriyah LPG Terminal', product: 'LPG', capacityL: 8_500_000, govL: 6_300_000, tempC: 29.1, waterL: 0, owner: 'Own', status: 'Idle', flowLph: 0 },
];

export interface ReconSeed {
  tankId: string;
  opening: number;
  receipts: number;
  dispatches: number;
  transfersNet: number;
  physicalDelta: number; // demo: physical − book, litres
}

export const reconSeeds: ReconSeed[] = [
  { tankId: 'JA-T101', opening: 15_420_000, receipts: 8_900_000, dispatches: 0, transfersNet: 0, physicalDelta: -6_100 },
  { tankId: 'JA-T102', opening: 13_800_000, receipts: 0, dispatches: 2_930_000, transfersNet: 0, physicalDelta: -3_900 },
  { tankId: 'JA-T103', opening: 17_250_000, receipts: 0, dispatches: 2_160_000, transfersNet: 2_020_000, physicalDelta: 2_100 },
  { tankId: 'JA-T104', opening: 4_780_000, receipts: 0, dispatches: 760_000, transfersNet: 0, physicalDelta: -2_900 },
  { tankId: 'JA-T201', opening: 33_120_000, receipts: 0, dispatches: 0, transfersNet: 0, physicalDelta: 900 },
  { tankId: 'JA-T202', opening: 21_200_000, receipts: 0, dispatches: 2_870_000, transfersNet: 0, physicalDelta: -14_800 },
  { tankId: 'JA-T301', opening: 18_600_000, receipts: 0, dispatches: 3_520_000, transfersNet: 0, physicalDelta: -2_400 },
  { tankId: 'FJ-T11', opening: 26_900_000, receipts: 0, dispatches: 3_310_000, transfersNet: -2_020_000, physicalDelta: -4_000 },
  { tankId: 'FJ-T12', opening: 22_400_000, receipts: 0, dispatches: 0, transfersNet: 0, physicalDelta: 300 },
  { tankId: 'FJ-T21', opening: 9_420_000, receipts: 0, dispatches: 0, transfersNet: 0, physicalDelta: -200 },
  { tankId: 'HM-S01', opening: 4_120_000, receipts: 0, dispatches: 280_000, transfersNet: 0, physicalDelta: -900 },
  { tankId: 'HM-S02', opening: 6_150_000, receipts: 0, dispatches: 0, transfersNet: 0, physicalDelta: 100 },
];

export interface Movement {
  id: string;
  time: string;
  type: 'Receipt' | 'Dispatch' | 'Inter-tank Transfer' | 'Inter-terminal Transfer' | 'Lease Delivery';
  from: string;
  to: string;
  product: string;
  qtyL: number;
  ref: string;
  status: 'Planned' | 'In Progress' | 'Completed' | 'Pending Approval';
}

export const movements: Movement[] = [
  { id: 'MV-30112', time: '2026-11-26 06:00', type: 'Receipt', from: 'MT Arabian Tide', to: 'JA-T101', product: 'ULP95', qtyL: 47_100_000, ref: 'SH-88433', status: 'In Progress' },
  { id: 'MV-30113', time: '2026-11-26 07:30', type: 'Dispatch', from: 'JA-T301', to: 'PLT-2 → DXB Hydrant', product: 'JETA1', qtyL: 8_020_000, ref: 'PL-20931', status: 'In Progress' },
  { id: 'MV-30115', time: '2026-11-26 08:00', type: 'Inter-terminal Transfer', from: 'FJ-T11', to: 'JA-T103', product: 'ULP91', qtyL: 12_460_000, ref: 'PL-20934', status: 'In Progress' },
  { id: 'MV-30117', time: '2026-11-26 09:15', type: 'Lease Delivery', from: 'JA-T202', to: 'Emdad (truck rack)', product: 'DSL', qtyL: 455_000, ref: 'CT-2026-0041', status: 'In Progress' },
  { id: 'MV-30120', time: '2026-11-26 14:00', type: 'Inter-tank Transfer', from: 'JA-T201', to: 'JA-T202', product: 'DSL', qtyL: 3_000_000, ref: 'TP-1182', status: 'Pending Approval' },
  { id: 'MV-30121', time: '2026-11-27 02:00', type: 'Receipt', from: 'MT Khor Star II', to: 'FJ-T21', product: 'JETA1', qtyL: 35_090_000, ref: 'SH-88440', status: 'Planned' },
  { id: 'MV-30098', time: '2026-11-25 18:40', type: 'Receipt', from: 'MT Desert Falcon', to: 'JA-T201', product: 'DSL', qtyL: 47_170_000, ref: 'SH-88419', status: 'Completed' },
];

export interface Lease {
  id: string;
  lessee: string;
  terminal: string;
  tanks: string[];
  product: string;
  type: 'Dedicated Storage' | 'Throughput' | 'Common Stream';
  contractedM3: number;
  occupiedM3: number;
  storageRateAedPerM3Month: number;
  throughputRateAedPerM3: number;
  monthThroughputM3: number;
  minThroughputM3: number;
  expiry: string;
}

export const leases: Lease[] = [
  { id: 'LS-0007', lessee: 'Emdad', terminal: 'Jebel Ali Terminal', tanks: ['JA-T202'], product: 'DSL', type: 'Dedicated Storage', contractedM3: 40_000, occupiedM3: 18_700, storageRateAedPerM3Month: 3.1, throughputRateAedPerM3: 9.5, monthThroughputM3: 38_400, minThroughputM3: 30_000, expiry: '2028-01-31' },
  { id: 'LS-0009', lessee: 'EmOil', terminal: 'Fujairah Terminal', tanks: ['FJ-T11'], product: 'ULP91', type: 'Throughput', contractedM3: 45_000, occupiedM3: 21_500, storageRateAedPerM3Month: 2.85, throughputRateAedPerM3: 8.75, monthThroughputM3: 22_100, minThroughputM3: 25_000, expiry: '2027-05-31' },
  { id: 'LS-0011', lessee: 'EmOil', terminal: 'Jebel Ali Terminal', tanks: ['Common Jet Stream'], product: 'JETA1', type: 'Common Stream', contractedM3: 8_000, occupiedM3: 5_200, storageRateAedPerM3Month: 3.4, throughputRateAedPerM3: 10.2, monthThroughputM3: 9_800, minThroughputM3: 6_000, expiry: '2027-12-31' },
];

// ---------- Module D: Retail stations, trucks, bays ----------
export interface Station {
  id: string;
  name: string;
  x: number;
  y: number;
}

export const depot = { id: 'JA-RACK', x: 0, y: 0 };

export const stations: Station[] = [
  { id: 'ST-1021', name: 'Sheikh Zayed Rd — Interchange 4', x: 18, y: 14 },
  { id: 'ST-1034', name: 'Al Barsha South', x: 10, y: 7 },
  { id: 'ST-1047', name: 'Dubai Marina Walk', x: 6, y: 3 },
  { id: 'ST-1052', name: 'Al Quoz Industrial 3', x: 14, y: 9 },
  { id: 'ST-1066', name: 'Jumeirah Beach Rd', x: 21, y: 12 },
  { id: 'ST-1078', name: 'Dubai Investments Park', x: 4, y: 12 },
  { id: 'ST-1083', name: 'Al Khail Gate', x: 17, y: 5 },
  { id: 'ST-1095', name: 'Emirates Hills', x: 9, y: 11 },
];

function sales(base: number): number[] {
  return Array.from({ length: 7 }, () => Math.round(base * (0.85 + rnd() * 0.3)));
}

export const stationTanks: StationTank[] = stations.flatMap((s, i) => [
  { stationId: s.id, product: 'ULP95', capacity: 45_000, currentVolume: [9_800, 21_500, 31_000, 8_200, 26_800, 14_300, 4_200, 33_400][i], dailySales: sales([11_000, 8_500, 6_800, 9_200, 10_400, 7_100, 9_900, 5_600][i]), safetyStockDays: 1, leadTimeHours: 10 },
  { stationId: s.id, product: 'ULP91', capacity: 36_000, currentVolume: [14_200, 7_400, 19_900, 11_600, 9_100, 22_000, 17_800, 12_900][i], dailySales: sales([7_400, 6_900, 4_100, 8_800, 6_600, 5_300, 7_700, 3_900][i]), safetyStockDays: 1, leadTimeHours: 10 },
  { stationId: s.id, product: 'DSL', capacity: 27_000, currentVolume: [6_300, 15_900, 12_100, 4_400, 18_800, 5_200, 13_400, 16_000][i], dailySales: sales([5_200, 3_400, 1_900, 7_900, 2_800, 6_600, 3_700, 1_600][i]), safetyStockDays: 1, leadTimeHours: 10 },
]);

export interface Truck {
  id: string;
  plate: string;
  compartments: number[];
  status: 'Available' | 'Loading' | 'On Trip' | 'Maintenance';
  driver: string;
}

export const trucks: Truck[] = [
  { id: 'TK-07', plate: 'DXB K 47120', compartments: [10_000, 10_000, 7_000, 7_000, 5_000, 5_000], status: 'Available', driver: 'R. Menon' },
  { id: 'TK-12', plate: 'DXB K 47155', compartments: [10_000, 10_000, 7_000, 7_000, 5_000, 5_000], status: 'Available', driver: 'A. Haddad' },
  { id: 'TK-15', plate: 'DXB K 47189', compartments: [12_000, 12_000, 8_000, 4_000], status: 'Loading', driver: 'S. Qureshi' },
  { id: 'TK-21', plate: 'DXB K 47203', compartments: [9_000, 9_000, 9_000, 9_000], status: 'Available', driver: 'M. Al Ketbi' },
  { id: 'TK-24', plate: 'DXB K 47231', compartments: [10_000, 10_000, 7_000, 7_000, 5_000, 5_000], status: 'On Trip', driver: 'J. Fernandes' },
  { id: 'TK-30', plate: 'DXB K 47298', compartments: [12_000, 12_000, 8_000, 4_000], status: 'Maintenance', driver: '—' },
];

export interface BaySlot {
  bay: string;
  truck: string;
  start: number; // hour of day, fractional
  duration: number;
  products: string[];
  state: 'Done' | 'Loading' | 'Queued' | 'Planned';
}

export const bays = ['Bay 1 (Gasoline)', 'Bay 2 (Gasoline)', 'Bay 3 (Multi)', 'Bay 4 (Diesel)', 'Bay 5 (Jet — Bridger)', 'Bay 6 (Multi)'];

export const baySlots: BaySlot[] = [
  { bay: 'Bay 1 (Gasoline)', truck: 'TK-24', start: 5.0, duration: 0.6, products: ['ULP95', 'ULP91'], state: 'Done' },
  { bay: 'Bay 1 (Gasoline)', truck: 'TK-15', start: 9.4, duration: 0.65, products: ['ULP95'], state: 'Loading' },
  { bay: 'Bay 1 (Gasoline)', truck: 'TK-41', start: 12.0, duration: 0.6, products: ['ULP91'], state: 'Planned' },
  { bay: 'Bay 2 (Gasoline)', truck: 'TK-33', start: 6.2, duration: 0.6, products: ['ULP95', 'ULP98'], state: 'Done' },
  { bay: 'Bay 2 (Gasoline)', truck: 'TK-09', start: 10.2, duration: 0.6, products: ['ULP95', 'ULP91'], state: 'Queued' },
  { bay: 'Bay 3 (Multi)', truck: 'TK-18', start: 7.0, duration: 0.75, products: ['ULP95', 'DSL'], state: 'Done' },
  { bay: 'Bay 3 (Multi)', truck: 'TK-12', start: 10.6, duration: 0.75, products: ['ULP91', 'DSL'], state: 'Planned' },
  { bay: 'Bay 3 (Multi)', truck: 'TK-44', start: 13.5, duration: 0.75, products: ['ULP95', 'DSL'], state: 'Planned' },
  { bay: 'Bay 4 (Diesel)', truck: 'B-HAUL-3', start: 8.1, duration: 0.5, products: ['DSL'], state: 'Done' },
  { bay: 'Bay 4 (Diesel)', truck: 'TK-21', start: 11.0, duration: 0.5, products: ['DSL'], state: 'Planned' },
  { bay: 'Bay 5 (Jet — Bridger)', truck: 'JB-02', start: 6.0, duration: 0.8, products: ['JETA1'], state: 'Done' },
  { bay: 'Bay 5 (Jet — Bridger)', truck: 'JB-05', start: 9.2, duration: 0.8, products: ['JETA1'], state: 'Loading' },
  { bay: 'Bay 6 (Multi)', truck: 'TK-27', start: 8.6, duration: 0.7, products: ['ULP95', 'ULP91', 'DSL'], state: 'Done' },
  { bay: 'Bay 6 (Multi)', truck: 'TK-36', start: 14.4, duration: 0.7, products: ['ULP98', 'DSL'], state: 'Planned' },
];

// ---------- Integration landscape ----------
export interface IntegrationEndpoint {
  id: string;
  name: string;
  kind: 'ERP' | 'OT / Telemetry' | 'Terminal Automation' | 'Market Data' | 'Logistics' | 'Retail Partner' | 'Legacy (sunset)';
  pattern: string;
  direction: 'Inbound' | 'Outbound' | 'Bi-directional';
  modules: string[];
  status: 'Healthy' | 'Degraded' | 'Sunset in progress';
  msgsToday: number;
  latencyMs: number;
}

export const integrations: IntegrationEndpoint[] = [
  { id: 'fusion-gl', name: 'Oracle Fusion — GL / Subledger', kind: 'ERP', pattern: 'REST + FBDI batch via iPaaS', direction: 'Outbound', modules: ['A', 'B', 'C', 'D'], status: 'Healthy', msgsToday: 4_812, latencyMs: 420 },
  { id: 'fusion-p2p', name: 'Oracle Fusion — Procurement / AP', kind: 'ERP', pattern: 'REST (Purchase Orders, Receipts)', direction: 'Bi-directional', modules: ['A', 'B'], status: 'Healthy', msgsToday: 612, latencyMs: 380 },
  { id: 'fusion-o2c', name: 'Oracle Fusion — Order-to-Cash / AR', kind: 'ERP', pattern: 'REST (Invoices, Credit)', direction: 'Bi-directional', modules: ['A', 'D'], status: 'Healthy', msgsToday: 1_904, latencyMs: 450 },
  { id: 'atg', name: 'ATG — Terminal & Station Tank Gauging', kind: 'OT / Telemetry', pattern: 'OPC-UA / MQTT → Edge Gateway → Event Stream', direction: 'Inbound', modules: ['C', 'D'], status: 'Healthy', msgsToday: 1_288_430, latencyMs: 900 },
  { id: 'fuelfacs', name: 'TechnipFMC FuelFacs (TAS)', kind: 'Terminal Automation', pattern: 'Bi-directional adapter (load orders ↔ BOL / meter tickets)', direction: 'Bi-directional', modules: ['D'], status: 'Healthy', msgsToday: 2_316, latencyMs: 640 },
  { id: 'gantry', name: 'Gantry Automation — Load Racks / Bay PLCs', kind: 'Terminal Automation', pattern: 'Modbus/OPC-UA via TAS', direction: 'Bi-directional', modules: ['D'], status: 'Degraded', msgsToday: 18_552, latencyMs: 2_150 },
  { id: 'platts', name: 'S&P Global Platts / Argus', kind: 'Market Data', pattern: 'Market data API (daily assessments)', direction: 'Inbound', modules: ['A'], status: 'Healthy', msgsToday: 146, latencyMs: 300 },
  { id: 'ais', name: 'Vessel AIS & Port Community System', kind: 'Logistics', pattern: 'Streaming API', direction: 'Inbound', modules: ['A', 'B'], status: 'Healthy', msgsToday: 9_420, latencyMs: 1_200 },
  { id: 'telematics', name: 'Fleet Telematics (GPS / e-seals)', kind: 'Logistics', pattern: 'MQTT', direction: 'Inbound', modules: ['B', 'D'], status: 'Healthy', msgsToday: 212_880, latencyMs: 700 },
  { id: 'loyalty', name: 'Customer Loyalty Platform', kind: 'Retail Partner', pattern: 'REST adapter (earn/burn, liability events)', direction: 'Bi-directional', modules: ['E', 'F'], status: 'Healthy', msgsToday: 38_204, latencyMs: 260 },
  { id: 'banks', name: 'Banks & Acquirers (cards, wallets, CIT)', kind: 'Retail Partner', pattern: 'Settlement files + camt.053 / MT940 via bank connector', direction: 'Inbound', modules: ['F'], status: 'Healthy', msgsToday: 1_140, latencyMs: 900 },
  { id: 'aggregators', name: 'Aggregators (fleet cards, mobility apps)', kind: 'Retail Partner', pattern: 'Partner API / SFTP → canonical settlement', direction: 'Bi-directional', modules: ['E', 'F'], status: 'Degraded', msgsToday: 6_870, latencyMs: 1_900 },
  { id: 'forecourt', name: 'Station edge agent (FCC, POS, ATG)', kind: 'OT / Telemetry', pattern: 'MQTT store-and-forward (72h buffer)', direction: 'Bi-directional', modules: ['E'], status: 'Healthy', msgsToday: 402_118, latencyMs: 650 },
  { id: 'ebs', name: 'Oracle EBS (OSA)', kind: 'Legacy (sunset)', pattern: 'Strangler-fig read-only sync (CDC)', direction: 'Inbound', modules: ['A', 'B', 'C', 'D', 'E', 'F'], status: 'Sunset in progress', msgsToday: 3_150, latencyMs: 5_400 },
];

export interface LegacyApp {
  name: string;
  modules: string;
  disposition: 'Retire' | 'Replace' | 'Integrate' | 'Retain (Phase 2)';
  replacedBy: string;
  phase1Progress: number;
}

export const legacyApps: LegacyApp[] = [
  { name: 'Oracle EBS (OSA) — Contracts & Pricing', modules: 'A', disposition: 'Replace', replacedBy: 'Commercial Hub', phase1Progress: 70 },
  { name: 'Excel — Formula pricing & demurrage', modules: 'A', disposition: 'Retire', replacedBy: 'Pricing Engine · Laytime Engine', phase1Progress: 85 },
  { name: 'Oracle EBS (OSA) — Order & Logistics', modules: 'B', disposition: 'Replace', replacedBy: 'Movements & Logistics', phase1Progress: 55 },
  { name: 'Oracle EBS (OSA) — Inventory', modules: 'C', disposition: 'Replace', replacedBy: 'Hydrocarbon Accounting', phase1Progress: 60 },
  { name: 'Excel — Tank reconciliation', modules: 'C', disposition: 'Retire', replacedBy: 'Auto Recon (ASTM 54B)', phase1Progress: 90 },
  { name: 'Oracle EBS (OSA) — Loading & Dispatch', modules: 'D', disposition: 'Replace', replacedBy: 'Replenishment & Load Planning', phase1Progress: 40 },
  { name: 'Oracle Fusion', modules: 'A–D', disposition: 'Integrate', replacedBy: 'Financial book of record (events)', phase1Progress: 75 },
  { name: 'ATG', modules: 'C, D', disposition: 'Integrate', replacedBy: 'Telemetry Edge → Event Stream', phase1Progress: 80 },
  { name: 'TechnipFMC (FuelFacs)', modules: 'D', disposition: 'Integrate', replacedBy: 'TAS Adapter', phase1Progress: 65 },
  { name: 'Gantry Automation Solutions', modules: 'D', disposition: 'Integrate', replacedBy: 'Via TAS Adapter', phase1Progress: 50 },
  { name: 'Navision / Namos (Retail back office)', modules: 'E, F', disposition: 'Replace', replacedBy: 'Retail Ops (E) + Revenue sub-ledger (F)', phase1Progress: 35 },
];
