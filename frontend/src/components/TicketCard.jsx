import { useState } from 'react';
import { api } from '../api';
import { STATUSES, fmtDate } from '../constants';

export default function TicketCard({ t, onChange }) {
  const [notes, setNotes] = useState(t.manager_notes || '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const save = async (patch) => {
    setBusy(true); setErr('');
    try { onChange(await api(`/api/tickets/${t.id}`, { method: 'PATCH', body: patch, auth: true })); }
    catch (e) { setErr(e.message); }
    finally { setBusy(false); }
  };

  return (
    <article className={`ticket u-${t.urgency}`}>
      <header>
        <div>
          <small className="muted">{t.category} · {t.tracking_code}</small>
          <h3>Unit {t.unit_number}</h3>
        </div>
        <div className="pills">
          <span className={`pill u-${t.urgency}`}>{t.urgency}</span>
          <span className={`pill s-${t.status.replace(' ', '')}`}>{t.status}</span>
        </div>
      </header>
      <p>{t.description}</p>
      {t.image_url && <a href={t.image_url} target="_blank" rel="noreferrer"><img className="thumb" src={t.image_url} alt="Tenant photo" loading="lazy" /></a>}
      <p className="muted">{t.tenant_name} · <a href={`mailto:${t.tenant_email}`}>{t.tenant_email}</a> · {fmtDate(t.created_at)}</p>
      <textarea rows={2} placeholder="Manager notes (private)" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} />
      <footer>
        <select value={t.status} disabled={busy} onChange={(e) => save({ status: e.target.value })}>
          {STATUSES.map((s) => <option key={s}>{s}</option>)}
        </select>
        <button className="btn" disabled={busy || notes === (t.manager_notes || '')} onClick={() => save({ manager_notes: notes })}>Save notes</button>
        {err && <span className="warn">{err}</span>}
      </footer>
    </article>
  );
}
