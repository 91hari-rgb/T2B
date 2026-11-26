import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Ship, Truck, Waypoints, FileText, Check } from 'lucide-react';
import { PageHeader, Card, Kpi, Badge, Tabs, Stat, Progress, fmt } from '../components/ui';
import { useStore } from '../data/store';
import { shipments as seedShipments, monthlyOrders, productByCode, type Mode, type Shipment } from '../data/seed';
import { transferLoss } from '../engines/transfer';

const modeIcon = (m: Mode) => (m === 'Marine' ? <Ship size={15} /> : m === 'Truck' ? <Truck size={15} /> : <Waypoints size={15} />);
const stages: Shipment['status'][] = ['Nominated', 'Loading', 'In Transit', 'Arrived', 'Discharging', 'Received'];

export default function SourceToTerminal() {
  const { lob } = useStore();
  const [ships, setShips] = useState(seedShipments);
  const visible = ships.filter((s) => lob === 'All' || productByCode[s.product].lob === lob);
  const inTransit = visible.filter((s) => s.status === 'In Transit' || s.status === 'Loading' || s.status === 'Discharging');
  const losses = visible.filter((s) => s.blQty && s.outturn).map((s) => transferLoss({ blQty: s.blQty!, shipFigureArrival: s.shipArrival ?? s.blQty!, outturnQty: s.outturn! }));
  const avgLoss = losses.length ? losses.reduce((a, l) => a + l.totalLossPct, 0) / losses.length : 0;
  const plan = monthlyOrders.filter((o) => lob === 'All' || productByCode[o.product].lob === lob);
  const planTot = plan.reduce((s, o) => s + o.planMt, 0);
  const actTot = plan.reduce((s, o) => s + o.actualMt, 0);

  return (
    <>
      <PageHeader code="B" title="Source to Terminal — Marine, Truck & Pipeline Transfers" subtitle="LOB: Fuel · LPG · Aviation — order orchestration, nominations, B/L and multimodal in-transit tracking" weight="15%" />
      <div className="grid g4" style={{ marginBottom: 16 }}>
        <Kpi label="Active movements" value={inTransit.length} delta={`${visible.length} total this cycle`} />
        <Kpi label="Volume in transit" value={fmt(inTransit.reduce((s, x) => s + x.qtyMt, 0) / 1000, 1)} unit="kMT" />
        <Kpi label="Avg transfer loss (marine)" value={fmt(avgLoss, 3)} unit="%" delta={losses.some((l) => l.claimable) ? 'Claim threshold breached on 1 cargo' : 'Within 0.30% tolerance'} tone={losses.some((l) => l.claimable) ? 'bad' : 'good'} />
        <Kpi label="Monthly plan attainment (MTD)" value={fmt((actTot / planTot) * 100, 1)} unit="%" delta="Day 26 of 30 — on track" tone="good" />
      </div>
      <Tabs tabs={['Shipments & Nominations', 'Monthly Order Plan', 'Transfer Loss Control']}>
        {(t) => (t === 'Shipments & Nominations' ? <ShipmentsTab ships={visible} onUpdate={(s) => setShips((xs) => xs.map((x) => (x.id === s.id ? s : x)))} /> : t === 'Monthly Order Plan' ? <PlanTab plan={plan} /> : <LossTab ships={visible} />)}
      </Tabs>
    </>
  );
}

function ShipmentsTab({ ships, onUpdate }: { ships: Shipment[]; onUpdate: (s: Shipment) => void }) {
  const [mode, setMode] = useState<Mode | 'All'>('All');
  const list = ships.filter((s) => mode === 'All' || s.mode === mode);
  const [sel, setSel] = useState(list[0]?.id);
  const s = ships.find((x) => x.id === sel) ?? list[0];
  const advance = () => {
    const i = stages.indexOf(s.status);
    if (i < stages.length - 1) {
      const next = stages[i + 1];
      onUpdate({
        ...s,
        status: next,
        progress: Math.round(((i + 1) / (stages.length - 1)) * 100),
        bol: s.bol ?? `BL-${s.id.slice(3)}-${Math.floor(Math.random() * 9000 + 1000)}`,
        blQty: s.blQty ?? s.qtyMt,
        shipArrival: next === 'Arrived' || next === 'Discharging' || next === 'Received' ? s.shipArrival ?? Math.round(s.qtyMt * 0.9991) : s.shipArrival,
        outturn: next === 'Received' ? s.outturn ?? Math.round(s.qtyMt * 0.9978) : s.outturn,
      });
    }
  };
  return (
    <div className="grid g-2-1">
      <Card
        title="Multimodal movement tracker"
        actions={
          <div className="seg">
            {(['All', 'Marine', 'Pipeline', 'Truck'] as const).map((m) => (
              <button key={m} className={mode === m ? 'on' : ''} onClick={() => setMode(m)}>{m}</button>
            ))}
          </div>
        }
        pad={false}
      >
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr><th>ID</th><th>Mode</th><th>Carrier</th><th>Product</th><th>Route</th><th className="right">Qty (MT)</th><th>ETA</th><th>Progress</th><th>Status</th></tr></thead>
            <tbody>
              {list.map((x) => (
                <tr key={x.id} className={`clickable ${x.id === s?.id ? 'sel' : ''}`} onClick={() => setSel(x.id)}>
                  <td className="mono">{x.id}</td>
                  <td><span className="row" style={{ gap: 4 }}>{modeIcon(x.mode)} {x.mode}</span></td>
                  <td>{x.carrier}</td>
                  <td>{x.product}</td>
                  <td className="small">{x.origin} → {x.destination}</td>
                  <td className="right mono">{fmt(x.qtyMt)}</td>
                  <td className="mono nowrap">{x.eta}</td>
                  <td style={{ minWidth: 80 }}><Progress value={x.progress} tone={x.progress === 100 ? 'good' : 'info'} /></td>
                  <td><Badge>{x.status}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      {s && (
        <Card title={<span className="row">{modeIcon(s.mode)} {s.carrier}</span>} subtitle={`${s.id} · ${s.contractId}`} actions={<Badge>{s.status}</Badge>}>
          <div className="stack" style={{ gap: 0, marginBottom: 12 }}>
            {stages.map((st, i) => {
              const cur = stages.indexOf(s.status);
              const done = i <= cur;
              return (
                <div key={st} className="row" style={{ gap: 10, padding: '5px 0' }}>
                  <span style={{ width: 20, height: 20, borderRadius: '50%', display: 'grid', placeItems: 'center', background: done ? 'var(--good)' : 'var(--neutral-bg)', color: '#fff', flex: 'none' }}>{done && <Check size={12} />}</span>
                  <span className={i === cur ? '' : 'muted'} style={{ fontWeight: i === cur ? 600 : 400 }}>{s.mode === 'Pipeline' && st === 'Discharging' ? 'Pumping' : st}</span>
                </div>
              );
            })}
          </div>
          <Stat label="Origin" value={s.origin} />
          <Stat label="Destination" value={s.destination} />
          <Stat label="Nominated qty" value={`${fmt(s.qtyMt)} MT`} />
          <Stat label={s.mode === 'Pipeline' ? 'Pumping ticket' : 'Bill of Lading'} value={s.bol ? <span className="row" style={{ gap: 4 }}><FileText size={13} />{s.bol}</span> : '— not yet issued'} />
          {s.blQty && <Stat label="B/L quantity" value={`${fmt(s.blQty)} MT`} />}
          {s.shipArrival && <Stat label="Ship figure on arrival" value={`${fmt(s.shipArrival)} MT`} />}
          {s.outturn && <Stat label="Shore outturn" value={`${fmt(s.outturn)} MT`} strong />}
          <div className="row" style={{ marginTop: 12 }}>
            <button className="btn primary" disabled={s.status === 'Received'} onClick={advance}>
              {s.status === 'Received' ? 'Receipt posted to Fusion ✓' : `Advance → ${stages[stages.indexOf(s.status) + 1]}`}
            </button>
          </div>
          <div className="small muted" style={{ marginTop: 10 }}>
            Each milestone emits an event (<span className="mono">logistics.movement.{s.status.toLowerCase().replace(' ', '-')}</span>) consumed by Terminal Ops (C), Pricing (A) and Fusion receipts.
          </div>
        </Card>
      )}
    </div>
  );
}

function PlanTab({ plan }: { plan: typeof monthlyOrders }) {
  const data = plan.map((o) => ({ name: `${o.product} · ${o.channel.replace(' (Retail)', '')}`, Plan: o.planMt / 1000, Actual: o.actualMt / 1000 }));
  return (
    <div className="grid g-2-1">
      <Card title="November 2026 — receipt & shipment plan vs actual (kMT)" subtitle="Consolidated B2B, B2C (retail), aviation and inter-terminal demand">
        <ResponsiveContainer width="100%" height={320}>
          <BarChart data={data} layout="vertical" margin={{ left: 40, right: 12 }}>
            <CartesianGrid horizontal={false} />
            <XAxis type="number" tickLine={false} axisLine={false} />
            <YAxis type="category" dataKey="name" width={130} tickLine={false} axisLine={false} />
            <Tooltip />
            <Legend iconType="square" wrapperStyle={{ fontSize: 12 }} />
            <Bar dataKey="Plan" fill="var(--border-strong)" radius={[0, 4, 4, 0]} barSize={10} />
            <Bar dataKey="Actual" fill="var(--brand-2)" radius={[0, 4, 4, 0]} barSize={10} />
          </BarChart>
        </ResponsiveContainer>
      </Card>
      <Card title="Order orchestration" subtitle="How orders flow in the target platform">
        <ol className="small" style={{ paddingLeft: 18, margin: 0, lineHeight: 1.9 }}>
          <li><b>Demand signal</b> — retail auto-replenishment (D), B2B customer orders, airline uplift schedules.</li>
          <li><b>Monthly plan</b> — aggregated by product/terminal; balanced against contracted supply (A).</li>
          <li><b>Nomination</b> — vessel / pipeline batch / truck allocation with laycan and quantities.</li>
          <li><b>Execution</b> — B/L, pumping tickets and truck BOLs captured from source systems.</li>
          <li><b>Receipt</b> — outturn quantity corrected to 15°C (C) and posted to Fusion as goods receipt.</li>
        </ol>
        <div className="alert alert-good small" style={{ marginTop: 12 }}>Replaces the monthly EBS OSA order upload and manual Excel shipment schedule.</div>
      </Card>
    </div>
  );
}

function LossTab({ ships }: { ships: Shipment[] }) {
  const rows = ships.filter((s) => s.blQty && s.shipArrival);
  return (
    <Card title="Transfer loss reconciliation" subtitle="B/L vs vessel arrival vs shore outturn — tolerance 0.30% of B/L" pad={false}>
      <div className="tbl-wrap">
        <table className="tbl">
          <thead><tr><th>Shipment</th><th>Carrier</th><th>Product</th><th className="right">B/L (MT)</th><th className="right">Ship arrival</th><th className="right">Outturn</th><th className="right">Transit loss</th><th className="right">Discharge loss</th><th className="right">Total %</th><th>Result</th></tr></thead>
          <tbody>
            {rows.map((s) => {
              const l = transferLoss({ blQty: s.blQty!, shipFigureArrival: s.shipArrival!, outturnQty: s.outturn ?? s.shipArrival! });
              return (
                <tr key={s.id}>
                  <td className="mono">{s.id}</td><td>{s.carrier}</td><td>{s.product}</td>
                  <td className="right mono">{fmt(s.blQty!)}</td>
                  <td className="right mono">{fmt(s.shipArrival!)}</td>
                  <td className="right mono">{s.outturn ? fmt(s.outturn) : <span className="muted">pending</span>}</td>
                  <td className="right mono">{fmt(l.transitLoss, 1)}</td>
                  <td className="right mono">{s.outturn ? fmt(l.dischargeLoss, 1) : '—'}</td>
                  <td className={`right mono ${l.claimable ? 'tone-bad' : ''}`}>{s.outturn ? fmt(l.totalLossPct, 3) + '%' : '—'}</td>
                  <td>{!s.outturn ? <Badge tone="neutral">Awaiting outturn</Badge> : l.claimable ? <Badge tone="bad">{`Claim ${fmt(l.claimQtyMt, 1)} MT`}</Badge> : <Badge tone="good">Within tolerance</Badge>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
