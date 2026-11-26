import { PageHeader, Card, Kpi, Badge, Progress, fmt } from '../components/ui';
import { useStore } from '../data/store';
import { integrations, legacyApps } from '../data/seed';

const topics = [
  ['commercial.contract.*', 'A', 'Fusion Procurement, Risk'],
  ['commercial.price.fixed', 'A', 'Fusion AP / AR, B'],
  ['commercial.claim.*', 'A', 'Fusion GL (accruals)'],
  ['logistics.movement.*', 'B', 'C, A (laytime), Fusion Receipts'],
  ['telemetry.atg.tank-level', 'Edge', 'C, D'],
  ['hc.recon.*', 'C', 'Fusion GL (stock adj.)'],
  ['hc.lease.billing', 'C', 'Fusion AR'],
  ['retail.replenishment.triggered', 'D', 'D trip planner'],
  ['tas.load.*', 'TAS', 'C (dispatch), Fusion (goods issue)'],
];

export default function IntegrationHub() {
  const { events } = useStore();
  return (
    <>
      <PageHeader title="Integration Hub" subtitle="One hub replaces the point-to-point connections: an event backbone, a canonical hydrocarbon model, and managed adapters to Oracle Fusion, ATG, FuelFacs/TAS and gantry automation" />
      <div className="grid g4" style={{ marginBottom: 16 }}>
        <Kpi label="Connected endpoints" value={integrations.length} delta="1 legacy in sunset" />
        <Kpi label="Messages today" value={fmt(integrations.reduce((s, i) => s + i.msgsToday, 0) / 1e6, 2)} unit="M" delta="96% telemetry" />
        <Kpi label="Healthy" value={`${integrations.filter((i) => i.status === 'Healthy').length}/${integrations.length}`} delta="Gantry PLC latency degraded" tone="warn" />
        <Kpi label="Point-to-point links removed" value="14" delta="vs. legacy landscape" tone="good" />
      </div>
      <div className="grid g-2-1">
        <Card title="Connectors" pad={false}>
          <div className="tbl-wrap">
            <table className="tbl">
              <thead><tr><th>System</th><th>Type</th><th>Pattern</th><th>Direction</th><th>Modules</th><th className="right">Msgs today</th><th className="right">p95 latency</th><th>Status</th></tr></thead>
              <tbody>
                {integrations.map((i) => (
                  <tr key={i.id}>
                    <td><b>{i.name}</b></td>
                    <td className="small">{i.kind}</td>
                    <td className="small muted">{i.pattern}</td>
                    <td className="small">{i.direction}</td>
                    <td className="mono">{i.modules.join(' ')}</td>
                    <td className="right mono">{fmt(i.msgsToday)}</td>
                    <td className="right mono">{fmt(i.latencyMs)} ms</td>
                    <td><Badge>{i.status}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <Card title="Live event stream">
          <div className="feed">
            {events.map((e) => (
              <div key={e.id} className={`feed-i sev-${e.severity}`}>
                <span className="mono muted">{e.ts}</span>
                <div><div className="feed-topic">{e.topic} · {e.source}</div><div>{e.summary}</div></div>
              </div>
            ))}
          </div>
        </Card>
      </div>
      <div className="grid g2 mt">
        <Card title="Event topics (publish → subscribe)" pad={false}>
          <div className="tbl-wrap">
            <table className="tbl">
              <thead><tr><th>Topic</th><th>Producer</th><th>Consumers</th></tr></thead>
              <tbody>{topics.map(([t, p, c]) => <tr key={t}><td className="mono">{t}</td><td>{p}</td><td className="small">{c}</td></tr>)}</tbody>
            </table>
          </div>
        </Card>
        <Card title="Application rationalisation (11 → target)" pad={false}>
          <div className="tbl-wrap">
            <table className="tbl">
              <thead><tr><th>Application</th><th>Mod.</th><th>Disposition</th><th>Target</th><th>Progress</th></tr></thead>
              <tbody>
                {legacyApps.map((a) => (
                  <tr key={a.name}>
                    <td>{a.name}</td><td className="mono">{a.modules}</td><td><Badge>{a.disposition}</Badge></td><td className="small">{a.replacedBy}</td>
                    <td style={{ minWidth: 80 }}><Progress value={a.phase1Progress} tone={a.disposition === 'Integrate' ? 'info' : 'good'} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </>
  );
}
