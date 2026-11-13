import { useEffect, useState } from 'react';
import { pingServer } from './api';
import TenantForm from './components/TenantForm';
import TrackTicket from './components/TrackTicket';
import Manager from './components/Manager';

const TABS = [['report', 'Report an Issue'], ['track', 'Track Ticket'], ['manager', 'Manager']];

export default function App() {
  const [tab, setTab] = useState('report');
  const [waking, setWaking] = useState(false);

  // Free Render instances sleep; show a notice if the first ping is slow.
  useEffect(() => {
    const t = setTimeout(() => setWaking(true), 3000);
    pingServer().finally(() => { clearTimeout(t); setWaking(false); });
    return () => clearTimeout(t);
  }, []);

  return (
    <>
      <nav className="nav">
        <div className="brand"><span className="logo">PF</span><div><h1>PropFix</h1><small>Commercial property maintenance</small></div></div>
        <div className="tabs">{TABS.map(([id, label]) => <button key={id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>{label}</button>)}</div>
      </nav>
      <main>
        {waking && <div className="alert warnbox">Server is waking up, which can take up to a minute on first visit...</div>}
        {tab === 'report' && <TenantForm />}
        {tab === 'track' && <TrackTicket />}
        {tab === 'manager' && <Manager />}
      </main>
    </>
  );
}
