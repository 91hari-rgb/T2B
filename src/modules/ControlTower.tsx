import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, Cell } from 'recharts';
import { AlertTriangle, ArrowRight, CircleCheck } from 'lucide-react';
import { Card, Kpi, Badge, Progress, fmt } from '../components/ui';
import { useStore } from '../data/store';
import { products, legacyApps, voyages, shipments } from '../data/seed';
import { correctVolume } from '../engines/vcf';

const chain = [
  { code: 'A', to: '/sourcing', t: 'Sourcing', m: '9 contracts · 2 approvals pending', w: '20%' },
  { code: 'B', to: '/logistics', t: 'Source → Terminal', m: '6 movements active · 1 loss claim', w: '15%' },
  { code: 'C', to: '/terminal', t: 'Depot / Terminal', m: '13 tanks live · 3 recon exceptions', w: '20%' },
  { code: 'D', to: '/loading', t: 'Truck Loading', m: 'Auto-replenishment running', w: '15%' },
  { code: 'E', to: '/retail', t: 'Retail Operations', m: '8 stations · 1 wet-stock FAIL', w: '15%' },
  { code: 'F', to: '/revenue', t: 'Bank & Revenue', m: '5/8 shifts auto-closed', w: '15%' },
];

const journey = [
  { mod: 'A', title: 'Spot deal SP-2026-0388 approved', meta: 'Vitalis Energy · 35,000 MT ULP95 · Platts 95 FOB AG (BL±2) + $11.25', done: true },
  { mod: 'A', title: 'Provisional price fixed', meta: '$758.40/MT landed · provisional invoice to Fusion AP', done: true },
  { mod: 'B', title: 'MT Arabian Tide — B/L BL-SOH-10982', meta: 'Sohar → Jebel Ali · ship figure 34,971 MT on arrival', done: true },
  { mod: 'A', title: 'Laytime clock (VY-26-1201)', meta: 'NOR 22-Nov 07:00 · within laytime, no demurrage', done: true },
  { mod: 'C', title: 'Discharging into JA-T101', meta: '1,650 m³/h · VCF 0.97740 @ 33.4°C · live ATG', done: false },
  { mod: 'C', title: 'Outturn & receipt reconciliation', meta: 'GSV @15°C vs B/L → transfer-loss check → Fusion receipt', done: false },
  { mod: 'D', title: 'Retail replenishment loads', meta: 'Auto-triggered orders draw from JA-T101/T102 via gantry', done: false },
  { mod: 'E', title: 'Sold at the forecourt', meta: 'Delivery BOL vs station ATG · meter sales by grade · wet-stock recon', done: false },
  { mod: 'F', title: 'Cash realised and posted', meta: 'Shift close · acquirer settlement match · journal to Fusion GL', done: false },
];

export default function ControlTower() {
  const { tanks, events, lob } = useStore();
  const byProduct = products
    .filter((p) => lob === 'All' || p.lob === lob)
    .map((p) => {
      const ts = tanks.filter((t) => t.product === p.code);
      const mt = ts.reduce((s, t) => s + correctVolume({ grossObservedVolume: t.govL, freeWater: t.waterL, observedTempC: t.tempC, density15: p.density15, isLpg: p.lob === 'LPG' }).massAirMt, 0);
      return { code: p.code, kmt: Math.round(mt / 100) / 10, color: p.color };
    });
  const totalKmt = byProduct.reduce((s, p) => s + p.kmt, 0);
  const retireAvg = legacyApps.filter((a) => a.disposition !== 'Retain (Phase 2)').reduce((s, a) => s + a.phase1Progress, 0) / legacyApps.filter((a) => a.disposition !== 'Retain (Phase 2)').length;

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Fuel Value Chain Control Tower</h1>
          <p className="muted">One operational picture from supply contract to cash in the bank. Midstream A–D (Phase 1, 70% of process weight) and Downstream E–F (Phase 2, 30%).</p>
        </div>
      </div>

      <Card pad={false} className="" title={undefined}>
        <div className="row" style={{ gap: 0 }}>
          <div className="chain-band band-mid" style={{ flex: 4 }}>Midstream · Phase 1 (70%)</div>
          <div className="chain-band band-down" style={{ flex: 2 }}>Downstream · Phase 2 (30%)</div>
        </div>
        <div className="chain">
          {chain.map((c) =>
            c.to ? (
              <Link key={c.code} to={c.to} className="chain-step">
                <div className="chain-head"><span className="chain-code">{c.code}</span><span className="chain-t">{c.t}</span></div>
                <div className="chain-m">{c.m}</div>
                <div className="small muted" style={{ marginTop: 6 }}>Weight {c.w} <ArrowRight size={12} style={{ verticalAlign: -2 }} /></div>
              </Link>
            ) : (
              <div key={c.code} className="chain-step p2">
                <div className="chain-head"><span className="chain-code">{c.code}</span><span className="chain-t">{c.t}</span></div>
                <div className="chain-m">{c.m}</div>
                <div className="small muted" style={{ marginTop: 6 }}>Weight {c.w}</div>
              </div>
            ),
          )}
        </div>
      </Card>

      <div className="grid g4 mt">
        <Kpi label="Terminal inventory (live, @15°C)" value={fmt(totalKmt, 1)} unit="kMT" delta="Updated from ATG telemetry" tone="neutral" />
        <Kpi label="Applications in the journey" value="11 → 4" delta="Platform + Fusion + ATG + TAS" tone="good" hint="Target state after Phase 1" />
        <Kpi label="Journey on legacy EBS / Excel" value="~70% → 0%" delta={`Phase 1 migration ${fmt(retireAvg, 0)}% complete`} tone="good" />
        <Kpi label="Integration pattern" value="5 P2P → 1 hub" delta="Event backbone + canonical model" tone="good" />
      </div>

      <div className="grid g-2-1 mt">
        <Card title="Golden thread — one cargo, end to end" subtitle="35,000 MT ULP95 traced across modules without re-keying data">
          <div className="stack" style={{ gap: 0 }}>
            {journey.map((j, i) => (
              <div key={i} className="row" style={{ alignItems: 'flex-start', gap: 12, padding: '8px 0', borderBottom: i < journey.length - 1 ? '1px dashed var(--border)' : 0 }}>
                <span className="nav-code" style={{ background: j.done ? 'var(--good)' : 'var(--neutral-bg)', color: j.done ? '#fff' : 'var(--text-2)', marginTop: 1 }}>{j.mod}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600 }}>{j.title}</div>
                  <div className="small muted">{j.meta}</div>
                </div>
                {j.done ? <CircleCheck size={16} color="var(--good)" /> : <Badge tone={i === 4 ? 'info' : 'neutral'}>{i === 4 ? 'In progress' : 'Next'}</Badge>}
              </div>
            ))}
          </div>
        </Card>
        <Card title="Exceptions needing action">
          <div className="alert alert-bad"><AlertTriangle size={16} /><div><b>VY-26-1149 LPG Coral Breeze</b> demurrage claim 9 days from time bar. <Link to="/sourcing">Open →</Link></div></div>
          <div className="alert alert-bad"><AlertTriangle size={16} /><div><b>SH-88412 MT Gulf Pearl</b> transfer loss 0.42% exceeds the 0.30% tolerance. <Link to="/logistics">Open →</Link></div></div>
          <div className="alert alert-warn"><AlertTriangle size={16} /><div><b>JA-T202 (Emdad)</b> gain/loss −0.52% of throughput. <Link to="/terminal">Open →</Link></div></div>
          <div className="alert alert-warn"><AlertTriangle size={16} /><div><b>ST-1083 ULP95</b> under 1 day of cover. Auto-order raised. <Link to="/loading">Open →</Link></div></div>
          <div className="alert alert-bad"><AlertTriangle size={16} /><div><b>ST-1052 Diesel</b> wet-stock FAIL: 14 days of consecutive loss. Possible leak. <Link to="/retail">Open →</Link></div></div>
          <div className="alert alert-warn"><AlertTriangle size={16} /><div><b>ST-1047</b> shift B cash short by AED 150. <Link to="/revenue">Open →</Link></div></div>
          <div className="alert alert-info"><AlertTriangle size={16} /><div><b>Fuel Dec-26</b> supply 6% short of demand. Spot RFQ recommended.</div></div>
        </Card>
      </div>

      <div className="grid g3 mt">
        <Card title="Terminal stock by product (kMT @15°C)">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={byProduct} margin={{ left: -16, right: 4, top: 6 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="code" tickLine={false} axisLine={false} />
              <YAxis tickLine={false} axisLine={false} />
              <Tooltip />
              <Bar dataKey="kmt" name="kMT" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                {byProduct.map((p) => <Cell key={p.code} fill={p.color} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Card>
        <Card title="Live event stream" subtitle="Domain events on the integration backbone">
          <div className="feed" style={{ maxHeight: 236 }}>
            {events.slice(0, 14).map((e) => (
              <div key={e.id} className={`feed-i sev-${e.severity}`}>
                <span className="mono muted">{e.ts}</span>
                <div><div className="feed-topic">{e.topic}</div><div>{e.summary}</div></div>
              </div>
            ))}
          </div>
        </Card>
        <Card title="Legacy consolidation tracker" subtitle="11 enabling & integrated applications">
          <div className="stack" style={{ gap: 7 }}>
            {legacyApps.slice(0, 8).map((a) => (
              <div key={a.name}>
                <div className="row between small"><span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '72%' }}>{a.name}</span><Badge>{a.disposition}</Badge></div>
                <Progress value={a.phase1Progress} tone={a.disposition === 'Integrate' ? 'info' : 'good'} />
              </div>
            ))}
            <Link to="/integrations" className="small">See all integrations →</Link>
          </div>
        </Card>
      </div>
      <div className="small muted" style={{ marginTop: 14 }}>
        {shipments.length} shipments · {voyages.length} voyages · {tanks.length} tanks in the demo dataset. All data is synthetic.
      </div>
    </>
  );
}
