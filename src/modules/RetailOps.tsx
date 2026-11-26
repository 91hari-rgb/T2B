import { useMemo, useState } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis, Cell } from 'recharts';
import { AlertTriangle, Fuel, ShoppingBasket, Wrench, Droplet, Plug } from 'lucide-react';
import { PageHeader, Card, Kpi, Badge, Tabs, Stat, Progress, fmt } from '../components/ui';
import { useStore } from '../data/store';
import { stations, stationTanks, productByCode } from '../data/seed';
import { dispensers, fuelSales, hourlyLitres, wetStockHistory, nonFuel, cstoreCategories, skus, retailIntegrations } from '../data/retail';
import { wetStockRecon } from '../engines/retail';

const stationName = (id: string) => stations.find((s) => s.id === id)?.name ?? id;
const fuelProducts = ['ULP95', 'ULP91', 'DSL'];

export default function RetailOps() {
  const { lob } = useStore();
  const recons = useMemo(() => stationTanks.map((t) => ({ stationId: t.stationId, product: t.product, r: wetStockRecon(wetStockHistory(t.stationId, t.product)) })), []);
  if (lob === 'LPG' || lob === 'Aviation') {
    return (
      <>
        <PageHeader code="E" title="Retail Operations — Fuel & Non-Fuel" subtitle="LOB: Fuel · Retail" weight="15%" />
        <Card><div className="empty muted">Module E is scoped to the <b>Fuel</b> and <b>Retail</b> lines of business. Switch the LOB filter to <b>All</b> or <b>Fuel</b>.</div></Card>
      </>
    );
  }
  const litres = fuelSales.reduce((s, f) => s + f.litres, 0);
  const fuelRev = fuelSales.reduce((s, f) => s + f.amount, 0);
  const nfRev = nonFuel.reduce((s, n) => s + n.cstoreSales + n.lubeSales + n.carwashSales + n.serviceSales, 0);
  const online = dispensers.filter((d) => d.status === 'Online').length;
  const alerts = recons.filter((x) => x.r.status !== 'PASS');

  return (
    <>
      <PageHeader code="E" title="Retail Operations — Fuel & Non-Fuel Retail Management" subtitle="LOB: Fuel · Retail — forecourt and dispensers, station wet-stock vs ATG, C-store, lube bay, carwash. Consolidates Navision/Namos and removes the EBS (OSA) dependency" weight="15%" />
      <div className="grid g5" style={{ marginBottom: 16 }}>
        <Kpi label="Fuel volume (25-Nov)" value={fmt(litres / 1000, 1)} unit="kL" delta={`${fmt(fuelSales.reduce((s, f) => s + f.transactions, 0))} transactions`} />
        <Kpi label="Fuel revenue" value={fmt(fuelRev / 1000, 1)} unit="k AED" delta="incl. VAT" />
        <Kpi label="Non-fuel revenue" value={fmt(nfRev / 1000, 1)} unit="k AED" delta={`${fmt((nfRev / (nfRev + fuelRev)) * 100, 1)}% of station revenue`} tone="good" />
        <Kpi label="Dispensers online" value={`${online}/${dispensers.length}`} delta={`${dispensers.length - online} need attention`} tone={online < dispensers.length ? 'warn' : 'good'} />
        <Kpi label="Wet-stock alerts" value={alerts.length} delta={`${alerts.filter((a) => a.r.status === 'FAIL').length} FAIL · ${alerts.filter((a) => a.r.status === 'WATCH').length} watch`} tone={alerts.some((a) => a.r.status === 'FAIL') ? 'bad' : 'warn'} />
      </div>
      <Tabs tabs={['E1 · Forecourt & Fuel Sales', 'E1 · Wet-stock Reconciliation', 'E2 · Non-Fuel (C-Store · Lube · Carwash)', 'Retail Integrations']}>
        {(t) =>
          t.includes('Forecourt') ? <ForecourtTab /> : t.includes('Wet-stock') ? <WetStockTab recons={recons} /> : t.includes('Non-Fuel') ? <NonFuelTab /> : <IntegrationsTab />
        }
      </Tabs>
    </>
  );
}

function ForecourtTab() {
  const rows = stations.map((s) => {
    const fs = fuelSales.filter((f) => f.stationId === s.id);
    const ds = dispensers.filter((d) => d.stationId === s.id);
    return { s, byProduct: Object.fromEntries(fs.map((f) => [f.product, f.litres])), litres: fs.reduce((a, f) => a + f.litres, 0), amount: fs.reduce((a, f) => a + f.amount, 0), tx: fs.reduce((a, f) => a + f.transactions, 0), online: ds.filter((d) => d.status === 'Online').length, total: ds.length };
  });
  const issues = dispensers.filter((d) => d.status !== 'Online' || Math.abs(d.lastCalibrationErrPct) > 0.28);
  return (
    <div className="stack">
      <div className="grid g-2-1">
        <Card title="Product-wise fuel sales by station (litres)" subtitle="From forecourt controller / POS via the station edge agent. Replaces the Namos end-of-day export" pad={false}>
          <div className="tbl-wrap">
            <table className="tbl">
              <thead><tr><th>Station</th>{fuelProducts.map((p) => <th key={p} className="right">{p}</th>)}<th className="right">Total L</th><th className="right">AED</th><th className="right">Txns</th><th>Dispensers</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.s.id}>
                    <td><span className="mono">{r.s.id}</span> <span className="small muted">{r.s.name}</span></td>
                    {fuelProducts.map((p) => <td key={p} className="right mono">{r.byProduct[p] ? fmt(r.byProduct[p]) : '—'}</td>)}
                    <td className="right mono"><b>{fmt(r.litres)}</b></td>
                    <td className="right mono">{fmt(r.amount)}</td>
                    <td className="right mono">{fmt(r.tx)}</td>
                    <td><Badge tone={r.online === r.total ? 'good' : 'warn'}>{`${r.online}/${r.total}`}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <Card title="Network litres by hour" subtitle="Business date 25-Nov-2026">
          <ResponsiveContainer width="100%" height={250}>
            <AreaChart data={hourlyLitres} margin={{ left: -10, right: 6, top: 6 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="hour" interval={5} tickLine={false} axisLine={false} />
              <YAxis tickLine={false} axisLine={false} width={50} />
              <Tooltip />
              <Area dataKey="litres" stroke="var(--brand-2)" fill="var(--brand-2)" fillOpacity={0.15} strokeWidth={2} isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
          <div className="small muted">Peaks at 07:00–09:00 and 17:00–19:00 drive the replenishment delivery windows in Module D.</div>
        </Card>
      </div>
      <Card title="Dispenser health" subtitle="Offline pumps, calibration due, and proving-can error above ±0.28% (legal limit ±0.5%)" pad={false}>
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr><th>Dispenser</th><th>Station</th><th>Grades</th><th className="right">Litres today</th><th className="right">Last proving error</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>
              {issues.map((d) => (
                <tr key={d.id}>
                  <td className="mono">{d.id}</td><td className="small">{stationName(d.stationId)}</td><td className="small">{d.grades.join(', ')}</td>
                  <td className="right mono">{fmt(d.litresToday)}</td>
                  <td className={`right mono ${Math.abs(d.lastCalibrationErrPct) > 0.28 ? 'tone-warn' : ''}`}>{d.lastCalibrationErrPct > 0 ? '+' : ''}{d.lastCalibrationErrPct.toFixed(2)}%</td>
                  <td><Badge tone={d.status === 'Offline' ? 'bad' : d.status === 'Online' ? 'good' : 'warn'}>{d.status}</Badge></td>
                  <td className="small">{d.status === 'Offline' ? 'Work order raised to maintenance' : d.status === 'Calibration due' ? 'Schedule proving test' : 'Monitor (within legal limit)'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function WetStockTab({ recons }: { recons: { stationId: string; product: string; r: ReturnType<typeof wetStockRecon> }[] }) {
  const [sel, setSel] = useState({ stationId: 'ST-1052', product: 'DSL' });
  const [actions, setActions] = useState<Record<string, string>>({});
  const cur = recons.find((x) => x.stationId === sel.stationId && x.product === sel.product)!;
  const key = `${sel.stationId}-${sel.product}`;
  const chart = cur.r.rows.map((r) => ({ date: r.date.slice(5), daily: r.variance, cumulative: r.cumVariance }));
  return (
    <div className="stack">
      <Card title="Network wet-stock status (14-day rolling)" subtitle="Test: |cumulative variance| > 1% of throughput + 130 gal (492 L) → FAIL; 5+ consecutive negative days → WATCH. Click a tank to inspect">
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr><th>Station</th>{['ULP95', 'ULP91', 'DSL'].map((p) => <th key={p}>{p}</th>)}</tr></thead>
            <tbody>
              {stations.map((s) => (
                <tr key={s.id}>
                  <td><span className="mono">{s.id}</span> <span className="small muted">{s.name}</span></td>
                  {['ULP95', 'ULP91', 'DSL'].map((p) => {
                    const x = recons.find((y) => y.stationId === s.id && y.product === p)!;
                    const on = sel.stationId === s.id && sel.product === p;
                    return (
                      <td key={p}>
                        <button className="btn sm" style={on ? { borderColor: 'var(--brand-2)', boxShadow: '0 0 0 2px var(--info-bg)' } : undefined} onClick={() => setSel({ stationId: s.id, product: p })}>
                          <Badge tone={x.r.status === 'PASS' ? 'good' : x.r.status === 'WATCH' ? 'warn' : 'bad'}>{x.r.status}</Badge>
                          <span className="mono">{x.r.cumVariance > 0 ? '+' : ''}{fmt(x.r.cumVariance)} L</span>
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <div className="grid g-2-1">
        <Card title={`${sel.stationId} ${stationName(sel.stationId)} — ${productByCode[sel.product].name}`} subtitle="Daily variance (bars) and cumulative variance (line) vs ± threshold, litres @15°C">
          <ResponsiveContainer width="100%" height={260}>
            <ComposedChart data={chart} margin={{ left: -6, right: 8, top: 6 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="date" tickLine={false} axisLine={false} />
              <YAxis tickLine={false} axisLine={false} width={54} domain={[-Math.ceil(Math.max(cur.r.threshold, Math.abs(cur.r.cumVariance)) * 1.15), Math.ceil(Math.max(cur.r.threshold, Math.abs(cur.r.cumVariance)) * 1.15)]} tickFormatter={(v: number) => fmt(v)} />
              <Tooltip />
              <ReferenceLine y={cur.r.threshold} stroke="var(--bad)" strokeDasharray="5 4" />
              <ReferenceLine y={-cur.r.threshold} stroke="var(--bad)" strokeDasharray="5 4" />
              <ReferenceLine y={0} stroke="var(--border-strong)" />
              <Bar dataKey="daily" name="Daily variance" barSize={14} radius={[3, 3, 0, 0]}>
                {chart.map((c, i) => <Cell key={i} fill={c.daily < 0 ? 'var(--bad)' : 'var(--good)'} fillOpacity={0.6} />)}
              </Bar>
              <Line dataKey="cumulative" name="Cumulative" stroke="var(--brand-2)" strokeWidth={2} dot={false} isAnimationActive={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </Card>
        <Card title="Diagnosis" actions={<Badge tone={cur.r.status === 'PASS' ? 'good' : cur.r.status === 'WATCH' ? 'warn' : 'bad'}>{cur.r.status}</Badge>}>
          <Stat label="14-day meter sales" value={`${fmt(cur.r.rows[cur.r.rows.length - 1].cumSales)} L`} />
          <Stat label="Cumulative variance" value={`${fmt(cur.r.cumVariance)} L (${cur.r.rows[cur.r.rows.length - 1].cumVariancePct}%)`} />
          <Stat label="Threshold (1% + 130 gal)" value={`± ${fmt(cur.r.threshold)} L`} />
          <Stat label="Consecutive negative days" value={cur.r.negativeStreak} />
          <div className={`alert ${cur.r.status === 'PASS' ? 'alert-good' : cur.r.status === 'WATCH' ? 'alert-warn' : 'alert-bad'} small`} style={{ marginTop: 10 }}>
            {cur.r.status !== 'PASS' && <AlertTriangle size={15} style={{ flex: 'none' }} />}
            <div>{cur.r.diagnosis}.</div>
          </div>
          {cur.r.status !== 'PASS' && (
            <div className="row" style={{ marginTop: 10 }}>
              {actions[key] ? <Badge tone="info">{actions[key]}</Badge> : (
                <>
                  <button className="btn primary sm" onClick={() => setActions((a) => ({ ...a, [key]: 'Investigation WO-' + (4100 + Object.keys(a).length) + ' opened' }))}>Open investigation</button>
                  {cur.r.status === 'FAIL' && <button className="btn sm" onClick={() => setActions((a) => ({ ...a, [key]: 'Tank isolated · deliveries paused in D' }))}>Isolate tank</button>}
                </>
              )}
            </div>
          )}
        </Card>
      </div>
      <Card title="Daily reconciliation (litres @15°C)" pad={false}>
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr><th>Date</th><th className="right">Opening (ATG)</th><th className="right">Deliveries</th><th className="right">Meter sales</th><th className="right">Book closing</th><th className="right">Closing (ATG)</th><th className="right">Variance</th><th className="right">% sales</th><th className="right">Cumulative</th></tr></thead>
            <tbody>
              {cur.r.rows.map((r) => (
                <tr key={r.date}>
                  <td className="mono">{r.date}</td>
                  <td className="right mono">{fmt(r.opening)}</td>
                  <td className="right mono">{r.deliveries ? fmt(r.deliveries) : '—'}</td>
                  <td className="right mono">{fmt(r.meterSales)}</td>
                  <td className="right mono">{fmt(r.bookClosing)}</td>
                  <td className="right mono">{fmt(r.closingAtg)}</td>
                  <td className={`right mono ${r.variance < 0 ? 'tone-bad' : 'tone-good'}`}>{r.variance > 0 ? '+' : ''}{fmt(r.variance)}</td>
                  <td className="right mono">{r.variancePct}%</td>
                  <td className="right mono">{fmt(r.cumVariance)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function NonFuelTab() {
  const total = nonFuel.reduce((s, n) => s + n.cstoreSales, 0);
  const cats = cstoreCategories.map((c) => ({ ...c, sales: Math.round(total * c.share) }));
  const [ordered, setOrdered] = useState<Record<string, boolean>>({});
  return (
    <div className="stack">
      <div className="grid g3">
        <Kpi label="C-store baskets" value={fmt(nonFuel.reduce((s, n) => s + n.baskets, 0))} delta={`Avg basket AED ${fmt(total / nonFuel.reduce((s, n) => s + n.baskets, 0), 2)}`} />
        <Kpi label="Lube bay jobs" value={fmt(nonFuel.reduce((s, n) => s + n.lubeJobs, 0))} delta={`AED ${fmt(nonFuel.reduce((s, n) => s + n.lubeSales, 0))}`} />
        <Kpi label="Car washes" value={fmt(nonFuel.reduce((s, n) => s + n.carwashes, 0))} delta={`AED ${fmt(nonFuel.reduce((s, n) => s + n.carwashSales, 0))}`} />
      </div>
      <div className="grid g-2-1">
        <Card title="Non-fuel performance by station (AED, 25-Nov)" pad={false}>
          <div className="tbl-wrap">
            <table className="tbl">
              <thead><tr><th>Station</th><th className="right"><ShoppingBasket size={12} /> C-store</th><th className="right">Baskets</th><th className="right"><Wrench size={12} /> Lube</th><th className="right"><Droplet size={12} /> Carwash</th><th className="right">Services</th><th>Fuel→store conversion</th></tr></thead>
              <tbody>
                {nonFuel.map((n) => {
                  const tx = fuelSales.filter((f) => f.stationId === n.stationId).reduce((a, f) => a + f.transactions, 0);
                  const conv = (n.baskets / tx) * 100;
                  return (
                    <tr key={n.stationId}>
                      <td><span className="mono">{n.stationId}</span> <span className="small muted">{stationName(n.stationId)}</span></td>
                      <td className="right mono">{fmt(n.cstoreSales)}</td>
                      <td className="right mono">{fmt(n.baskets)}</td>
                      <td className="right mono">{fmt(n.lubeSales)}</td>
                      <td className="right mono">{fmt(n.carwashSales)}</td>
                      <td className="right mono">{fmt(n.serviceSales)}</td>
                      <td style={{ minWidth: 120 }}><div className="row" style={{ gap: 6 }}><Progress value={conv * 2} tone={conv >= 30 ? 'good' : 'warn'} /><span className="mono small">{fmt(conv, 0)}%</span></div></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
        <Card title="C-store sales by category">
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={cats} layout="vertical" margin={{ left: 50, right: 12 }}>
              <CartesianGrid horizontal={false} />
              <XAxis type="number" tickLine={false} axisLine={false} />
              <YAxis type="category" dataKey="category" width={120} tickLine={false} axisLine={false} />
              <Tooltip />
              <Bar dataKey="sales" fill="var(--accent)" radius={[0, 4, 4, 0]} barSize={14} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>
      <Card title="C-store replenishment — ST-1047 Dubai Marina Walk" subtitle="Days on hand from POS velocity. Suggested orders go to the supplier through the procurement connector" pad={false}>
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr><th>SKU</th><th>Item</th><th>Category</th><th className="right">On hand</th><th className="right">Sold / day</th><th className="right">Days on hand</th><th>Supplier</th><th className="right">Suggested order</th><th></th></tr></thead>
            <tbody>
              {skus.map((k) => {
                const doh = k.onHand / k.dailyVelocity;
                const sugg = doh < 2 ? Math.ceil(k.dailyVelocity * 4 - k.onHand) : 0;
                return (
                  <tr key={k.sku}>
                    <td className="mono">{k.sku}</td><td>{k.name}</td><td className="small">{k.category}</td>
                    <td className="right mono">{k.onHand}</td><td className="right mono">{k.dailyVelocity}</td>
                    <td className={`right mono ${doh < 1 ? 'tone-bad' : doh < 2 ? 'tone-warn' : ''}`}>{fmt(doh, 1)}</td>
                    <td className="small">{k.supplier}</td>
                    <td className="right mono">{sugg || '—'}</td>
                    <td>{sugg > 0 && (ordered[k.sku] ? <Badge tone="good">PO sent</Badge> : <button className="btn sm" onClick={() => setOrdered((o) => ({ ...o, [k.sku]: true }))}>Order</button>)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function IntegrationsTab() {
  const legacy = retailIntegrations.reduce((s, i) => s + i.legacyLinks, 0);
  return (
    <div className="stack">
      <div className="grid g3">
        <Kpi label="Legacy retail point-to-point links" value={legacy} delta="Across Navision, Namos, EBS OSA and partner portals" tone="bad" />
        <Kpi label="Target: managed connectors" value={retailIntegrations.length} delta="One per partner class, all on the event backbone" tone="good" />
        <Kpi label="Retail back-office apps" value="2 → 0" delta="Navision and Namos absorbed into Modules E and F" tone="good" />
      </div>
      <Card title={<span className="row"><Plug size={16} /> The 5 retail integrations: before and after</span>} pad={false}>
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr><th>Integration</th><th>Covers</th><th className="right">Legacy links</th><th>Legacy pattern</th><th>Target connector</th><th>Events published</th></tr></thead>
            <tbody>
              {retailIntegrations.map((i) => (
                <tr key={i.name}>
                  <td><b>{i.name}</b></td><td className="small">{i.examples}</td><td className="right mono">{i.legacyLinks}</td>
                  <td className="small muted">{i.legacyPattern}</td><td className="small">{i.target}</td><td className="mono small">{i.events}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <div className="alert alert-info small"><Fuel size={15} style={{ flex: 'none' }} /><div>Each station runs a small <b>edge agent</b> that buffers forecourt, POS and ATG data for up to 72 hours when the WAN is down. Pumps and tills keep trading offline, and the agent replays events in order when the link returns.</div></div>
    </div>
  );
}
