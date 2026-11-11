import { useState } from 'react';
import { api } from '../api';
import { CATEGORIES, URGENCIES } from '../constants';

const empty = { tenant_name: '', tenant_email: '', unit_number: '', category: 'Plumbing', urgency: 'Medium', description: '' };

export default function TenantForm() {
  const [form, setForm] = useState(empty);
  const [photo, setPhoto] = useState(null);
  const [fileKey, setFileKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const onPhoto = (e) => {
    const f = e.target.files[0];
    if (f && f.size > 5 * 1024 * 1024) {
      setMsg({ type: 'error', text: 'Photo must be under 5 MB.' });
      setFileKey((k) => k + 1);
      return;
    }
    setPhoto(f || null);
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      if (photo) fd.append('photo', photo);
      const r = await api('/api/tickets', { method: 'POST', body: fd });
      setMsg({ type: 'success', text: `Submitted! Your tracking code is ${r.tracking_code}. Save it to check your ticket status.` });
      setForm(empty); setPhoto(null); setFileKey((k) => k + 1);
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    } finally { setBusy(false); }
  };

  return (
    <section className="card">
      <h2>Submit Maintenance Request</h2>
      <p className="muted">Report facility or repair issues directly to building management.</p>
      {msg && <div className={`alert ${msg.type}`}>{msg.text}</div>}
      <form onSubmit={submit} className="form">
        <div className="row">
          <label>Full name<input required maxLength={100} value={form.tenant_name} onChange={set('tenant_name')} /></label>
          <label>Email<input required type="email" maxLength={200} value={form.tenant_email} onChange={set('tenant_email')} /></label>
        </div>
        <div className="row">
          <label>Unit number<input required maxLength={30} value={form.unit_number} onChange={set('unit_number')} placeholder="e.g. 402-B" /></label>
          <label>Category<select value={form.category} onChange={set('category')}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></label>
        </div>
        <label>Urgency
          <select value={form.urgency} onChange={set('urgency')}>{URGENCIES.map((u) => <option key={u}>{u}</option>)}</select>
          {form.urgency === 'Emergency' && <small className="warn">For fire, flooding or gas leaks, also call building security immediately.</small>}
        </label>
        <label>Description<textarea required rows={4} maxLength={2000} value={form.description} onChange={set('description')} placeholder="Describe the issue in detail..." /></label>
        <label>Photo (optional, JPG/PNG/WebP, max 5 MB)
          <input key={fileKey} type="file" accept="image/jpeg,image/png,image/webp" onChange={onPhoto} />
        </label>
        {photo && <img className="thumb" src={URL.createObjectURL(photo)} alt="Preview" />}
        <button className="btn primary" disabled={busy}>{busy ? 'Submitting...' : 'Submit ticket'}</button>
      </form>
    </section>
  );
}
