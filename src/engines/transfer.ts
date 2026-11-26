/**
 * Transfer loss & capacity engines (Modules A & B)
 */

export interface TransferQty {
  blQty: number; // MT — Bill of Lading (load port)
  shipFigureArrival: number; // MT — vessel ullage on arrival
  outturnQty: number; // MT — shore received
}

export interface TransferLoss {
  transitLoss: number; // BL vs ship arrival
  dischargeLoss: number; // ship arrival vs shore
  totalLoss: number;
  totalLossPct: number;
  claimable: boolean; // exceeds tolerance
  claimQtyMt: number;
}

/** Industry-typical tolerance for refined product marine transfers is 0.3–0.5%. */
export function transferLoss(q: TransferQty, tolerancePct = 0.3): TransferLoss {
  const transitLoss = q.blQty - q.shipFigureArrival;
  const dischargeLoss = q.shipFigureArrival - q.outturnQty;
  const totalLoss = q.blQty - q.outturnQty;
  const totalLossPct = (totalLoss / q.blQty) * 100;
  const allowed = (q.blQty * tolerancePct) / 100;
  const r = (v: number) => Math.round(v * 1000) / 1000;
  return {
    transitLoss: r(transitLoss),
    dischargeLoss: r(dischargeLoss),
    totalLoss: r(totalLoss),
    totalLossPct: Math.round(totalLossPct * 1000) / 1000,
    claimable: totalLossPct > tolerancePct,
    claimQtyMt: r(Math.max(0, totalLoss - allowed)),
  };
}

export interface CapacityMonth {
  month: string;
  demand: number;
  contracted: number;
  storageCapacity: number;
}

export interface CapacityGap {
  month: string;
  gap: number; // contracted − demand (negative = shortfall)
  coveragePct: number;
  action: 'SPOT_BUY' | 'BALANCED' | 'RESELL_OR_STORE';
}

export function capacityGaps(rows: CapacityMonth[], band = 5): CapacityGap[] {
  return rows.map((r) => {
    const gap = r.contracted - r.demand;
    const coveragePct = Math.round((r.contracted / r.demand) * 1000) / 10;
    const action = coveragePct < 100 - band ? 'SPOT_BUY' : coveragePct > 100 + band ? 'RESELL_OR_STORE' : 'BALANCED';
    return { month: r.month, gap, coveragePct, action };
  });
}
