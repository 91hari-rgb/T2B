/**
 * Laytime & Demurrage Engine (Module A — Demurrage & Additional Cost)
 *
 * Standard tanker voyage-charter logic (ASBATANKVOY-style):
 *  - Laytime commences at NOR tendered + notice time (default 6h), or on
 *    all-fast if earlier.
 *  - Laytime ends at hoses disconnected.
 *  - Excluded periods (shifting, shore-side delays, weather if agreed) are deducted.
 *  - Demurrage = (time used − allowed laytime) × daily rate, pro rata.
 *  - Despatch (if agreed) is paid for time saved at a fraction of demurrage rate.
 */

export interface LaytimeEvent {
  label: string;
  hours: number; // excluded duration
}

export interface LaytimeInput {
  norTendered: string; // ISO datetime
  allFast: string;
  hosesOff: string;
  noticeHours: number; // usually 6
  allowedLaytimeHours: number; // e.g. 72 for load + discharge reversible, or 36 per port
  demurrageRatePerDay: number; // USD/day
  despatchPctOfDemurrage: number; // 0 = no despatch
  exclusions: LaytimeEvent[];
}

export interface LaytimeResult {
  commenced: string;
  grossHours: number;
  excludedHours: number;
  usedHours: number;
  excessHours: number;
  demurrage: number;
  despatch: number;
  timeOnDemurrage: boolean;
}

const H = 3600_000;

export function calculateLaytime(i: LaytimeInput): LaytimeResult {
  const norPlusNotice = new Date(i.norTendered).getTime() + i.noticeHours * H;
  const allFast = new Date(i.allFast).getTime();
  const start = Math.min(norPlusNotice, allFast);
  const end = new Date(i.hosesOff).getTime();
  const grossHours = Math.max(0, (end - start) / H);
  const excludedHours = i.exclusions.reduce((s, e) => s + e.hours, 0);
  const usedHours = Math.max(0, grossHours - excludedHours);
  const excessHours = usedHours - i.allowedLaytimeHours;
  const demurrage = excessHours > 0 ? (excessHours / 24) * i.demurrageRatePerDay : 0;
  const despatch =
    excessHours < 0 && i.despatchPctOfDemurrage > 0
      ? ((-excessHours / 24) * i.demurrageRatePerDay * i.despatchPctOfDemurrage) / 100
      : 0;
  const r2 = (v: number) => Math.round(v * 100) / 100;
  return {
    commenced: new Date(start).toISOString(),
    grossHours: r2(grossHours),
    excludedHours: r2(excludedHours),
    usedHours: r2(usedHours),
    excessHours: r2(excessHours),
    demurrage: r2(demurrage),
    despatch: r2(despatch),
    timeOnDemurrage: excessHours > 0,
  };
}
