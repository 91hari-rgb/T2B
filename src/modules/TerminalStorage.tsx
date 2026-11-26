import { useState } from 'react';
import { Gauge, Thermometer, Droplets, CheckCircle2 } from 'lucide-react';
import { PageHeader, Card, Kpi, Badge, Tabs, Stat, Progress, TankGlyph, fmt, fmtM } from '../components/ui';
import { useStore } from '../data/store';
import { terminals, productByCode, reconSeeds, movements as seedMovements, leases, type Tank, type Movement } from '../data/seed';
import { correctVolume, reconcile, productGroup, alpha15 } from '../engines/vcf';

export default function TerminalStorage() {
  const { tanks, lob } = useStore();
  const visible = tanks.filter((t) => lob === 'All' || productByCode[t.product].lob === lob);
  const cap = visible.reduce((s, t) => s + t.capacityL, 0);
  const inv = visible.reduce((s, t) => s + t.govL, 0);
  const recons = reconSeeds.filter((r) => visible.some((t) => t.id === r.tankId)).map((r) => {
    const book = r.opening + r.receipts - r.dispatches + r.transfersNet;
    return { ...r, res: reconcile({ ...r, closingPhysical: book + r.physicalDelta }) };
  });
  const exceptions = recons.filter((r) => !r.res.withinTolerance).length;
  const netGL = recons.reduce((s, r) => s + r.res.gainLoss, 0);

  return (
    <>
      <PageHeader code="C" title="Depot / Terminal Storage — Hydrocarbon Stocks & Depot Control" subtitle="LOB: Fuel · LPG · Aviation — real-time ATG telemetry, ASTM 54B volume correction, automated gain/loss, tank leasing" weight="20%" />
      <div className="grid g4" style={{ marginBottom: 16 }}>
        <Kpi label="Tank farm utilisation" value={fmt((inv / cap) * 100, 1)} unit="%" delta={`${fmtM(inv)} L of ${fmtM(cap)} L`} />
        <Kpi label="Tanks online (ATG)" value={`${visible.filter((t) => t.status !== 'Maintenance').length}/${visible.length}`} delta="Telemetry every 30s" tone="good" />
        <Kpi label="Net operational gain/loss (24h)" value={fmt(netGL / 1000, 1)} unit="m³" delta={`${exceptions} tank(s) outside tolerance`} tone={exceptions ? 'bad' : 'good'} />
        <Kpi label="Third-party leased capacity" value={fmt(leases.reduce((s, l) => s + l.contractedM3, 0) / 1000, 0)} unit="k m³" delta="Emdad · EmOil" />
      </div>
      <Tabs tabs={['Tank Farm (Live ATG)', 'Inventory Reconciliation', 'Terminal Movements', 'Tank Renting & Leasing']}>
        {(t) => (t === 'Tank Farm (Live ATG)' ? <TankFarm tanks={visible} /> : t === 'Inventory Reconciliation' ? <ReconTab recons={recons} /> : t === 'Terminal Movements' ? <MovementsTab /> : <LeasingTab />)}
      </Tabs>
    </>
  );
}

function TankFarm({ tanks }: { tanks: Tank[] }) {
  const [sel, setSel] = useState(tanks[0]?.id);
  const t = tanks.find((x) => x.id === sel) ?? tanks[0];
  if (!t) return null;
  const p = productByCode[t.product];
  const q = correctVolume({ grossObservedVolume: t.govL, freeWater: t.waterL, observedTempC: t.tempC, density15: p.density15, isLpg: p.lob === 'LPG' });
  const hoursTo = t.flowLph > 0 ? (t.capacityL - t.govL) / t.flowLph : t.flowLph < 0 ? t.govL / -t.flowLph : null;
  return (
    <div className="grid g-2-1">
      <div className="stack">
        {terminals.map((term) => {
          const list = tanks.filter((x) => x.terminal === term);
          if (!list.length) return null;
          return (
            <Card key={term} title={term} subtitle={`${list.length} tanks · ${fmtM(list.reduce((s, x) => s + x.govL, 0))} L gross observed`}>
              <div className="tank-grid">
                {list.map((x) => {
                  const pct = (x.govL / x.capacityL) * 100;
                  return (
                    <button key={x.id} className={`tank-card ${x.id === t.id ? 'on' : ''}`} onClick={() => setSel(x.id)}>
                      <TankGlyph pct={pct} color={productByCode[x.product].color} />
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div className="row between"><b className="mono">{x.id}</b>{x.owner !== 'Own' && <Badge tone="info">{x.owner}</Badge>}</div>
                        <div className="small muted">{x.product}</div>
                        <div className="mono" style={{ fontSize: 16, fontWeight: 600, margin: '2px 0' }}>{fmt(pct, 1)}%</div>
                        <div className="row between small"><Badge>{x.status}</Badge><span className="muted mono">{x.tempC}°C</span></div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </Card>
          );
        })}
      </div>
      <Card title={<span className="row"><Gauge size={16} /> {t.id} — {p.name}</span>} subtitle={`${t.terminal} · owner: ${t.owner}`} actions={<Badge>{t.status}</Badge>}>
        <div className="row" style={{ gap: 18, alignItems: 'flex-end', marginBottom: 12 }}>
          <TankGlyph pct={(t.govL / t.capacityL) * 100} color={p.color} height={130} />
          <div className="stack" style={{ gap: 4 }}>
            <span className="row small"><Thermometer size={14} /> {t.tempC} °C observed</span>
            <span className="row small"><Droplets size={14} /> {fmt(t.waterL)} L free water</span>
            <span className="small muted">Flow: {t.flowLph === 0 ? 'static' : `${t.flowLph > 0 ? '+' : ''}${fmt(t.flowLph / 1000)} m³/h`}</span>
            {hoursTo !== null && <span className="small muted">{t.flowLph > 0 ? 'Safe-fill' : 'Heel'} reached in ~{fmt(hoursTo, 1)} h</span>}
          </div>
        </div>
        <div className="small muted" style={{ marginBottom: 6 }}>Volume correction — ASTM D1250 Table {p.lob === 'LPG' ? '54E (approx.)' : '54B'} · group {productGroup(p.density15, p.lob === 'LPG')}</div>
        <Stat label="Gross observed volume (TOV − water)" value={`${fmt(q.gov)} L`} />
        <Stat label="Density @15°C" value={`${p.density15} kg/m³`} />
        <Stat label="α₁₅ (thermal expansion coeff.)" value={alpha15(p.density15, p.lob === 'LPG').toExponential(4)} />
        <Stat label={`VCF (${t.tempC}°C → 15°C)`} value={q.vcf.toFixed(5)} />
        <Stat label="Gross standard volume @15°C" value={`${fmt(q.gsv)} L`} strong />
        <Stat label="Mass in air (WCF = ρ − 1.1)" value={`${fmt(q.massAirMt, 3)} MT`} />
        <Stat label="Ullage to safe fill" value={`${fmt(t.capacityL - t.govL)} L`} />
        <div className="small muted" style={{ marginTop: 10 }}>Values recompute on every ATG telemetry event — no manual dip-sheet transcription.</div>
      </Card>
    </div>
  );
}

function ReconTab({ recons }: { recons: { tankId: string; opening: number; receipts: number; dispatches: number; transfersNet: number; res: ReturnType<typeof reconcile> }[] }) {
  const [posted, setPosted] = useState<Record<string, boolean>>({});
  const [ack, setAck] = useState<Record<string, boolean>>({});
  return (
    <div className="stack">
      <div className="alert alert-info small">
        Daily close 26-Nov-2026 06:00 · Book = Opening + Receipts − Dispatches ± Transfers · Physical = ATG closing GSV @15°C · Tolerance ±0.20% of throughput. All quantities in litres @15°C.
      </div>
      <Card title="Automated hydrocarbon reconciliation" pad={false} actions={<button className="btn primary sm" onClick={() => setPosted(Object.fromEntries(recons.filter((r) => r.res.withinTolerance || ack[r.tankId]).map((r) => [r.tankId, true])))}><CheckCircle2 size={14} /> Post approved to Fusion</button>}>
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr><th>Tank</th><th className="right">Opening</th><th className="right">Receipts</th><th className="right">Dispatches</th><th className="right">Transfers</th><th className="right">Book closing</th><th className="right">Physical (ATG)</th><th className="right">Gain / loss</th><th className="right">% thru-put</th><th>Status</th></tr></thead>
            <tbody>
              {recons.map((r) => {
                const phys = r.res.bookClosing + r.res.gainLoss;
                return (
                  <tr key={r.tankId}>
                    <td className="mono">{r.tankId}</td>
                    <td className="right mono">{fmt(r.opening)}</td>
                    <td className="right mono">{fmt(r.receipts)}</td>
                    <td className="right mono">{fmt(r.dispatches)}</td>
                    <td className="right mono">{r.transfersNet ? fmt(r.transfersNet) : '—'}</td>
                    <td className="right mono">{fmt(r.res.bookClosing)}</td>
                    <td className="right mono">{fmt(phys)}</td>
                    <td className={`right mono ${r.res.gainLoss < 0 ? 'tone-bad' : 'tone-good'}`}>{r.res.gainLoss > 0 ? '+' : ''}{fmt(r.res.gainLoss)}</td>
                    <td className="right mono">{r.res.throughput ? fmt(r.res.gainLossPct, 3) + '%' : 'static'}</td>
                    <td>
                      {posted[r.tankId] ? <Badge tone="good">Posted</Badge> : r.res.withinTolerance ? <Badge tone="good">Auto-approved</Badge> : ack[r.tankId] ? <Badge tone="info">Investigated</Badge> : (
                        <button className="btn sm" onClick={() => setAck((a) => ({ ...a, [r.tankId]: true }))}>Exception — investigate</button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
      <div className="grid g3">
        <Card title="Root-cause checklist (exceptions)">
          <ul className="small" style={{ paddingLeft: 18, margin: 0, lineHeight: 1.8 }}>
            <li>Meter factor drift on gantry meters (compare TAS tickets vs tank drop)</li>
            <li>Valve passing / line fill between tanks</li>
            <li>ATG calibration & temperature probe error</li>
            <li>Uncaptured movement (truck BOL not synced)</li>
          </ul>
        </Card>
        <Card title="Accounting outcome">
          <div className="small">Within-tolerance gains/losses post automatically as an inventory adjustment journal (DR/CR Stock Loss account) to Oracle Fusion. Exceptions require Terminal Manager sign-off before posting.</div>
        </Card>
        <Card title="What it replaces">
          <div className="small">Manual dip sheets, Excel VCF look-ups and OSA inventory adjustments — previously a 4–6 hour daily close per terminal.</div>
        </Card>
      </div>
    </div>
  );
}

function MovementsTab() {
  const [moves, setMoves] = useState<Movement[]>(seedMovements);
  return (
    <Card title="Terminal planning — internal & external movements" subtitle="Receipts, dispatches, inter-tank and inter-terminal transfers, lease deliveries" pad={false}>
      <div className="tbl-wrap">
        <table className="tbl">
          <thead><tr><th>ID</th><th>Planned</th><th>Type</th><th>From</th><th>To</th><th>Product</th><th className="right">Qty (L)</th><th>Ref</th><th>Status</th></tr></thead>
          <tbody>
            {moves.map((m) => (
              <tr key={m.id}>
                <td className="mono">{m.id}</td><td className="mono nowrap">{m.time}</td><td>{m.type}</td><td>{m.from}</td><td>{m.to}</td><td>{m.product}</td>
                <td className="right mono">{fmt(m.qtyL)}</td><td className="mono">{m.ref}</td>
                <td>{m.status === 'Pending Approval' ? <button className="btn sm primary" onClick={() => setMoves((ms) => ms.map((x) => (x.id === m.id ? { ...x, status: 'Planned' } : x)))}>Approve</button> : <Badge>{m.status}</Badge>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function LeasingTab() {
  return (
    <div className="stack">
      <div className="grid g3">
        {leases.map((l) => {
          const storage = l.contractedM3 * l.storageRateAedPerM3Month;
          const thru = l.monthThroughputM3 * l.throughputRateAedPerM3;
          const shortfall = Math.max(0, l.minThroughputM3 - l.monthThroughputM3) * l.throughputRateAedPerM3;
          return (
            <Card key={l.id} title={`${l.lessee} — ${l.product}`} subtitle={`${l.id} · ${l.type} · ${l.terminal}`}>
              <div className="small muted">Occupancy</div>
              <div className="row between"><span className="mono">{fmt(l.occupiedM3)} / {fmt(l.contractedM3)} m³</span><span className="mono">{fmt((l.occupiedM3 / l.contractedM3) * 100, 0)}%</span></div>
              <Progress value={(l.occupiedM3 / l.contractedM3) * 100} />
              <div className="small muted" style={{ marginTop: 10 }}>Throughput vs minimum commitment</div>
              <div className="row between"><span className="mono">{fmt(l.monthThroughputM3)} / {fmt(l.minThroughputM3)} m³</span></div>
              <Progress value={(l.monthThroughputM3 / l.minThroughputM3) * 100} tone={l.monthThroughputM3 < l.minThroughputM3 ? 'warn' : 'good'} />
              <div style={{ marginTop: 10 }}>
                <Stat label={`Storage (${l.storageRateAedPerM3Month} AED/m³/mo)`} value={`AED ${fmt(storage)}`} />
                <Stat label={`Throughput (${l.throughputRateAedPerM3} AED/m³)`} value={`AED ${fmt(thru)}`} />
                <Stat label="Shortfall (take-or-pay)" value={shortfall ? `AED ${fmt(shortfall)}` : '—'} />
                <Stat label="Nov invoice (to Fusion AR)" value={`AED ${fmt(storage + thru + shortfall)}`} strong />
              </div>
              <div className="small muted" style={{ marginTop: 8 }}>Tanks: {l.tanks.join(', ')} · expires {l.expiry}</div>
            </Card>
          );
        })}
      </div>
      <div className="alert alert-info small">Lessee stock is held as a separate custody ledger on the same physical tanks — the reconciliation engine apportions gains/losses by ownership share.</div>
    </div>
  );
}
