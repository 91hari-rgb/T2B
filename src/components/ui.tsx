import { useState, type ReactNode } from 'react';

export const fmt = (n: number, dp = 0) =>
  n.toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp });
export const fmtUsd = (n: number, dp = 0) => '$' + fmt(n, dp);
export const fmtM = (n: number) => (Math.abs(n) >= 1e6 ? fmt(n / 1e6, 2) + 'M' : Math.abs(n) >= 1e3 ? fmt(n / 1e3, 1) + 'k' : fmt(n));

export function PageHeader({ code, title, subtitle, weight, right }: { code?: string; title: string; subtitle: string; weight?: string; right?: ReactNode }) {
  return (
    <div className="page-header">
      <div className="ph-left">
        {code && <div className="module-badge">{code}</div>}
        <div>
          <h1>{title}</h1>
          <p className="muted">
            {subtitle}
            {weight && <span className="weight-chip">Process weight {weight}</span>}
          </p>
        </div>
      </div>
      {right && <div className="ph-right">{right}</div>}
    </div>
  );
}

export function Card({ title, subtitle, actions, children, className = '', pad = true }: { title?: ReactNode; subtitle?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; pad?: boolean }) {
  return (
    <section className={`card ${className}`}>
      {(title || actions) && (
        <header className="card-h">
          <div>
            {title && <h3>{title}</h3>}
            {subtitle && <div className="muted small">{subtitle}</div>}
          </div>
          {actions && <div className="card-actions">{actions}</div>}
        </header>
      )}
      <div className={pad ? 'card-b' : ''}>{children}</div>
    </section>
  );
}

export function Kpi({ label, value, unit, delta, tone = 'neutral', hint }: { label: string; value: ReactNode; unit?: string; delta?: string; tone?: 'good' | 'bad' | 'warn' | 'neutral'; hint?: string }) {
  return (
    <div className="kpi" title={hint}>
      <div className="kpi-l">{label}</div>
      <div className="kpi-v">
        {value}
        {unit && <span className="kpi-u">{unit}</span>}
      </div>
      {delta && <div className={`kpi-d tone-${tone}`}>{delta}</div>}
    </div>
  );
}

const toneMap: Record<string, string> = {
  Active: 'good', Healthy: 'good', Received: 'good', Completed: 'good', Agreed: 'good', Done: 'good', OK: 'good', Available: 'good', BALANCED: 'good', Retire: 'good',
  'In Transit': 'info', Loading: 'info', Discharging: 'info', Receiving: 'info', 'In Progress': 'info', Dispatching: 'info', Submitted: 'info', 'On Trip': 'info', Integrate: 'info', Replace: 'info', NORMAL: 'info',
  Draft: 'neutral', Planned: 'neutral', Nominated: 'neutral', Idle: 'neutral', Settling: 'neutral', Queued: 'neutral', 'Retain (Phase 2)': 'neutral',
  'Pending Approval': 'warn', Expiring: 'warn', 'Under Review': 'warn', Degraded: 'warn', Arrived: 'warn', HIGH: 'warn', SPOT_BUY: 'warn', RESELL_OR_STORE: 'warn', 'Sunset in progress': 'warn',
  Disputed: 'bad', 'Time-barred risk': 'bad', Maintenance: 'bad', CRITICAL: 'bad', Exception: 'bad',
};

export function Badge({ children, tone }: { children: ReactNode; tone?: 'good' | 'bad' | 'warn' | 'info' | 'neutral' }) {
  const t = tone ?? toneMap[String(children)] ?? 'neutral';
  return <span className={`badge b-${t}`}>{children}</span>;
}

export function Progress({ value, tone = 'info', label }: { value: number; tone?: string; label?: string }) {
  return (
    <div className="progress" title={label ?? `${Math.round(value)}%`}>
      <div className={`progress-fill pf-${tone}`} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}

export function Tabs({ tabs, initial, children }: { tabs: string[]; initial?: string; children: (active: string) => ReactNode }) {
  const [active, setActive] = useState(initial ?? tabs[0]);
  return (
    <>
      <div className="tabs" role="tablist">
        {tabs.map((t) => (
          <button key={t} role="tab" aria-selected={t === active} className={`tab ${t === active ? 'on' : ''}`} onClick={() => setActive(t)}>
            {t}
          </button>
        ))}
      </div>
      <div className="tab-body">{children(active)}</div>
    </>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="field">
      <span className="field-l">{label}</span>
      {children}
      {hint && <span className="field-h">{hint}</span>}
    </label>
  );
}

export function NumInput({ value, onChange, step = 1, min }: { value: number; onChange: (v: number) => void; step?: number; min?: number }) {
  return <input type="number" className="input mono" value={value} step={step} min={min} onChange={(e) => onChange(parseFloat(e.target.value) || 0)} />;
}

export function Stat({ label, value, strong }: { label: string; value: ReactNode; strong?: boolean }) {
  return (
    <div className={`stat ${strong ? 'strong' : ''}`}>
      <span>{label}</span>
      <span className="mono">{value}</span>
    </div>
  );
}

export function TankGlyph({ pct, color, height = 74 }: { pct: number; color: string; height?: number }) {
  const p = Math.min(100, Math.max(0, pct));
  return (
    <div className="tank" style={{ height }}>
      <div className="tank-fill" style={{ height: `${p}%`, background: color }} />
      <div className="tank-mark" style={{ bottom: '90%' }} />
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty muted">{children}</div>;
}
