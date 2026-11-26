import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { tanks as seedTanks, type Tank, type LOB, rnd } from './seed';

/**
 * Demo runtime: simulates the event backbone. In production, these would be
 * Kafka topics (e.g. `telemetry.atg.tank-level`, `ops.movement.completed`,
 * `fin.journal.posted`) consumed via a BFF over WebSocket/SSE.
 */

export interface DomainEvent {
  id: number;
  ts: string;
  topic: string;
  source: string;
  summary: string;
  severity: 'info' | 'warn' | 'ok';
}

const templates: Omit<DomainEvent, 'id' | 'ts'>[] = [
  { topic: 'telemetry.atg.tank-level', source: 'ATG Edge JA', summary: 'JA-T101 level 77.8% · 33.4°C · water 12mm', severity: 'info' },
  { topic: 'ops.movement.progress', source: 'Terminal Ops', summary: 'MV-30112 receipt MT Arabian Tide → JA-T101 at 1,650 m³/h', severity: 'info' },
  { topic: 'tas.load.completed', source: 'FuelFacs', summary: 'Bay 1 · TK-15 loaded 36,000 L ULP95 · BOL JA-776120 issued', severity: 'ok' },
  { topic: 'fin.journal.posted', source: 'Oracle Fusion', summary: 'Inventory journal INV-26-11-8812 posted (DR Stock / CR GRNI) AED 41.2M', severity: 'ok' },
  { topic: 'commercial.price.fixed', source: 'Pricing Engine', summary: 'SH-88433 provisional price fixed: Platts 95 avg + $11.25 = $758.40/MT', severity: 'ok' },
  { topic: 'retail.replenishment.triggered', source: 'Replenishment AI', summary: 'ST-1083 ULP95 projected below safety stock in 7h — order 35,000 L raised', severity: 'warn' },
  { topic: 'logistics.ais.position', source: 'AIS', summary: 'MT Khor Star II 24.9N 56.1E · 11.8 kn · ETA FJR 29-Nov 03:00', severity: 'info' },
  { topic: 'hc.recon.exception', source: 'Recon Engine', summary: 'JA-T202 gain/loss −0.52% of throughput exceeds 0.20% tolerance', severity: 'warn' },
  { topic: 'gantry.bay.status', source: 'Gantry PLC', summary: 'Bay 3 meter M3-2 heartbeat latency 2.1s (degraded)', severity: 'warn' },
  { topic: 'commercial.claim.updated', source: 'Laytime Engine', summary: 'VY-26-1163 demurrage claim disputed by owner — counter-offer received', severity: 'warn' },
  { topic: 'telemetry.fleet.geofence', source: 'Telematics', summary: 'TK-24 entered geofence ST-1047 Dubai Marina Walk · e-seal intact', severity: 'info' },
  { topic: 'retail.shift.closed', source: 'Revenue Engine', summary: 'ST-1021 shift B auto-closed · 6 tenders balanced · journal JE-RTL ready', severity: 'ok' },
  { topic: 'retail.wetstock.alert', source: 'Wet-stock Engine', summary: 'ST-1052 DSL cumulative loss −1,019 L exceeds 1% + 130 gal threshold', severity: 'warn' },
  { topic: 'bank.settlement.received', source: 'Acquirer A', summary: 'Settlement file 26-Nov: 16 batches · net AED 61,904 · 1 fee variance', severity: 'info' },
  { topic: 'loyalty.points.redeemed', source: 'Loyalty', summary: 'ST-1047 redemption 1,200 pts = AED 12.00 at C-store', severity: 'info' },
  { topic: 'fin.ar.invoice', source: 'Oracle Fusion', summary: 'Throughput invoice LS-0007 (Emdad) AED 364,800 created', severity: 'ok' },
];

interface Store {
  tanks: Tank[];
  events: DomainEvent[];
  lob: LOB | 'All';
  setLob: (l: LOB | 'All') => void;
  live: boolean;
  setLive: (b: boolean) => void;
  tick: number;
}

const Ctx = createContext<Store | null>(null);

function nowStr() {
  return new Date().toLocaleTimeString('en-GB', { hour12: false });
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [tanks, setTanks] = useState<Tank[]>(seedTanks);
  const [events, setEvents] = useState<DomainEvent[]>(() =>
    templates.slice(0, 8).map((t, i) => ({ ...t, id: i, ts: nowStr() })),
  );
  const [lob, setLob] = useState<LOB | 'All'>('All');
  const [live, setLive] = useState(true);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!live) return;
    const h = setInterval(() => {
      setTick((t) => t + 1);
      // ATG telemetry: advance each tank by its flow for a simulated 2 minutes
      setTanks((prev) =>
        prev.map((t) => {
          if (t.flowLph === 0) return { ...t, tempC: Math.round((t.tempC + (rnd() - 0.5) * 0.04) * 10) / 10 };
          const govL = Math.min(t.capacityL, Math.max(0, t.govL + t.flowLph / 30 + (rnd() - 0.5) * 2000));
          return { ...t, govL: Math.round(govL) };
        }),
      );
      setEvents((prev) => {
        const t = templates[Math.floor(rnd() * templates.length)];
        return [{ ...t, id: (prev[0]?.id ?? 0) + 1, ts: nowStr() }, ...prev].slice(0, 60);
      });
    }, 2500);
    return () => clearInterval(h);
  }, [live]);

  const value = useMemo(() => ({ tanks, events, lob, setLob, live, setLive, tick }), [tanks, events, lob, live, tick]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error('StoreProvider missing');
  return s;
}
