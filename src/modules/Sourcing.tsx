import { useMemo, useState } from 'react';
import { Bar, CartesianGrid, ComposedChart, Line, LineChart, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from 'recharts';
import { CheckCircle2, FileSignature, Plus, Trash2, AlertTriangle } from 'lucide-react';
import { PageHeader, Card, Kpi, Badge, Tabs, Field, NumInput, Stat, Progress, fmt, fmtUsd } from '../components/ui';
import { useStore } from '../data/store';
import { contracts as seedContracts, indexQuotes, indexNames, capacityPlan, voyages as seedVoyages, products, type Contract, type LOB, type Voyage } from '../data/seed';
import { evaluateFormula, selectWindow, type PricingFormula, type PricingWindow } from '../engines/pricing';
import { capacityGaps } from '../engines/transfer';
import { calculateLaytime } from '../engines/laytime';

export default function Sourcing() {
  const { lob } = useStore();
  const [contracts, setContracts] = useState<Contract[]>(seedContracts);
  const visible = contracts.filter((c) => lob === 'All' || c.lob === lob);
  const active = visible.filter((c) => c.status !== 'Draft');
  const buyQty = active.filter((c) => c.direction === 'Buy').reduce((s, c) => s + c.annualQtyMt, 0);
  const exposure = visible.reduce((s, c) => s + c.exposureUsd, 0);
  const demurrageOpen = seedVoyages
    .map((v) => calculateLaytime({ ...v, noticeHours: 6, despatchPctOfDemurrage: 0 }).demurrage)
    .reduce((a, b) => a + b, 0);

  return (
    <>
      <PageHeader
        code="A"
        title="Sourcing — Contract, Formula Pricing & Capacity Planning"
        subtitle="LOB: Fuel · LPG · Aviation — replaces Oracle EBS (OSA) commercial workflows and Excel pricing/demurrage sheets"
        weight="20%"
      />
      <div className="grid g4" style={{ marginBottom: 16 }}>
        <Kpi label="Active contracts & deals" value={active.length} delta={`${visible.filter((c) => c.status === 'Pending Approval' || c.status === 'Draft').length} awaiting approval`} tone="warn" />
        <Kpi label="Contracted supply (annual)" value={fmt(buyQty / 1000)} unit="kMT" delta="87% lifted YTD on term" tone="good" />
        <Kpi label="Counterparty credit exposure" value={fmtUsd(exposure / 1e6, 1)} unit="M" delta="All within limits" tone="good" />
        <Kpi label="Demurrage under management" value={fmtUsd(demurrageOpen / 1000, 0)} unit="k" delta="1 claim at time-bar risk" tone="bad" />
      </div>
      <Tabs tabs={['Contracts & Deals', 'Formula Pricing Engine', 'Capacity Planning', 'Demurrage & Additional Cost']}>
        {(t) =>
          t === 'Contracts & Deals' ? (
            <ContractsTab contracts={visible} onUpdate={(c) => setContracts((cs) => cs.map((x) => (x.id === c.id ? c : x)))} />
          ) : t === 'Formula Pricing Engine' ? (
            <PricingTab />
          ) : t === 'Capacity Planning' ? (
            <CapacityTab lob={lob} />
          ) : (
            <DemurrageTab />
          )
        }
      </Tabs>
    </>
  );
}

function ContractsTab({ contracts, onUpdate }: { contracts: Contract[]; onUpdate: (c: Contract) => void }) {
  const [sel, setSel] = useState<string>(contracts[0]?.id ?? '');
  const c = contracts.find((x) => x.id === sel) ?? contracts[0];
  return (
    <div className="grid g-2-1">
      <Card title="Contract & deal register" subtitle="Term, spot, exchange and partner agreements — single source of truth" pad={false}>
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>ID</th><th>Counterparty</th><th>Type</th><th>Product</th><th>B/S</th><th className="right">Qty (MT)</th><th>Lifted</th><th>Status</th>
              </tr>
            </thead>
            <tbody>
              {contracts.map((x) => (
                <tr key={x.id} className={`clickable ${x.id === c?.id ? 'sel' : ''}`} onClick={() => setSel(x.id)}>
                  <td className="mono">{x.id}</td>
                  <td>{x.counterparty}</td>
                  <td>{x.type}</td>
                  <td>{x.product}</td>
                  <td>{x.direction}</td>
                  <td className="right mono">{fmt(x.annualQtyMt)}</td>
                  <td style={{ minWidth: 90 }}><Progress value={(x.liftedMt / x.annualQtyMt) * 100} tone={x.liftedMt / x.annualQtyMt > 0.85 ? 'good' : 'info'} /></td>
                  <td><Badge>{x.status}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      {c && (
        <Card
          title={<span className="row"><FileSignature size={16} /> {c.id}</span>}
          subtitle={`${c.counterparty} · ${c.incoterm}`}
          actions={<Badge>{c.status}</Badge>}
        >
          <div className="formula" style={{ marginBottom: 12 }}>{c.formula}</div>
          <Stat label="Line of business" value={c.lob} />
          <Stat label="Tenor" value={`${c.start} → ${c.end}`} />
          <Stat label="Annual quantity" value={`${fmt(c.annualQtyMt)} MT`} />
          <Stat label="Lifted to date" value={`${fmt(c.liftedMt)} MT (${fmt((c.liftedMt / c.annualQtyMt) * 100, 1)}%)`} />
          <Stat label="Credit limit" value={fmtUsd(c.creditLimitUsd)} />
          <Stat label="Current exposure" value={fmtUsd(c.exposureUsd)} />
          <div style={{ margin: '10px 0 4px' }} className="small muted">Credit utilisation</div>
          <Progress value={(c.exposureUsd / c.creditLimitUsd) * 100} tone={c.exposureUsd / c.creditLimitUsd > 0.75 ? 'warn' : 'good'} />
          <div className="small muted" style={{ marginTop: 14 }}>Approval workflow (Delegation of Authority)</div>
          <ol className="small" style={{ paddingLeft: 18, margin: '6px 0 12px' }}>
            <li>Trader capture ✓</li>
            <li>Risk & credit check {c.status === 'Draft' ? '…' : '✓'}</li>
            <li>Commercial manager approval {c.status === 'Pending Approval' || c.status === 'Draft' ? '…' : '✓'}</li>
            <li>Purchase agreement created in Oracle Fusion {c.status === 'Active' || c.status === 'Expiring' ? '✓' : '—'}</li>
          </ol>
          <div className="row">
            {c.status === 'Draft' && (
              <button className="btn primary" onClick={() => onUpdate({ ...c, status: 'Pending Approval' })}>Submit for approval</button>
            )}
            {c.status === 'Pending Approval' && (
              <button className="btn primary" onClick={() => onUpdate({ ...c, status: 'Active', exposureUsd: Math.round(c.annualQtyMt * 760) })}>
                <CheckCircle2 size={15} /> Approve & sync to Fusion
              </button>
            )}
            {c.status === 'Expiring' && <button className="btn" onClick={() => onUpdate({ ...c, status: 'Draft', id: c.id.replace('2026', '2027'), liftedMt: 0, exposureUsd: 0, start: '2027-01-01', end: '2027-12-31' })}>Draft renewal</button>}
          </div>
        </Card>
      )}
    </div>
  );
}

const presets: { label: string; f: PricingFormula; ref: string }[] = [
  { label: 'CT-2026-0012 · ULP95 CFR Jebel Ali', ref: '2026-11-15', f: { terms: [{ index: 'Platts Gasoline 95 FOB AG', weight: 1 }], window: 'BL_5', differential: 14.5, freight: 11.8, insurancePct: 0.05, otherAdders: 2.4, densityKgM3: 742, fxRate: 3.6725, dutyPerLitre: 0, vatPct: 5 } },
  { label: 'CT-2026-0015 · Diesel FOB Ruwais', ref: '2026-11-18', f: { terms: [{ index: 'Platts Gasoil 10ppm FOB AG', weight: 1 }], window: 'MONTH_AVG', differential: 9.75, freight: 6.2, insurancePct: 0.05, otherAdders: 1.9, densityKgM3: 836, fxRate: 3.6725, dutyPerLitre: 0, vatPct: 5 } },
  { label: 'CT-2026-0021 · Jet A-1 CIF Fujairah', ref: '2026-11-10', f: { terms: [{ index: 'Platts Jet Kero FOB AG', weight: 1 }], window: 'BL_5', differential: 18, freight: 9.4, insurancePct: 0.06, otherAdders: 3.1, densityKgM3: 798, fxRate: 3.6725, dutyPerLitre: 0, vatPct: 5 } },
  { label: 'CT-2026-0027 · LPG blend (CP-linked)', ref: '2026-11-03', f: { terms: [{ index: 'Saudi Aramco CP Propane', weight: 0.4 }, { index: 'Argus Far East Index Propane', weight: 0.6 }], window: 'MONTH_AVG', differential: 42, freight: 28, insurancePct: 0.08, otherAdders: 4, densityKgM3: 540, fxRate: 3.6725, dutyPerLitre: 0, vatPct: 5 } },
];

function PricingTab() {
  const [pi, setPi] = useState(0);
  const [f, setF] = useState<PricingFormula>(presets[0].f);
  const [ref, setRef] = useState(presets[0].ref);
  const set = <K extends keyof PricingFormula>(k: K, v: PricingFormula[K]) => setF((x) => ({ ...x, [k]: v }));
  const r = useMemo(() => evaluateFormula(f, indexQuotes, ref), [f, ref]);
  const primary = f.terms[0].index;
  const win = selectWindow(indexQuotes[primary], ref, f.window);
  const chart = indexQuotes[primary].map((q) => ({ date: q.date.slice(5), value: q.value }));

  return (
    <div className="grid g-1-2">
      <Card title="Formula builder" subtitle="Index-linked, version-controlled pricing terms">
        <div className="stack" style={{ gap: 10 }}>
          <Field label="Load preset from contract">
            <select className="input" value={pi} onChange={(e) => { const i = +e.target.value; setPi(i); setF(presets[i].f); setRef(presets[i].ref); }}>
              {presets.map((p, i) => <option key={p.label} value={i}>{p.label}</option>)}
            </select>
          </Field>
          {f.terms.map((t, i) => (
            <div className="grid g-2-1" key={i} style={{ gap: 8 }}>
              <Field label={`Benchmark index ${f.terms.length > 1 ? i + 1 : ''}`}>
                <select className="input" value={t.index} onChange={(e) => set('terms', f.terms.map((x, j) => (j === i ? { ...x, index: e.target.value } : x)))}>
                  {indexNames.map((n) => <option key={n}>{n}</option>)}
                </select>
              </Field>
              <Field label="Weight"><NumInput value={t.weight} step={0.1} onChange={(v) => set('terms', f.terms.map((x, j) => (j === i ? { ...x, weight: v } : x)))} /></Field>
            </div>
          ))}
          <div className="grid g2" style={{ gap: 8 }}>
            <Field label="Pricing window">
              <select className="input" value={f.window} onChange={(e) => set('window', e.target.value as PricingWindow)}>
                <option value="BL_5">B/L ±2 (5 quotes)</option>
                <option value="MONTH_AVG">Calendar month avg</option>
                <option value="PRIOR_WEEK">Prior week (5 quotes)</option>
              </select>
            </Field>
            <Field label="B/L / pricing date"><input type="date" className="input" value={ref} min="2026-10-01" max="2026-11-25" onChange={(e) => setRef(e.target.value)} /></Field>
            <Field label="Differential ($/MT)"><NumInput value={f.differential} step={0.25} onChange={(v) => set('differential', v)} /></Field>
            <Field label="Freight ($/MT)"><NumInput value={f.freight} step={0.1} onChange={(v) => set('freight', v)} /></Field>
            <Field label="Insurance (% CFR)"><NumInput value={f.insurancePct} step={0.01} onChange={(v) => set('insurancePct', v)} /></Field>
            <Field label="Other adders ($/MT)"><NumInput value={f.otherAdders} step={0.1} onChange={(v) => set('otherAdders', v)} /></Field>
            <Field label="Density @15°C (kg/m³)"><NumInput value={f.densityKgM3} onChange={(v) => set('densityKgM3', v)} /></Field>
            <Field label="FX (AED per USD)"><NumInput value={f.fxRate} step={0.0001} onChange={(v) => set('fxRate', v)} /></Field>
            <Field label="Duty / excise (AED/L)"><NumInput value={f.dutyPerLitre} step={0.01} onChange={(v) => set('dutyPerLitre', v)} /></Field>
            <Field label="VAT %"><NumInput value={f.vatPct} onChange={(v) => set('vatPct', v)} /></Field>
          </div>
        </div>
      </Card>
      <div className="stack">
        <Card title={primary} subtitle={`Daily assessments (USD/MT) · shaded = ${win.length} quotes in pricing window`}>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={chart} margin={{ left: -10, right: 8, top: 6 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="date" interval={6} tickLine={false} axisLine={false} />
              <YAxis domain={['auto', 'auto']} tickLine={false} axisLine={false} width={50} />
              <Tooltip />
              {win.length > 0 && <ReferenceArea x1={win[0].date.slice(5)} x2={win[win.length - 1].date.slice(5)} fill="var(--brand-2)" fillOpacity={0.12} />}
              <Line dataKey="value" stroke="var(--brand-2)" strokeWidth={2} dot={false} name="USD/MT" />
            </LineChart>
          </ResponsiveContainer>
        </Card>
        <div className="grid g2">
          <Card title="Price build-up (USD/MT)">
            <div className="formula" style={{ marginBottom: 10 }}>
              P = Σ(<span className="tok">avg(Index)</span> × w) + <span className="tok">diff</span> + <span className="tok">freight</span> + <span className="tok">ins</span> + <span className="tok">adders</span>
            </div>
            {r.indexAverages.map((a) => (
              <Stat key={a.index} label={`${a.index.replace('Platts ', '')} (${a.quotesUsed}q × ${a.weight})`} value={fmt(a.average, 2)} />
            ))}
            <Stat label="Blended index" value={fmt(r.blendedIndex, 2)} />
            <Stat label="+ Differential → FOB" value={fmt(r.fob, 2)} />
            <Stat label="+ Freight → CFR" value={fmt(r.cfr, 2)} />
            <Stat label="+ Insurance" value={fmt(r.insurance, 2)} />
            <Stat label="Landed cost (CIF + adders)" value={fmtUsd(r.cif, 2)} strong />
          </Card>
          <Card title="Unit conversion & tax">
            <Stat label="USD / bbl" value={fmt(r.usdPerBbl, 2)} />
            <Stat label="USD / litre" value={fmt(r.usdPerLitre, 4)} />
            <Stat label="AED / litre (ex-tax)" value={fmt(r.localPerLitreExTax, 4)} />
            <Stat label="Duty / excise" value={fmt(r.duty, 4)} />
            <Stat label={`VAT ${f.vatPct}%`} value={fmt(r.vat, 4)} />
            <Stat label="AED / litre (incl. tax)" value={fmt(r.localPerLitreIncTax, 4)} strong />
            <div className="alert alert-info small" style={{ marginTop: 12 }}>
              Provisional invoice auto-generated at B/L; final invoice re-priced when the window closes and posted to Oracle Fusion AP.
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

function CapacityTab({ lob }: { lob: LOB | 'All' }) {
  const [sel, setSel] = useState<LOB>(lob === 'All' ? 'Fuel' : lob);
  const rows = capacityPlan[sel];
  const gaps = capacityGaps(rows);
  const data = rows.map((r, i) => ({ ...r, gap: gaps[i].gap }));
  return (
    <div className="stack">
      <Card
        title="Supply vs demand balance (kMT / month)"
        subtitle="Demand forecast from retail, B2B and aviation channels vs contracted term supply and storage ceiling"
        actions={
          <div className="seg">
            {(['Fuel', 'LPG', 'Aviation'] as LOB[]).map((l) => (
              <button key={l} className={sel === l ? 'on' : ''} onClick={() => setSel(l)}>{l}</button>
            ))}
          </div>
        }
      >
        <ResponsiveContainer width="100%" height={280}>
          <ComposedChart data={data} margin={{ left: -10, right: 8, top: 6 }}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="month" tickLine={false} axisLine={false} />
            <YAxis tickLine={false} axisLine={false} width={50} />
            <Tooltip />
            <Legend iconType="square" wrapperStyle={{ fontSize: 12 }} />
            <Bar dataKey="contracted" name="Contracted supply" fill="var(--brand-2)" radius={[4, 4, 0, 0]} barSize={26} />
            <Bar dataKey="demand" name="Forecast demand" fill="var(--accent)" radius={[4, 4, 0, 0]} barSize={26} />
            <Line dataKey="storageCapacity" name="Storage ceiling" stroke="var(--bad)" strokeDasharray="5 4" dot={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </Card>
      <Card title="Gap analysis & recommended actions" pad={false}>
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr><th>Month</th><th className="right">Demand</th><th className="right">Contracted</th><th className="right">Gap</th><th className="right">Coverage</th><th>Recommendation</th><th></th></tr></thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.month}>
                  <td>{r.month}</td>
                  <td className="right mono">{r.demand}</td>
                  <td className="right mono">{r.contracted}</td>
                  <td className={`right mono ${gaps[i].gap < 0 ? 'tone-bad' : ''}`}>{gaps[i].gap > 0 ? '+' : ''}{gaps[i].gap}</td>
                  <td className="right mono">{gaps[i].coveragePct}%</td>
                  <td><Badge>{gaps[i].action}</Badge> <span className="small muted">{gaps[i].action === 'SPOT_BUY' ? `Tender ~${-gaps[i].gap} kMT spot` : gaps[i].action === 'RESELL_OR_STORE' ? 'Defer cargo or use leased storage' : 'No action'}</span></td>
                  <td>{gaps[i].action === 'SPOT_BUY' && <button className="btn sm"><Plus size={13} /> Spot RFQ</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function DemurrageTab() {
  const [voyages, setVoyages] = useState<Voyage[]>(seedVoyages);
  const [sel, setSel] = useState(voyages[0].id);
  const v = voyages.find((x) => x.id === sel)!;
  const calc = (x: Voyage) => calculateLaytime({ ...x, noticeHours: 6, despatchPctOfDemurrage: 50 });
  const r = calc(v);
  const extra = v.additionalCosts.reduce((s, c) => s + c.amount, 0);
  const update = (nv: Voyage) => setVoyages((vs) => vs.map((x) => (x.id === nv.id ? nv : x)));
  const prod = products.find((p) => p.code === v.product);

  return (
    <div className="stack">
      {voyages.filter((x) => x.daysToTimeBar < 35).map((x) => (
        <div key={x.id} className={`alert ${x.daysToTimeBar < 15 ? 'alert-bad' : 'alert-warn'}`}>
          <AlertTriangle size={16} />
          <div><b>{x.id} · {x.vessel}</b> — claim must be submitted with full documentation within <b>{x.daysToTimeBar} days</b> (90-day time bar). Status: {x.claimStatus}.</div>
        </div>
      ))}
      <div className="grid g-2-1">
        <Card title="Voyage claims register" pad={false}>
          <div className="tbl-wrap">
            <table className="tbl">
              <thead><tr><th>Voyage</th><th>Vessel</th><th>Port</th><th className="right">Used (h)</th><th className="right">Allowed</th><th className="right">Demurrage</th><th className="right">Add. cost</th><th>Claim</th></tr></thead>
              <tbody>
                {voyages.map((x) => {
                  const c = calc(x);
                  return (
                    <tr key={x.id} className={`clickable ${x.id === sel ? 'sel' : ''}`} onClick={() => setSel(x.id)}>
                      <td className="mono">{x.id}</td><td>{x.vessel}</td><td>{x.port}</td>
                      <td className="right mono">{fmt(c.usedHours, 1)}</td>
                      <td className="right mono">{x.allowedLaytimeHours}</td>
                      <td className={`right mono ${c.demurrage > 0 ? 'tone-bad' : 'tone-good'}`}>{c.demurrage > 0 ? fmtUsd(c.demurrage) : c.despatch > 0 ? `(${fmtUsd(c.despatch)} desp.)` : '—'}</td>
                      <td className="right mono">{fmtUsd(x.additionalCosts.reduce((s, a) => s + a.amount, 0))}</td>
                      <td><Badge>{x.claimStatus}</Badge></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
        <Card title={`Laytime statement — ${v.vessel}`} subtitle={`${v.port} · ${prod?.name} · ${v.contractId}`}>
          <Stat label="NOR tendered" value={v.norTendered.replace('T', ' ').slice(0, 16)} />
          <Stat label="All fast" value={v.allFast.replace('T', ' ').slice(0, 16)} />
          <Stat label="Laytime commenced (NOR+6h / all fast)" value={r.commenced.replace('T', ' ').slice(0, 16)} />
          <Stat label="Hoses disconnected" value={v.hosesOff.replace('T', ' ').slice(0, 16)} />
          <Stat label="Gross time" value={`${fmt(r.grossHours, 2)} h`} />
          <Stat label="Less exclusions" value={`−${fmt(r.excludedHours, 2)} h`} />
          <Stat label="Time used / allowed" value={`${fmt(r.usedHours, 2)} / ${v.allowedLaytimeHours} h`} />
          <Stat label={`Rate ${fmtUsd(v.demurrageRatePerDay)}/day pro rata`} value={r.timeOnDemurrage ? `${fmt(r.excessHours, 2)} h on demurrage` : 'Within laytime'} />
          <Stat label="Demurrage claim" value={fmtUsd(r.demurrage, 2)} strong />
          <div className="small muted" style={{ margin: '12px 0 6px' }}>Excluded periods (SOF events)</div>
          {v.exclusions.map((e, i) => (
            <div className="row between small" key={i} style={{ padding: '3px 0' }}>
              <span>{e.label}</span>
              <span className="row"><span className="mono">{e.hours} h</span>
                <button className="icon-btn" aria-label="Remove exclusion" onClick={() => update({ ...v, exclusions: v.exclusions.filter((_, j) => j !== i) })}><Trash2 size={13} /></button>
              </span>
            </div>
          ))}
          <button className="btn sm" style={{ marginTop: 6 }} onClick={() => update({ ...v, exclusions: [...v.exclusions, { label: 'Shore-side delay (terminal)', hours: 4 }] })}><Plus size={13} /> Add 4h shore delay</button>
          <div className="small muted" style={{ margin: '14px 0 4px' }}>Additional costs</div>
          {v.additionalCosts.length === 0 && <div className="small muted">None recorded</div>}
          {v.additionalCosts.map((a) => <Stat key={a.label} label={a.label} value={fmtUsd(a.amount)} />)}
          <Stat label="Total claim value" value={fmtUsd(r.demurrage + extra, 2)} strong />
          <div className="row" style={{ marginTop: 12 }}>
            {(v.claimStatus === 'Draft' || v.claimStatus === 'Time-barred risk') && (
              <button className="btn primary" onClick={() => update({ ...v, claimStatus: 'Submitted' })}>Submit claim to counterparty</button>
            )}
            {v.claimStatus === 'Disputed' && <button className="btn" onClick={() => update({ ...v, claimStatus: 'Agreed' })}>Accept counter-offer</button>}
            {v.claimStatus === 'Agreed' && <span className="small tone-good">✓ Accrual posted to Oracle Fusion</span>}
          </div>
        </Card>
      </div>
    </div>
  );
}

