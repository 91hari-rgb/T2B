import { useEffect, useState } from 'react';
import { NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { Activity, Moon, Sun, Network, LayoutDashboard, Layers } from 'lucide-react';
import { useStore } from './data/store';
import ControlTower from './modules/ControlTower';
import Sourcing from './modules/Sourcing';
import SourceToTerminal from './modules/SourceToTerminal';
import TerminalStorage from './modules/TerminalStorage';
import TruckLoading from './modules/TruckLoading';
import IntegrationHub from './modules/IntegrationHub';
import Architecture from './modules/Architecture';
import RetailOps from './modules/RetailOps';
import Revenue from './modules/Revenue';
import type { LOB } from './data/seed';

const modules = [
  { to: '/sourcing', code: 'A', label: 'Sourcing & Pricing' },
  { to: '/logistics', code: 'B', label: 'Source → Terminal' },
  { to: '/terminal', code: 'C', label: 'Depot & Stocks' },
  { to: '/loading', code: 'D', label: 'Loading & Replenishment' },
];

const titles: Record<string, string> = {
  '/': 'Control Tower',
  '/sourcing': 'A · Sourcing',
  '/logistics': 'B · Source to Terminal',
  '/terminal': 'C · Depot / Terminal Storage',
  '/loading': 'D · Truck Loading',
  '/retail': 'E · Retail Operations',
  '/revenue': 'F · Bank & Revenue Realisation',
  '/integrations': 'Integration Hub',
  '/architecture': 'Platform Architecture',
};

function useTheme() {
  const [theme, setTheme] = useState<'light' | 'dark' | null>(() => {
    try {
      return (localStorage.getItem('fs1-theme') as 'light' | 'dark' | null) ?? null;
    } catch {
      return null;
    }
  });
  useEffect(() => {
    if (theme) document.documentElement.dataset.theme = theme;
    try {
      if (theme) localStorage.setItem('fs1-theme', theme);
    } catch {
      /* storage unavailable */
    }
  }, [theme]);
  const isDark = theme ? theme === 'dark' : window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  return { isDark, toggle: () => setTheme(isDark ? 'light' : 'dark') };
}

export default function App() {
  const { lob, setLob, live, setLive } = useStore();
  const { isDark, toggle } = useTheme();
  const loc = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [loc.pathname]);

  return (
    <div className="shell">
      <nav className="sidebar" aria-label="Primary">
        <div className="logo">
          <div className="logo-mark">FS</div>
          <div>
            <div className="logo-t">FuelStream One</div>
            <div className="logo-s">Unified Fuel Value Chain</div>
          </div>
        </div>
        <NavLink to="/" end className="nav-link">
          <LayoutDashboard size={18} /> <span className="nav-label">Control Tower</span>
        </NavLink>
        <div className="nav-sec">Midstream · Phase 1</div>
        {modules.map((m) => (
          <NavLink key={m.to} to={m.to} className="nav-link">
            <span className="nav-code">{m.code}</span> <span className="nav-label">{m.label}</span>
          </NavLink>
        ))}
        <div className="nav-sec">Downstream · Phase 2</div>
        <NavLink to="/retail" className="nav-link">
          <span className="nav-code">E</span> <span className="nav-label">Retail Operations</span>
        </NavLink>
        <NavLink to="/revenue" className="nav-link">
          <span className="nav-code">F</span> <span className="nav-label">Bank & Revenue</span>
        </NavLink>
        <div className="nav-sec">Platform</div>
        <NavLink to="/integrations" className="nav-link">
          <Network size={18} /> <span className="nav-label">Integration Hub</span>
        </NavLink>
        <NavLink to="/architecture" className="nav-link">
          <Layers size={18} /> <span className="nav-label">Architecture</span>
        </NavLink>
        <div className="nav-foot">
          Demo build · Phases 1–2 (A–F)
          <br />
          Synthetic data · Not for operational use
        </div>
      </nav>

      <div className="main">
        <header className="topbar">
          <div className="topbar-l">
            <span className="crumb">{titles[loc.pathname] ?? ''}</span>
          </div>
          <div className="topbar-r">
            <div className="seg" role="group" aria-label="Line of business filter">
              {(['All', 'Fuel', 'LPG', 'Aviation'] as (LOB | 'All')[]).map((l) => (
                <button key={l} className={lob === l ? 'on' : ''} onClick={() => setLob(l)}>
                  {l}
                </button>
              ))}
            </div>
            <button className="live" onClick={() => setLive(!live)} title="Toggle live telemetry simulation">
              <span className={`dot ${live ? 'on' : ''}`} /> {live ? 'Live' : 'Paused'} <Activity size={13} />
            </button>
            <button className="icon-btn" onClick={toggle} aria-label="Toggle theme">
              {isDark ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>
        </header>
        <main className="content">
          <Routes>
            <Route path="/" element={<ControlTower />} />
            <Route path="/sourcing" element={<Sourcing />} />
            <Route path="/logistics" element={<SourceToTerminal />} />
            <Route path="/terminal" element={<TerminalStorage />} />
            <Route path="/loading" element={<TruckLoading />} />
            <Route path="/retail" element={<RetailOps />} />
            <Route path="/revenue" element={<Revenue />} />
            <Route path="/integrations" element={<IntegrationHub />} />
            <Route path="/architecture" element={<Architecture />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}
