import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, CheckCircle2, Landmark, Send } from 'lucide-react';
import { PageHeader, Card, Kpi, Badge, Tabs, Stat, fmt } from '../components/ui';
import { useStore } from '../data/store';
import { stations } from '../data/seed';
import { shifts, posBatches, settlements, accountMap, cashConversion, BUSINESS_DATE } from '../data/retail';
import { closeShift, matchSettlements, buildShiftJournal, type ShiftCloseResult, type MatchResult } from '../engines/cash';

const stationName = (id: string) => stations.find((s) => s.id === id)?.name ?? id;
const aed = (n: number) => 'AED ' + fmt(n, 2);

export default function Revenue() {
  const { lob } = useStore();
  const closes = useMemo(() => Object.fromEntries(shifts.map((s) => [s.stationId, closeShift(s.tenders)])), []);
  const match = useMemo(() => matchSettlements(posBatches, settlements), []);
  const [approved, setApproved] = useState<Record<string, string>>({});
  const [posted, setPosted] = useState<Record<string, string>>({});
  const [resolved, setResolved] = useState<Record<string, string>>({});

  if (lob === 'LPG' || lob === 'Aviation') {
    return (
      <>
        <PageHeader code="F" title="Bank & Revenue Realisation" subtitle="LOB: Fuel · Retail" weight="15%" />
        <Card><div className="empty muted">Module F is scoped to the <b>Fuel</b> and <b>Retail</b> lines of business. Switch the LOB filter to <b>All</b> or <b>Fuel</b>.</div></Card>
      </>
    );
  }

  const gross = Object.values(closes).reduce((s, c) => s + c.expectedTotal, 0);
  const auto = Object.values(closes).filter((c) => c.autoClose).length;
  const matched = match.results.filter((r) => r.status === 'Matched').length;
  const exceptionCount = Object.values(closes).filter((c) => !c.autoClose).length + match.results.filter((r) => r.status !== 'Matched').length + match.orphanSettlements.length;
  const openExceptions = exceptionCount - Object.keys(resolved).length - Object.keys(approved).length;

  return (
    <>
      <PageHeader code="F" title="Bank & Revenue Realisation — Automated Cash Collection & Reconciliation" subtitle="LOB: Fuel · Retail — shift close, multi-tender and bank settlement matching, GL sub-ledger posting to Oracle Fusion (no EBS OSA)" weight="15%" />
      <div className="grid g5" style={{ marginBottom: 16 }}>
        <Kpi label="Shift B takings (25-Nov)" value={fmt(gross / 1000, 1)} unit="k AED" delta={`${shifts.length} stations`} />
        <Kpi label="Shifts auto-closed" value={`${auto}/${shifts.length}`} delta="No cashier or supervisor touch" tone="good" />
        <Kpi label="Settlement auto-match" value={fmt((matched / match.results.length) * 100, 0)} unit="%" delta={`${matched} of ${match.results.length} batches`} tone={matched / match.results.length > 0.85 ? 'good' : 'warn'} />
        <Kpi label="Open exceptions" value={Math.max(0, openExceptions)} delta="Short/over · fees · unsettled" tone={openExceptions > 0 ? 'bad' : 'good'} />
        <Kpi label="Journals posted to Fusion" value={`${Object.keys(posted).length}/${shifts.length}`} delta="Station sub-ledgers" tone={Object.keys(posted).length === shifts.length ? 'good' : 'neutral'} />
      </div>
      <Tabs tabs={['Shift Close', 'Settlement Reconciliation', 'GL Sub-ledger & Posting', 'Cash Cycle & Reporting']}>
        {(t) =>
          t === 'Shift Close' ? (
            <ShiftTab closes={closes} approved={approved} onApprove={(id, reason) => setApproved((a) => ({ ...a, [id]: reason }))} />
          ) : t === 'Settlement Reconciliation' ? (
            <SettlementTab results={match.results} orphans={match.orphanSettlements} resolved={resolved} onResolve={(ref, how) => setResolved((r) => ({ ...r, [ref]: how }))} />
          ) : t === 'GL Sub-ledger & Posting' ? (
            <GlTab closes={closes} approved={approved} posted={posted} onPost={(ids) => setPosted((p) => ({ ...p, ...Object.fromEntries(ids.map((id, i) => [id, `JE-RTL-1125-${String(Object.keys(p).length + i + 1).padStart(3, '0')}`])) }))} />
          ) : (
            <ReportingTab closes={closes} />
          )
        }
      </Tabs>
    </>
  );
}

function ShiftTab({ closes, approved, onApprove }: { closes: Record<string, ShiftCloseResult>; approved: Record<string, string>; onApprove: (id: string, reason: string) => void }) {
  const [sel, setSel] = useState('ST-1047');
  const c = closes[sel];
  const sh = shifts.find((s) => s.stationId === sel)!;
  return (
    <div className="grid g-1-2">
      <Card title="Shift B close status" subtitle="Expected (POS) vs declared (cash count, EFT batch, partner)" pad={false}>
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr><th>Station</th><th className="right">Takings</th><th className="right">Variance</th><th>Status</th></tr></thead>
            <tbody>
              {shifts.map((s) => {
                const x = closes[s.stationId];
                return (
                  <tr key={s.stationId} className={`clickable ${s.stationId === sel ? 'sel' : ''}`} onClick={() => setSel(s.stationId)}>
                    <td title={stationName(s.stationId)}><span className="mono">{s.stationId}</span></td>
                    <td className="right mono">{fmt(x.expectedTotal, 0)}</td>
                    <td className={`right mono ${x.variance < 0 ? 'tone-bad' : x.variance > 0 ? 'tone-warn' : ''}`}>{x.variance ? fmt(x.variance, 2) : '0.00'}</td>
                    <td>{x.autoClose ? <Badge tone="good">Auto-closed</Badge> : approved[s.stationId] ? <Badge tone="info">Approved</Badge> : <Badge tone="bad">Exception</Badge>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
      <Card title={`${sel} ${stationName(sel)} · Shift ${sh.shift}`} subtitle={`Cashier ${sh.cashier} · cash tolerance ±AED 10 · electronic tenders must balance exactly`} actions={c.autoClose ? <Badge tone="good">Auto-closed</Badge> : approved[sel] ? <Badge tone="info">Approved</Badge> : <Badge tone="bad">Needs review</Badge>}>
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr><th>Tender</th><th className="right">Expected (POS)</th><th className="right">Declared</th><th className="right">Variance</th><th>Result</th></tr></thead>
            <tbody>
              {c.lines.map((l) => (
                <tr key={l.tender}>
                  <td>{l.tender}</td>
                  <td className="right mono">{fmt(l.expected, 2)}</td>
                  <td className="right mono">{fmt(l.declared, 2)}</td>
                  <td className={`right mono ${l.variance < 0 ? 'tone-bad' : l.variance > 0 ? 'tone-warn' : ''}`}>{fmt(l.variance, 2)}</td>
                  <td><Badge tone={l.status === 'Balanced' ? 'good' : l.status === 'Short' ? 'bad' : 'warn'}>{l.status}</Badge></td>
                </tr>
              ))}
              <tr>
                <td><b>Total</b></td><td className="right mono"><b>{fmt(c.expectedTotal, 2)}</b></td><td className="right mono"><b>{fmt(c.declaredTotal, 2)}</b></td>
                <td className={`right mono ${c.variance < 0 ? 'tone-bad' : ''}`}><b>{fmt(c.variance, 2)}</b></td><td />
              </tr>
            </tbody>
          </table>
        </div>
        {!c.autoClose && !approved[sel] && (
          <>
            <div className="alert alert-warn small" style={{ marginTop: 12 }}>
              <AlertTriangle size={15} style={{ flex: 'none' }} />
              <div>
                {c.lines.find((l) => l.tender === 'Bank Card' && l.status !== 'Balanced')
                  ? 'The EFT terminal batch is lower than POS card sales. This usually means offline card transactions that were not uploaded. Re-push the terminal batch or raise a chargeback check.'
                  : c.variance < 0
                    ? 'The cash count is short of POS cash sales. Recount, check the safe drops, then approve with a reason. The shortage posts to Cash Over/Short and is recovered from the cashier under policy.'
                    : 'The cash count is over POS cash sales. Check for unrecorded sales or a wrong tender selection.'}
              </div>
            </div>
            <div className="row" style={{ marginTop: 10 }}>
              <button className="btn primary sm" onClick={() => onApprove(sel, 'Supervisor approved after recount')}><CheckCircle2 size={14} /> Approve after recount</button>
              <button className="btn sm" onClick={() => onApprove(sel, 'Escalated to area manager')}>Escalate</button>
            </div>
          </>
        )}
        {approved[sel] && <div className="small muted" style={{ marginTop: 10 }}>✓ {approved[sel]}. The variance posts to 6150-Cash Over/Short.</div>}
      </Card>
    </div>
  );
}

function SettlementTab({ results, orphans, resolved, onResolve }: { results: MatchResult[]; orphans: typeof settlements; resolved: Record<string, string>; onResolve: (ref: string, how: string) => void }) {
  const [filter, setFilter] = useState<'Exceptions' | 'All'>('Exceptions');
  const list = results.filter((r) => filter === 'All' || r.status !== 'Matched');
  const net = settlements.reduce((s, x) => s + x.net, 0);
  const fees = settlements.reduce((s, x) => s + x.fee, 0);
  return (
    <div className="stack">
      <div className="grid g4">
        <Kpi label="Settlement files received" value={new Set(settlements.map((s) => s.source)).size} delta="Acquirer, fleet card, mobility app" />
        <Kpi label="Net credited to bank" value={fmt(net / 1000, 1)} unit="k AED" delta="Value date 26-Nov" />
        <Kpi label="Fees deducted (MDR)" value={fmt(fees, 0)} unit="AED" delta={`${fmt((fees / (net + fees)) * 100, 2)}% blended`} />
        <Kpi label="Recoverable over-charges" value={fmt(results.filter((r) => r.status === 'Fee Variance').reduce((s, r) => s + Math.abs(r.difference), 0), 2)} unit="AED" delta="Fee above contracted MDR" tone="warn" />
      </div>
      <Card
        title="POS batch ↔ settlement matching"
        subtitle="Match key: batch reference. Gross must agree to 0.01. Fee must be within AED 1 of the contracted MDR"
        actions={<div className="seg">{(['Exceptions', 'All'] as const).map((f) => <button key={f} className={filter === f ? 'on' : ''} onClick={() => setFilter(f)}>{f}</button>)}</div>}
        pad={false}
      >
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr><th>Batch ref</th><th>Station</th><th>Tender</th><th className="right">POS gross</th><th className="right">Settled gross</th><th className="right">Fee exp. / act.</th><th className="right">Net</th><th>Status</th><th>Resolution</th></tr></thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.ref}>
                  <td className="mono">{r.ref}</td><td className="mono">{r.stationId}</td><td>{r.tender}</td>
                  <td className="right mono">{fmt(r.gross, 2)}</td>
                  <td className="right mono">{r.settledGross !== null ? fmt(r.settledGross, 2) : '—'}</td>
                  <td className="right mono">{fmt(r.expectedFee, 2)} / {r.actualFee !== null ? fmt(r.actualFee, 2) : '—'}</td>
                  <td className="right mono">{r.net !== null ? fmt(r.net, 2) : '—'}</td>
                  <td><Badge tone={r.status === 'Matched' ? 'good' : r.status === 'Unsettled' ? 'warn' : 'bad'}>{r.status}</Badge></td>
                  <td className="small">
                    {r.status === 'Matched' ? '—' : resolved[r.ref] ? <Badge tone="info">{resolved[r.ref]}</Badge> : (
                      <button className="btn sm" onClick={() => onResolve(r.ref, r.status === 'Fee Variance' ? 'Fee dispute sent' : r.status === 'Unsettled' ? 'Chased partner' : 'Decline → AR claim')}>
                        {r.status === 'Fee Variance' ? 'Dispute fee' : r.status === 'Unsettled' ? 'Chase partner' : 'Raise claim'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      {orphans.length > 0 && (
        <Card title="Unidentified bank credits" subtitle="Settlement lines with no matching POS batch" pad={false}>
          <div className="tbl-wrap">
            <table className="tbl">
              <thead><tr><th>Reference</th><th>Source</th><th className="right">Gross</th><th className="right">Net</th><th>Suggested match</th><th></th></tr></thead>
              <tbody>
                {orphans.map((o) => (
                  <tr key={o.ref}>
                    <td className="mono">{o.ref}</td><td>{o.source}</td><td className="right mono">{fmt(o.gross, 2)}</td><td className="right mono">{fmt(o.net, 2)}</td>
                    <td className="small">Probably offline card sales at ST-1034 (AED 212.40 missing from the EFT batch). Amount within 15%.</td>
                    <td>{resolved[o.ref] ? <Badge tone="info">{resolved[o.ref]}</Badge> : <button className="btn sm" onClick={() => onResolve(o.ref, 'Linked to ST-1034')}>Link to ST-1034</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

function GlTab({ closes, approved, posted, onPost }: { closes: Record<string, ShiftCloseResult>; approved: Record<string, string>; posted: Record<string, string>; onPost: (ids: string[]) => void }) {
  const [sel, setSel] = useState(shifts[0].stationId);
  const sh = shifts.find((s) => s.stationId === sel)!;
  const j = buildShiftJournal(sel, [...Object.entries(sh.fuelGross), ...Object.entries(sh.nonFuelGross)].map(([key, grossInclVat]) => ({ key, grossInclVat })), closes[sel], accountMap);
  const ready = shifts.filter((s) => (closes[s.stationId].autoClose || approved[s.stationId]) && !posted[s.stationId]).map((s) => s.stationId);
  const canPost = (closes[sel].autoClose || approved[sel]) && !posted[sel];
  return (
    <div className="grid g-1-2">
      <Card title="Station sub-ledgers" subtitle="A journal can post only after its shift is closed or approved" pad={false} actions={<button className="btn primary sm" disabled={!ready.length} onClick={() => onPost(ready)}><Send size={13} /> Post {ready.length} ready</button>}>
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr><th>Station</th><th>Shift</th><th>Journal</th></tr></thead>
            <tbody>
              {shifts.map((s) => {
                const ok = closes[s.stationId].autoClose || approved[s.stationId];
                return (
                  <tr key={s.stationId} className={`clickable ${s.stationId === sel ? 'sel' : ''}`} onClick={() => setSel(s.stationId)}>
                    <td title={stationName(s.stationId)}><span className="mono">{s.stationId}</span></td>
                    <td>{ok ? <Badge tone="good">Closed</Badge> : <Badge tone="bad">Exception</Badge>}</td>
                    <td>{posted[s.stationId] ? <Badge tone="good">{posted[s.stationId]}</Badge> : ok ? <Badge tone="info">Ready</Badge> : <Badge tone="neutral">Blocked</Badge>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
      <Card
        title={<span className="row"><Landmark size={16} /> Journal preview — {sel} · {BUSINESS_DATE}</span>}
        subtitle="Ledger: Retail Revenue · Source: FuelStream One · Category: Shift Close · Currency AED"
        actions={posted[sel] ? <Badge tone="good">{`Posted ${posted[sel]}`}</Badge> : <button className="btn primary sm" disabled={!canPost} onClick={() => onPost([sel])}><Send size={13} /> Post to Oracle Fusion GL</button>}
      >
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr><th>Account</th><th>Description</th><th>Cost centre</th><th className="right">Debit</th><th className="right">Credit</th></tr></thead>
            <tbody>
              {j.lines.map((l, i) => (
                <tr key={i}>
                  <td className="mono">{l.account}</td><td>{l.description}</td><td className="mono">{l.costCentre}</td>
                  <td className="right mono">{l.debit ? fmt(l.debit, 2) : ''}</td>
                  <td className="right mono">{l.credit ? fmt(l.credit, 2) : ''}</td>
                </tr>
              ))}
              <tr>
                <td colSpan={3}><b>Totals</b> {j.balanced ? <Badge tone="good">Balanced</Badge> : <Badge tone="bad">Out of balance</Badge>}</td>
                <td className="right mono"><b>{fmt(j.totalDebit, 2)}</b></td><td className="right mono"><b>{fmt(j.totalCredit, 2)}</b></td>
              </tr>
            </tbody>
          </table>
        </div>
        {!canPost && !posted[sel] && <div className="small tone-bad" style={{ marginTop: 8 }}>Blocked: approve the shift close exception in the Shift Close tab first.</div>}
        <div className="small muted" style={{ marginTop: 10 }}>
          Revenue is credited net of 5% VAT per product and category. Tender receivables are cleared later when bank settlements and statements match (DR Bank, DR Fees / CR Receivable).
        </div>
      </Card>
    </div>
  );
}

function ReportingTab({ closes }: { closes: Record<string, ShiftCloseResult> }) {
  const rev = shifts.map((s) => ({
    station: s.stationId.slice(3),
    Fuel: Math.round(Object.values(s.fuelGross).reduce((a, b) => a + b, 0)),
    'Non-fuel': Math.round(Object.values(s.nonFuelGross).reduce((a, b) => a + b, 0)),
  }));
  const tenderTotals = shifts[0].tenders.map((t) => ({ tender: t.tender, amount: Math.round(shifts.reduce((s, sh) => s + sh.tenders.find((x) => x.tender === t.tender)!.declared, 0)) }));
  return (
    <div className="stack">
      <div className="grid g2">
        <Card title="Shift B takings by station (AED incl. VAT)">
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={rev} margin={{ left: -6, right: 8, top: 6 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="station" tickLine={false} axisLine={false} />
              <YAxis tickLine={false} axisLine={false} width={54} />
              <Tooltip />
              <Legend iconType="square" wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="Fuel" stackId="a" fill="var(--brand-2)" />
              <Bar dataKey="Non-fuel" stackId="a" fill="var(--accent)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
        <Card title="Days from sale to cash in bank" subtitle="Legacy (Navision/Namos + Excel matching) vs target with automated settlement">
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={cashConversion} layout="vertical" margin={{ left: 40, right: 12 }}>
              <CartesianGrid horizontal={false} />
              <XAxis type="number" tickLine={false} axisLine={false} />
              <YAxis type="category" dataKey="tender" width={110} tickLine={false} axisLine={false} />
              <Tooltip />
              <Legend iconType="square" wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="legacyDays" name="Legacy days" fill="var(--border-strong)" barSize={9} radius={[0, 3, 3, 0]} />
              <Bar dataKey="targetDays" name="Target days" fill="var(--good)" barSize={9} radius={[0, 3, 3, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>
      <div className="grid g3">
        <Card title="Tender mix (network)">
          {tenderTotals.map((t) => <Stat key={t.tender} label={t.tender} value={aed(t.amount)} />)}
        </Card>
        <Card title="Daily close timeline">
          <Stat label="Shift close at station" value="14:00" />
          <Stat label="Auto-close + journal ready" value="14:05" />
          <Stat label="Settlement files in" value="06:00 next day" />
          <Stat label="Bank statement (camt.053)" value="07:00 next day" />
          <Stat label="Day fully reconciled" value="T+1 09:00" strong />
          <div className="small muted" style={{ marginTop: 8 }}>Legacy: T+3 to T+5, with manual Excel matching.</div>
        </Card>
        <Card title="Shift exceptions by cause">
          <Stat label="Cash short" value={Object.values(closes).filter((c) => c.lines.some((l) => l.tender === 'Cash' && l.status === 'Short')).length} />
          <Stat label="Cash over" value={Object.values(closes).filter((c) => c.lines.some((l) => l.tender === 'Cash' && l.status === 'Over')).length} />
          <Stat label="EFT batch mismatch" value={Object.values(closes).filter((c) => c.lines.some((l) => l.tender !== 'Cash' && l.status !== 'Balanced')).length} />
          <Stat label="Auto-closed" value={Object.values(closes).filter((c) => c.autoClose).length} strong />
        </Card>
      </div>
    </div>
  );
}
