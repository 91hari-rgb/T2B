import { PageHeader, Card } from '../components/ui';

const layers: { name: string; boxes: { t: string; hl?: boolean; legacy?: boolean }[] }[] = [
  { name: 'Experience layer', boxes: [{ t: 'Control Tower (web)' }, { t: 'Trader / Scheduler workbench' }, { t: 'Terminal ops console' }, { t: 'Driver & field mobile app' }, { t: 'Partner portal (Emdad, EmOil)' }] },
  { name: 'API & BFF', boxes: [{ t: 'API Gateway (OAuth2 / OIDC)' }, { t: 'GraphQL BFF' }, { t: 'WebSocket / SSE live push' }] },
  {
    name: 'Domain services (Phase 1)',
    boxes: [
      { t: 'A · Contract & Deal', hl: true }, { t: 'A · Formula Pricing Engine', hl: true }, { t: 'A · Capacity Planning', hl: true }, { t: 'A · Laytime & Claims', hl: true },
      { t: 'B · Order & Nomination', hl: true }, { t: 'B · Movements & Logistics', hl: true },
      { t: 'C · Hydrocarbon Accounting (VCF/Recon)', hl: true }, { t: 'C · Terminal Planning', hl: true }, { t: 'C · Storage Leasing & Billing', hl: true },
      { t: 'D · Replenishment Forecasting', hl: true }, { t: 'D · Load & Route Optimisation', hl: true }, { t: 'D · Bay Scheduling', hl: true },
    ],
  },
  {
    name: 'Domain services (Phase 2)',
    boxes: [
      { t: 'E1 · Forecourt & Fuel Sales', hl: true }, { t: 'E1 · Station Wet-stock', hl: true }, { t: 'E2 · C-Store / Lube / Carwash', hl: true }, { t: 'E · Loyalty & Pricing at site', hl: true },
      { t: 'F · Shift Close & Cash', hl: true }, { t: 'F · Settlement Matching', hl: true }, { t: 'F · Revenue Sub-ledger', hl: true },
    ],
  },
  { name: 'Shared platform services', boxes: [{ t: 'Master data (products, sites, tanks, counterparties)' }, { t: 'Workflow & DoA approvals' }, { t: 'Rules engine' }, { t: 'Audit & lineage' }, { t: 'Document mgmt (B/L, SOF, COA)' }, { t: 'Notifications' }] },
  { name: 'Event backbone & data', boxes: [{ t: 'Event streaming (Kafka) + schema registry' }, { t: 'Operational DBs per service (PostgreSQL)' }, { t: 'Time-series store (ATG telemetry)' }, { t: 'Lakehouse & analytics / ML' }] },
  { name: 'Integration & edge', boxes: [{ t: 'iPaaS adapters' }, { t: 'OT edge gateway (OPC-UA / MQTT)' }, { t: 'Oracle Fusion (ERP / Finance)' }, { t: 'ATG' }, { t: 'FuelFacs / TAS' }, { t: 'Gantry PLCs' }, { t: 'Platts / Argus' }, { t: 'AIS / Port community' }, { t: 'Station edge agent' }, { t: 'Loyalty' }, { t: 'Banks & acquirers' }, { t: 'Aggregators' }, { t: 'Navision / Namos: sunset', legacy: true }, { t: 'Oracle EBS (OSA): sunset via CDC', legacy: true }] },
];

export default function Architecture() {
  return (
    <>
      <PageHeader title="Target Platform Architecture" subtitle="Cloud-native, event-driven, domain-oriented. Oracle Fusion stays the financial book of record, and the platform becomes the operational book of record." />
      <div className="grid g-2-1">
        <Card title="Logical architecture">
          <div className="arch">
            {layers.map((l) => (
              <div className="arch-layer" key={l.name}>
                <h4>{l.name}</h4>
                <div className="arch-boxes">
                  {l.boxes.map((b) => <span key={b.t} className={`arch-box ${b.hl ? 'hl' : ''} ${b.legacy ? 'legacy' : ''}`}>{b.t}</span>)}
                </div>
              </div>
            ))}
          </div>
        </Card>
        <div className="stack">
          <Card title="Design principles">
            <ul className="small" style={{ paddingLeft: 18, margin: 0, lineHeight: 1.8 }}>
              <li><b>One canonical hydrocarbon model.</b> Quantities always carry UoM, temperature, density and basis (GOV/GSV/MT).</li>
              <li><b>Events first.</b> Every operational fact is published once and consumed by many subscribers. No point-to-point links.</li>
              <li><b>Operational vs financial book.</b> The platform owns quantities and operations. Fusion owns money, through journal and receipt events.</li>
              <li><b>Strangler-fig migration.</b> EBS (OSA) is retired capability by capability, with CDC sync during cut-over.</li>
              <li><b>Engines as code.</b> Pricing, ASTM VCF, laytime and replenishment are versioned, tested, auditable services.</li>
              <li><b>Multi-LOB by configuration.</b> Fuel, LPG and Aviation run on the same services with LOB-specific rules.</li>
            </ul>
          </Card>
          <Card title="Phasing">
            <div className="small" style={{ lineHeight: 1.8 }}>
              <b>Phase 1:</b> Midstream A–D, 70% of the process weight. Integration hub, Fusion, ATG and TAS adapters.<br />
              <b>Phase 2:</b> Downstream E (Retail Fuel and Non-Fuel Ops) and F (Bank and Revenue Realisation). Replaces Navision/Namos and moves the 5 retail integrations onto managed connectors.<br />
              <b>Phase 3:</b> EBS (OSA) decommissioned, then optimisation and AI (demand sensing, dynamic pricing, VRP routing, leak prediction).
            </div>
          </Card>
          <Card title="Non-functional targets">
            <ul className="small" style={{ paddingLeft: 18, margin: 0, lineHeight: 1.8 }}>
              <li>99.9% availability for terminal and loading services, with edge buffering when connectivity is lost</li>
              <li>ATG event to reconciled GSV in under 60 s</li>
              <li>Role-based access and segregation of duties for trader, scheduler, terminal and finance roles</li>
              <li>Full audit trail of formula versions and quantity corrections</li>
              <li>UAE data residency through an in-country cloud region</li>
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
}
