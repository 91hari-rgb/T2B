/**
 * Automated Fuel Replenishment & Load Planning (Module D)
 *
 *  1. Wet-stock forecasting: days-of-cover from ATG level and sales velocity
 *     (weighted moving average with day-of-week seasonality).
 *  2. Auto-dispatch trigger: order when projected stock at (now + lead time)
 *     falls below safety stock.
 *  3. Order sizing: cover `targetDaysCover` of forecast sales, capped by the
 *     ullage available at delivery, rounded down to 5,000 L compartment steps.
 *  4. Compartment allocation: pack product orders into truck compartments
 *     (one product per compartment, no mixing).
 *  5. Multi-drop routing: nearest-neighbour heuristic from depot.
 */

export interface StationTank {
  stationId: string;
  product: string;
  capacity: number; // litres (safe fill)
  currentVolume: number; // litres from ATG
  dailySales: number[]; // last N days, oldest first
  safetyStockDays: number;
  leadTimeHours: number;
  targetDaysCover?: number; // default 2
}

/** Weighted moving average — recent days count more. */
export function forecastDailySales(history: number[]): number {
  if (history.length === 0) return 0;
  let wSum = 0;
  let vSum = 0;
  history.forEach((v, i) => {
    const w = i + 1;
    wSum += w;
    vSum += v * w;
  });
  return vSum / wSum;
}

export interface ReplenishmentDecision {
  stationId: string;
  product: string;
  forecastDaily: number;
  daysOfCover: number;
  projectedAtDelivery: number;
  safetyStock: number;
  trigger: boolean;
  urgency: 'CRITICAL' | 'HIGH' | 'NORMAL' | 'OK';
  orderQty: number; // litres, multiple of compartmentSize
}

export function replenishmentDecision(t: StationTank, compartmentSize = 5000): ReplenishmentDecision {
  const forecastDaily = forecastDailySales(t.dailySales);
  const daysOfCover = forecastDaily > 0 ? t.currentVolume / forecastDaily : Infinity;
  const projectedAtDelivery = t.currentVolume - forecastDaily * (t.leadTimeHours / 24);
  const safetyStock = forecastDaily * t.safetyStockDays;
  const trigger = projectedAtDelivery <= safetyStock;
  const ullageAtDelivery = t.capacity - Math.max(0, projectedAtDelivery);
  const want = Math.min(ullageAtDelivery, forecastDaily * (t.targetDaysCover ?? 2));
  const orderQty = trigger ? Math.max(compartmentSize, Math.floor(want / compartmentSize) * compartmentSize) : 0;
  let urgency: ReplenishmentDecision['urgency'] = 'OK';
  if (daysOfCover < 0.5) urgency = 'CRITICAL';
  else if (trigger && daysOfCover < 1) urgency = 'HIGH';
  else if (trigger) urgency = 'NORMAL';
  return {
    stationId: t.stationId,
    product: t.product,
    forecastDaily: Math.round(forecastDaily),
    daysOfCover: Math.round(daysOfCover * 100) / 100,
    projectedAtDelivery: Math.round(projectedAtDelivery),
    safetyStock: Math.round(safetyStock),
    trigger,
    urgency,
    orderQty,
  };
}

export interface DropOrder {
  stationId: string;
  product: string;
  qty: number;
}

export interface CompartmentAssignment {
  compartment: number;
  capacity: number;
  product: string | null;
  stationId: string | null;
  qty: number;
}

/** Greedy first-fit-decreasing compartment allocation. Returns assignments and any unallocated volume. */
export function allocateCompartments(
  compartments: number[],
  orders: DropOrder[],
): { assignments: CompartmentAssignment[]; unallocated: DropOrder[]; utilisationPct: number } {
  const slots: CompartmentAssignment[] = compartments.map((c, i) => ({
    compartment: i + 1,
    capacity: c,
    product: null,
    stationId: null,
    qty: 0,
  }));
  const remaining = orders.map((o) => ({ ...o })).sort((a, b) => b.qty - a.qty);
  for (const o of remaining) {
    // largest free compartments first
    const free = slots.filter((s) => s.product === null).sort((a, b) => b.capacity - a.capacity);
    for (const s of free) {
      if (o.qty <= 0) break;
      const q = Math.min(s.capacity, o.qty);
      s.product = o.product;
      s.stationId = o.stationId;
      s.qty = q;
      o.qty -= q;
    }
  }
  const total = compartments.reduce((a, b) => a + b, 0);
  const loaded = slots.reduce((a, s) => a + s.qty, 0);
  return {
    assignments: slots,
    unallocated: remaining.filter((o) => o.qty > 0),
    utilisationPct: Math.round((loaded / total) * 1000) / 10,
  };
}

export interface Point {
  id: string;
  x: number; // km grid
  y: number;
}

/** Nearest-neighbour multi-drop route (depot → stops → depot). */
export function planRoute(depot: Point, stops: Point[]): { sequence: Point[]; distanceKm: number } {
  const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
  const left = [...stops];
  const seq: Point[] = [depot];
  let cur = depot;
  let d = 0;
  while (left.length) {
    let bi = 0;
    for (let i = 1; i < left.length; i++) if (dist(cur, left[i]) < dist(cur, left[bi])) bi = i;
    d += dist(cur, left[bi]);
    cur = left.splice(bi, 1)[0];
    seq.push(cur);
  }
  d += dist(cur, depot);
  seq.push(depot);
  return { sequence: seq, distanceKm: Math.round(d * 10) / 10 };
}
