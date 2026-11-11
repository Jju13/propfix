import { useState } from 'react';
import { api } from '../api';
import { fmtDate } from '../constants';

export default function TrackTicket() {
  const [code, setCode] = useState('');
  const [ticket, setTicket] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const lookup = async (e) => {
    e.preventDefault();
    setBusy(true); setError(''); setTicket(null);
    try { setTicket(await api(`/api/track/${encodeURIComponent(code.trim())}`)); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };

  return (
    <section className="card">
      <h2>Track Your Ticket</h2>
      <p className="muted">Enter the tracking code you received when you submitted your request.</p>
      <form onSubmit={lookup} className="row inline">
        <input required placeholder="PF-XXXXXXXX" value={code} onChange={(e) => setCode(e.target.value)} />
        <button className="btn primary" disabled={busy}>{busy ? 'Looking...' : 'Check status'}</button>
      </form>
      {error && <div className="alert error">{error}</div>}
      {ticket && (
        <div className="ticket-result">
          <span className={`pill s-${ticket.status.replace(' ', '')}`}>{ticket.status}</span>
          <h3>{ticket.category} <small>({ticket.urgency})</small></h3>
          <p>{ticket.description}</p>
          <p className="muted">Submitted {fmtDate(ticket.created_at)} · Last updated {fmtDate(ticket.updated_at)}</p>
        </div>
      )}
    </section>
  );
}
