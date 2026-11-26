import { useMemo, useState } from 'react';
import { Send, Zap, MapPin } from 'lucide-react';
import { PageHeader, Card, Kpi, Badge, Tabs, Stat, Progress, fmt } from '../components/ui';
import { useStore } from '../data/store';
import { stations, stationTanks, trucks, bays, baySlots as seedSlots, depot, productByCode, type BaySlot, type Truck } from '../data/seed';
import { replenishmentDecision, allocateCompartments, planRoute, type ReplenishmentDecision, type DropOrder } from '../engines/replenishment';

const stationName = (id: string) => stations.find((s) => s.id === id)?.name ?? id;
const NOW = 10.0; // simulated time of day for the bay schedule

interface Trip {
  id: string;
  truck: Truck;
  orders: DropOrder[];
  alloc: ReturnType<typeof allocateCompartments>;
  route: ReturnType<typeof planRoute>;
  status: 'Proposed' | 'Sent to TAS';
  bay?: string;
  slotStart?: number;
}

function buildTrips(decisions: ReplenishmentDecision[]): Trip[] {
  const rank = { CRITICAL: 0, HIGH: 1, NORMAL: 2, OK: 3 };
  const byStation = new Map<string, DropOrder[]>();
  [...decisions]
    .filter((d) => d.trigger && d.orderQty > 0)
    .sort((a, b) => rank[a.urgency] - rank[b.urgency])
    .forEach((d) => {
      const arr = byStation.get(d.stationId) ?? [];
      arr.push({ stationId: d.stationId, product: d.product, qty: d.orderQty });
      byStation.set(d.stationId, arr);
    });
  const pending = [...byStation.entries()];
  const trips: Trip[] = [];
  for (const truck of trucks.filter((t) => t.status === 'Available')) {
    const cap = truck.compartments.reduce((a, b) => a + b, 0);
    const orders: DropOrder[] = [];
    let load = 0;
    let slots = truck.compartments.length;
    for (let i = 0; i < pending.length && orders.length < 6; ) {
      const [, os] = pending[i];
      // trim station's order to fit remaining capacity (keep whole products in 5,000 L steps)
      const fit: DropOrder[] = [];
      let l = load;
      for (const o of os) {
        const room = Math.min(cap - l, o.qty);
        const q = Math.floor(room / 5000) * 5000;
        if (q > 0 && slots - fit.length > 0) {
          fit.push({ ...o, qty: q });
          l += q;
        }
      }
      if (fit.length && new Set([...orders.map((o) => o.stationId), fit[0].stationId]).size <= 3) {
        orders.push(...fit);
        load = l;
        slots -= fit.length;
        pending.splice(i, 1);
      } else i++;
      if (cap - load < 5000) break;
    }
    if (!orders.length) continue;
    const alloc = allocateCompartments(truck.compartments, orders);
    const stops = [...new Set(orders.map((o) => o.stationId))].map((id) => stations.find((s) => s.id === id)!).map((s) => ({ id: s.id, x: s.x, y: s.y }));
    trips.push({ id: `TRP-${String(trips.length + 1).padStart(3, '0')}`, truck, orders, alloc, route: planRoute(depot, stops), status: 'Proposed' });
  }
  return trips;
}

export default function TruckLoading() {
  const { lob } = useStore();
  const decisions = useMemo(() => stationTanks.map((t) => replenishmentDecision(t)), []);
  const [trips, setTrips] = useState<Trip[]>(() => buildTrips(decisions));
  const [slots, setSlots] = useState<BaySlot[]>(seedSlots);
  const triggered = decisions.filter((d) => d.trigger);
  const fuelOnly = lob === 'All' || lob === 'Fuel';

  const dispatch = (trip: Trip) => {
    const products = [...new Set(trip.orders.map((o) => o.product))];
    const candidates = bays.filter((b) => (products.includes('DSL') ? b.includes('Multi') : b.includes('Gasoline') || b.includes('Multi')));
    let best = { bay: candidates[0], start: 99 };
    for (const b of candidates) {
      const busy = slots.filter((s) => s.bay === b).sort((a, c) => a.start - c.start);
      let t = NOW + 0.25;
      for (const s of busy) if (s.start < t + 0.75 && s.start + s.duration > t) t = s.start + s.duration + 0.1;
      if (t < best.start) best = { bay: b, start: t };
    }
    setSlots((ss) => [...ss, { bay: best.bay, truck: trip.truck.id, start: best.start, duration: 0.7, products, state: 'Queued' }]);
    setTrips((ts) => ts.map((x) => (x.id === trip.id ? { ...x, status: 'Sent to TAS', bay: best.bay, slotStart: best.start } : x)));
  };

  if (!fuelOnly) {
    return (
      <>
        <PageHeader code="D" title="Truck Loading — Logistics, Gantry Automation & Fuel Replenishment" subtitle="LOB: Fuel" weight="15%" />
        <Card><div className="empty muted">Module D is scoped to the <b>Fuel</b> line of business. Switch the LOB filter to <b>All</b> or <b>Fuel</b>.</div></Card>
      </>
    );
  }

  return (
    <>
      <PageHeader code="D" title="Truck Loading — Logistics, Gantry Automation & Fuel Replenishment" subtitle="LOB: Fuel — wet-stock forecasting, auto-dispatch, compartment & route optimisation, bay scheduling via FuelFacs / TAS" weight="15%" />
      <div className="grid g4" style={{ marginBottom: 16 }}>
        <Kpi label="Station tanks monitored" value={decisions.length} delta={`${stations.length} stations · ATG every 15 min`} />
        <Kpi label="Auto-replenishment triggers" value={triggered.length} delta={`${triggered.filter((d) => d.urgency === 'CRITICAL').length} critical (< 12h cover)`} tone="warn" />
        <Kpi label="Proposed trips" value={trips.length} delta={`avg fill ${fmt(trips.reduce((s, t) => s + t.alloc.utilisationPct, 0) / Math.max(1, trips.length), 1)}%`} tone="good" />
        <Kpi label="Bay utilisation (today)" value={fmt((slots.reduce((s, x) => s + x.duration, 0) / (bays.length * 12)) * 100, 0)} unit="%" delta="6 bays · 04:00–16:00" />
      </div>
      <Tabs tabs={['Auto-Replenishment', 'Load & Trip Planning', 'Bay / Slot Scheduling']}>
        {(t) => (t === 'Auto-Replenishment' ? <ReplenTab decisions={decisions} /> : t === 'Load & Trip Planning' ? <TripsTab trips={trips} onDispatch={dispatch} /> : <BaysTab slots={slots} />)}
      </Tabs>
    </>
  );
}

function ReplenTab({ decisions }: { decisions: ReplenishmentDecision[] }) {
  const [onlyTrig, setOnlyTrig] = useState(true);
  const list = decisions.filter((d) => !onlyTrig || d.trigger).sort((a, b) => a.daysOfCover - b.daysOfCover);
  return (
    <Card
      title="Wet-stock forecast & auto-dispatch triggers"
      subtitle="Trigger when projected stock at delivery (now + lead time) ≤ safety stock; order sized to ullage in 5,000 L compartment steps"
      actions={<label className="row small"><input type="checkbox" checked={onlyTrig} onChange={(e) => setOnlyTrig(e.target.checked)} /> Triggered only</label>}
      pad={false}
    >
      <div className="tbl-wrap">
        <table className="tbl">
          <thead><tr><th>Station</th><th>Product</th><th>Stock level</th><th className="right">Forecast / day</th><th className="right">Days of cover</th><th className="right">At delivery</th><th className="right">Safety stock</th><th className="right">Order (L)</th><th>Urgency</th></tr></thead>
          <tbody>
            {list.map((d) => {
              const t = stationTanks.find((x) => x.stationId === d.stationId && x.product === d.product)!;
              const pct = (t.currentVolume / t.capacity) * 100;
              return (
                <tr key={d.stationId + d.product}>
                  <td><span className="mono">{d.stationId}</span> <span className="small muted">{stationName(d.stationId)}</span></td>
                  <td><span className="row" style={{ gap: 6 }}><i style={{ width: 8, height: 8, borderRadius: 2, background: productByCode[d.product].color, display: 'inline-block' }} />{d.product}</span></td>
                  <td style={{ minWidth: 110 }}><div className="row" style={{ gap: 6 }}><Progress value={pct} tone={pct < 25 ? 'bad' : pct < 45 ? 'warn' : 'good'} /><span className="mono small">{fmt(pct, 0)}%</span></div></td>
                  <td className="right mono">{fmt(d.forecastDaily)}</td>
                  <td className={`right mono ${d.daysOfCover < 1 ? 'tone-bad' : ''}`}>{fmt(d.daysOfCover, 2)}</td>
                  <td className="right mono">{fmt(d.projectedAtDelivery)}</td>
                  <td className="right mono">{fmt(d.safetyStock)}</td>
                  <td className="right mono">{d.orderQty ? fmt(d.orderQty) : '—'}</td>
                  <td><Badge>{d.urgency}</Badge></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function RouteMap({ trip }: { trip: Trip }) {
  const W = 260;
  const H = 180;
  const sx = (x: number) => 20 + (x / 24) * (W - 40);
  const sy = (y: number) => H - 20 - (y / 16) * (H - 40);
  const seq = trip.route.sequence;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="route-svg" role="img" aria-label={`Route for ${trip.id}`}>
      {stations.map((s) => (
        <g key={s.id} opacity={seq.some((p) => p.id === s.id) ? 1 : 0.35}>
          <circle cx={sx(s.x)} cy={sy(s.y)} r={3.5} fill="var(--text-3)" />
        </g>
      ))}
      <polyline points={seq.map((p) => `${sx(p.x)},${sy(p.y)}`).join(' ')} fill="none" stroke="var(--brand-2)" strokeWidth={2} strokeDasharray="5 3" />
      {seq.slice(1, -1).map((p, i) => (
        <g key={p.id}>
          <circle cx={sx(p.x)} cy={sy(p.y)} r={9} fill="var(--brand-2)" />
          <text x={sx(p.x)} y={sy(p.y) + 3.5} textAnchor="middle" style={{ fill: '#fff', fontWeight: 700 }}>{i + 1}</text>
        </g>
      ))}
      <rect x={sx(0) - 7} y={sy(0) - 7} width={14} height={14} rx={3} fill="var(--accent)" />
      <text x={sx(0) + 11} y={sy(0) + 4}>Jebel Ali rack</text>
    </svg>
  );
}

function TripsTab({ trips, onDispatch }: { trips: Trip[]; onDispatch: (t: Trip) => void }) {
  const [sel, setSel] = useState(trips[0]?.id);
  const t = trips.find((x) => x.id === sel) ?? trips[0];
  if (!t) return <Card><div className="empty">No trips required.</div></Card>;
  const fmtH = (h: number) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
  return (
    <div className="grid g-1-2">
      <Card title="Optimised trips" subtitle="Generated from triggered orders · max 3 drops per trip" pad={false}>
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr><th>Trip</th><th>Truck</th><th>Drops</th><th className="right">km</th><th>Fill</th><th></th></tr></thead>
            <tbody>
              {trips.map((x) => (
                <tr key={x.id} className={`clickable ${x.id === t.id ? 'sel' : ''}`} onClick={() => setSel(x.id)}>
                  <td className="mono">{x.id}</td>
                  <td className="mono">{x.truck.id}</td>
                  <td>{x.route.sequence.length - 2}</td>
                  <td className="right mono">{x.route.distanceKm}</td>
                  <td className="mono">{x.alloc.utilisationPct}%</td>
                  <td>{x.status === 'Sent to TAS' ? <Badge tone="good">Sent</Badge> : <Badge tone="neutral">New</Badge>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Card
        title={`${t.id} — ${t.truck.id} (${t.truck.plate})`}
        subtitle={`Driver ${t.truck.driver} · ${t.truck.compartments.length} compartments · ${fmt(t.truck.compartments.reduce((a, b) => a + b, 0))} L`}
        actions={
          t.status === 'Proposed' ? (
            <button className="btn primary" onClick={() => onDispatch(t)}><Send size={14} /> Create load order → FuelFacs</button>
          ) : (
            <Badge tone="good">{`Booked ${t.bay} @ ${fmtH(t.slotStart!)}`}</Badge>
          )
        }
      >
        <div className="small muted" style={{ marginBottom: 6 }}>Compartment allocation (no product mixing, one drop per compartment)</div>
        <div className="row" style={{ gap: 4, alignItems: 'stretch', marginBottom: 14 }}>
          {t.alloc.assignments.map((a) => (
            <div key={a.compartment} style={{ flex: a.capacity, minWidth: 0, border: '1px solid var(--border-strong)', borderRadius: 6, overflow: 'hidden', background: 'var(--surface-2)' }}>
              <div style={{ height: 46, position: 'relative' }}>
                <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: `${(a.qty / a.capacity) * 100}%`, background: a.product ? productByCode[a.product].color : 'transparent', opacity: 0.85 }} />
              </div>
              <div className="small" style={{ padding: '4px 6px', lineHeight: 1.3 }}>
                <div className="mono"><b>C{a.compartment}</b> {fmt(a.capacity / 1000)}k</div>
                <div className="muted" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{a.product ? `${a.product} · ${a.stationId?.slice(3)}` : 'empty'}</div>
              </div>
            </div>
          ))}
        </div>
        <div className="grid g2">
          <div>
            <div className="small muted" style={{ marginBottom: 6 }}>Drop sequence (nearest-neighbour)</div>
            {t.route.sequence.slice(1, -1).map((p, i) => (
              <div key={p.id} style={{ padding: '6px 0', borderBottom: '1px dashed var(--border)' }}>
                <div className="row small" style={{ gap: 6 }}><MapPin size={13} /><b>{i + 1}. {stationName(p.id)}</b></div>
                <div className="small muted mono" style={{ paddingLeft: 19 }}>
                  {t.orders.filter((o) => o.stationId === p.id).map((o) => `${o.product} ${fmt(o.qty)} L`).join(' · ')}
                </div>
              </div>
            ))}
            <Stat label="Route distance (round trip)" value={`${t.route.distanceKm} km`} />
            <Stat label="Truck fill" value={`${t.alloc.utilisationPct}%`} />
          </div>
          <RouteMap trip={t} />
        </div>
        <div className="alert alert-info small" style={{ marginTop: 12 }}>
          <Zap size={15} style={{ flex: 'none' }} />
          <div>On send, a load order is pushed to <b>TechnipFMC FuelFacs</b> and the gantry PLC authorises the driver card at the bay. Meter tickets and the BOL come back to the platform and post a goods issue to Oracle Fusion.</div>
        </div>
      </Card>
    </div>
  );
}

function BaysTab({ slots }: { slots: BaySlot[] }) {
  const start = 4;
  const span = 12;
  const pos = (h: number) => `${((h - start) / span) * 100}%`;
  return (
    <div className="stack">
      <Card title="Loading bay schedule — Jebel Ali truck rack (26-Nov)" subtitle="Live from Gantry Automation via TAS · red line = now (10:00)">
        <div className="legend" style={{ marginBottom: 10 }}>
          <span><i style={{ background: '#8a94ad' }} />Done</span>
          <span><i style={{ background: 'var(--info)' }} />Loading</span>
          <span><i style={{ background: '#c98a12' }} />Queued (new)</span>
          <span><i style={{ border: '1.5px dashed var(--brand-2)' }} />Planned</span>
        </div>
        <div className="gantt">
          {bays.map((b) => (
            <div className="gantt-row" key={b}>
              <div className="gantt-label">{b}</div>
              <div className="gantt-track">
                <div className="now-line" style={{ left: pos(NOW) }} />
                {slots.filter((s) => s.bay === b).map((s, i) => (
                  <div key={i} className={`gantt-bar gb-${s.state}`} style={{ left: pos(s.start), width: `calc(${(s.duration / span) * 100}% - 2px)` }} title={`${s.truck} · ${s.products.join(', ')}`}>
                    {s.truck}
                  </div>
                ))}
              </div>
            </div>
          ))}
          <div className="gantt-axis">
            <div />
            <div className="gantt-axis-ticks">{Array.from({ length: 7 }, (_, i) => <span key={i}>{String(start + i * 2).padStart(2, '0')}:00</span>)}</div>
          </div>
        </div>
      </Card>
      <div className="grid g3">
        <Card title="Bay assignment rules">
          <div className="small">Gasoline-only bays accept ULP grades; diesel loads route to diesel or multi-product bays; Jet A-1 is segregated to the bridger bay. Earliest feasible slot after now + 15 min.</div>
        </Card>
        <Card title="Gantry health">
          <Stat label="Bay 3 meter M3-2" value={<Badge tone="warn">Latency 2.1s</Badge>} />
          <Stat label="Other meters" value={<Badge tone="good">Healthy</Badge>} />
          <Stat label="Avg load time" value="38 min" />
        </Card>
        <Card title="Today">
          <Stat label="Loads completed" value={slots.filter((s) => s.state === 'Done').length} />
          <Stat label="In progress / queued" value={slots.filter((s) => s.state === 'Loading' || s.state === 'Queued').length} />
          <Stat label="Planned" value={slots.filter((s) => s.state === 'Planned').length} />
        </Card>
      </div>
    </div>
  );
}
