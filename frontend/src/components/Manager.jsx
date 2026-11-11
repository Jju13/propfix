import { useEffect, useState } from 'react';
import { supabase } from '../supabase';
import { api } from '../api';
import { STATUSES } from '../constants';
import TicketCard from './TicketCard';
import Login from './Login';

export default function Manager() {
  const [session, setSession] = useState(undefined);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  if (session === undefined) return <p className="muted">Loading...</p>;
  return session ? <Dashboard email={session.user.email} /> : <Login />;
}

function Dashboard({ email }) {
  const [list, setList] = useState({ tickets: [], total: 0, page: 1, pages: 1 });
  const [stats, setStats] = useState(null);
  const [status, setStatus] = useState('All');
  const [sort, setSort] = useState('newest');
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => { const t = setTimeout(() => { setQ(search); setPage(1); }, 350); return () => clearTimeout(t); }, [search]);

  const load = async () => {
    setLoading(true); setError('');
    try {
      const params = new URLSearchParams({ page, q, sort });
      if (status !== 'All') params.set('status', status);
      const [l, s] = await Promise.all([api(`/api/tickets?${params}`, { auth: true }), api('/api/stats', { auth: true })]);
      setList(l); setStats(s);
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, [page, q, status, sort]);

  const replace = (u) => { setList((l) => ({ ...l, tickets: l.tickets.map((t) => (t.id === u.id ? u : t)) })); api('/api/stats', { auth: true }).then(setStats).catch(() => {}); };

  return (
    <section>
      <div className="bar"><span className="muted">Signed in as {email}</span><button className="btn" onClick={() => supabase.auth.signOut()}>Log out</button></div>
      {stats && (
        <div className="stats">
          {['Total', ...STATUSES].map((k) => <div key={k} className="stat"><small>{k}</small><strong>{stats[k]}</strong></div>)}
        </div>
      )}
      <div className="toolbar">
        <input placeholder="Search name, unit, issue or code..." value={search} onChange={(e) => setSearch(e.target.value)} />
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>{['All', ...STATUSES].map((s) => <option key={s}>{s}</option>)}</select>
        <select value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }}><option value="newest">Newest first</option><option value="oldest">Oldest first</option></select>
      </div>
      {error && <div className="alert error">{error}</div>}
      {loading && <p className="muted">Loading...</p>}
      {!loading && !error && list.tickets.length === 0 && <div className="card muted">No tickets match.</div>}
      <div className="list">{list.tickets.map((t) => <TicketCard key={t.id} t={t} onChange={replace} />)}</div>
      <div className="bar">
        <button className="btn" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
        <span className="muted">Page {list.page} of {list.pages} · {list.total} tickets</span>
        <button className="btn" disabled={page >= list.pages} onClick={() => setPage(page + 1)}>Next</button>
      </div>
    </section>
  );
}
